import { basename, dirname } from 'node:path'
import type ts from 'typescript'
import type { Plugin } from 'vite'
import { resolveViteLinkConfig } from '../../config/defaults'
import { getCompilerOptions } from '../../core/tsconfig'
import type { ResolvedViteLinkConfig, ViteLinkOptions } from '../../types'
import {
  createNestEntryReflectPlugin,
  isResolvedConfig,
  maybePrependReflectMetadata,
  normalizeNestId,
} from './entry-reflect'
import { transformDecoratedWithOxcAliases } from './oxc-alias-metadata'
import {
  createTransformCacheKey,
  readDiskTransformCache,
  resolveDiskTransformCacheDir,
  writeDiskTransformCache,
  type CachedTransformEntry,
} from './transform-cache'

export { createNestEntryReflectPlugin }

export type NestCompilerMode = 'hybrid' | 'ts' | 'oxc'

export interface NestTransformOptions extends ViteLinkOptions {
  compiler?: NestCompilerMode
  transformers?: ts.CustomTransformers
  transformCache?: boolean
}

const TS_FILE_RE = /\.(?:[cm]?ts)$/
const DTS_FILE_RE = /\.d\.[cm]?ts$/
const LOCAL_TYPE_OR_ENUM_RE =
  /\b(?:type\s+[A-Za-z_$][\w$]*\s*(?:<[^>]*>)?\s*=|enum\s+[A-Za-z_$]|namespace\s+[A-Za-z_$])/

type TypeScriptApi = typeof ts
let cachedTsPromise: Promise<TypeScriptApi | null> | undefined

async function loadTypeScriptApi(): Promise<TypeScriptApi | null> {
  cachedTsPromise ??= import('typescript')
    .then((mod) => {
      const api = (mod.default ?? mod) as Partial<TypeScriptApi>
      return typeof api.transpileModule === 'function' ? (api as TypeScriptApi) : null
    })
    .catch(() => null)
  return cachedTsPromise
}

export function createNestTypeScriptTransformPlugin(
  options: NestTransformOptions | ResolvedViteLinkConfig,
): Plugin {
  const compilerMode: NestCompilerMode =
    'compiler' in options && options.compiler ? options.compiler : 'hybrid'
  const customTransformers = 'transformers' in options ? options.transformers : undefined
  const useCache = ('transformCache' in options ? options.transformCache : undefined) ?? true
  const hasCustomTransformers = Boolean(
    customTransformers &&
    ((customTransformers.before?.length ?? 0) > 0 ||
      (customTransformers.after?.length ?? 0) > 0 ||
      (customTransformers.afterDeclarations?.length ?? 0) > 0),
  )

  let resolved = isResolvedConfig(options) ? Promise.resolve(options) : undefined
  let compilerOptions: ts.CompilerOptions | undefined
  let resolvedConfig: ResolvedViteLinkConfig | undefined
  let entryIds = new Set<string>()
  let entryBasenames = new Set<string>()
  let inViteBuild = false
  let nativeOxcEnabled = false
  let diskCacheDir: string | undefined
  const cache = new Map<string, CachedTransformEntry>()

  const prepare = async (viteRoot?: string, viteMode?: string) => {
    const root = options.root ?? viteRoot
    resolved ??= resolveViteLinkConfig(
      { ...options, ...(root ? { root } : {}) },
      'production',
      viteMode ?? 'production',
    )
    const config = await resolved
    resolvedConfig = config
    diskCacheDir = useCache ? resolveDiskTransformCacheDir(config.root) : undefined
    entryIds = new Set(Object.values(config.entries).map(normalizeNestId))
    entryIds.add(normalizeNestId(config.entry))
    entryBasenames = new Set([...entryIds].map((id) => basename(id)))
    return config
  }

  const getTsCompilerOptions = (tsApi: TypeScriptApi, config: ResolvedViteLinkConfig) => {
    return (compilerOptions ??= createCompilerOptions(tsApi, config))
  }

  const useHybridRustFilter = compilerMode !== 'ts' && !hasCustomTransformers
  const codeFilter = useHybridRustFilter
    ? { code: { include: ['type ', 'enum ', 'namespace '] } }
    : hasCustomTransformers
      ? {}
      : { code: { include: '@' } }

  return {
    name: 'vite-link:nest-typescript-decorators',
    enforce: 'pre',

    async config(userConfig, env) {
      if (compilerMode === 'ts' || hasCustomTransformers || userConfig.oxc === false) return
      const config = await prepare(userConfig.root, env.mode)
      const rawOptions = getCompilerOptions(config.tsconfigRaw)
      return {
        oxc: {
          decorator: {
            legacy: true,
            emitDecoratorMetadata: rawOptions.emitDecoratorMetadata === true,
          },
        },
      }
    },

    async configResolved(config) {
      inViteBuild = true
      await prepare(config.root, config.mode)
      nativeOxcEnabled = compilerMode !== 'ts' && !hasCustomTransformers && config.oxc !== false
    },

    transform: {
      filter: {
        id: { include: TS_FILE_RE, exclude: [DTS_FILE_RE, /node_modules/] },
        ...codeFilter,
      },

      async handler(code, id) {
        const cleanId = id.split('?')[0]
        if (!cleanId || !TS_FILE_RE.test(cleanId) || DTS_FILE_RE.test(cleanId)) return null
        if (cleanId.includes('/node_modules/') || cleanId.includes('\\node_modules\\')) return null

        const config = resolvedConfig ?? (await prepare())
        const isEntry =
          entryBasenames.has(basename(cleanId)) && entryIds.has(normalizeNestId(cleanId))

        if (inViteBuild && nativeOxcEnabled) {
          if (!code.includes('@') || !LOCAL_TYPE_OR_ENUM_RE.test(code)) return null
        } else if (!hasCustomTransformers && !isEntry) {
          if (!code.includes('@')) return null
          const tsApi = await loadTypeScriptApi()
          if (tsApi && !hasDecoratorToken(tsApi, code)) return null
        }

        const rawOptions = getCompilerOptions(config.tsconfigRaw)
        const emitDecoratorMetadata = rawOptions.emitDecoratorMetadata === true
        const cacheKey =
          useCache && !hasCustomTransformers
            ? createTransformCacheKey({
                cleanId,
                isEntry,
                compilerMode,
                emitDecoratorMetadata,
                sourcemap: Boolean(config.build.sourcemap),
                target: config.build.target,
                code,
              })
            : undefined
        if (cacheKey) {
          const hit = cache.get(cacheKey)
          if (hit) return hit as { code: string; map: any }
          const diskHit = await readDiskTransformCache(diskCacheDir, cacheKey)
          if (diskHit) {
            if (cache.size >= TRANSFORM_CACHE_LIMIT) cache.clear()
            cache.set(cacheKey, diskHit)
            return diskHit as { code: string; map: any }
          }
        }

        const tsApi = compilerMode === 'oxc' ? null : await loadTypeScriptApi()
        let result: CachedTransformEntry

        if (tsApi) {
          result = transpileWithTypeScript(
            tsApi,
            code,
            cleanId,
            getTsCompilerOptions(tsApi, config),
            isEntry,
            customTransformers,
          )
        } else {
          const oxcResult = await transformDecoratedWithOxcAliases(code, cleanId, {
            emitDecoratorMetadata,
            sourcemap: Boolean(config.build.sourcemap),
            target: config.build.target,
          })
          result = {
            code: maybePrependReflectMetadata(oxcResult.code, isEntry),
            map: oxcResult.map,
          }
        }

        if (cacheKey) {
          if (cache.size >= TRANSFORM_CACHE_LIMIT) cache.clear()
          cache.set(cacheKey, result)
          void writeDiskTransformCache(diskCacheDir, cacheKey, result)
        }
        return result as { code: string; map: any }
      },
    },
  }
}

function transpileWithTypeScript(
  tsApi: TypeScriptApi,
  code: string,
  cleanId: string,
  transpileOptions: ts.CompilerOptions,
  isEntry: boolean,
  transformers: ts.CustomTransformers | undefined,
): { code: string; map: unknown } {
  const result = tsApi.transpileModule(code, {
    fileName: cleanId,
    compilerOptions: transpileOptions,
    reportDiagnostics: true,
    ...(transformers ? { transformers } : {}),
  })
  const syntaxErrors = (result.diagnostics ?? []).filter(
    (diagnostic) => diagnostic.file && diagnostic.category === tsApi.DiagnosticCategory.Error,
  )
  if (syntaxErrors.length > 0) {
    throw new Error(
      tsApi.formatDiagnostics(syntaxErrors, {
        getCanonicalFileName: (fileName) => fileName,
        getCurrentDirectory: () => '',
        getNewLine: () => '\n',
      }),
    )
  }

  const output = maybePrependReflectMetadata(result.outputText, isEntry)
  const map = result.sourceMapText
    ? (JSON.parse(result.sourceMapText) as { mappings: string })
    : null
  if (map && output !== result.outputText) map.mappings = `;${map.mappings}`
  return { code: output, map }
}

function hasDecoratorToken(tsApi: TypeScriptApi, code: string): boolean {
  const scanner = tsApi.createScanner(
    tsApi.ScriptTarget.Latest,
    true,
    tsApi.LanguageVariant.Standard,
    code,
  )
  while (scanner.scan() !== tsApi.SyntaxKind.EndOfFileToken) {
    if (scanner.getToken() === tsApi.SyntaxKind.AtToken) return true
  }
  return false
}

function createCompilerOptions(
  tsApi: TypeScriptApi,
  config: ResolvedViteLinkConfig,
): ts.CompilerOptions {
  const rawOptions = getCompilerOptions(config.tsconfigRaw)
  const { options } = tsApi.convertCompilerOptionsFromJson(
    rawOptions,
    dirname(config.tsconfig),
    config.tsconfig,
  )
  return {
    ...options,
    module: tsApi.ModuleKind.ESNext,
    sourceMap: Boolean(config.build.sourcemap),
    inlineSourceMap: false,
    inlineSources: Boolean(config.build.sourcemap),
    noEmitHelpers: false,
    importHelpers: false,
    isolatedModules: true,
    experimentalDecorators: true,
    emitDecoratorMetadata: rawOptions.emitDecoratorMetadata === true,
  }
}

const TRANSFORM_CACHE_LIMIT = 4_000
