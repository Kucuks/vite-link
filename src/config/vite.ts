import { isAbsolute, resolve } from 'node:path'
import { loadEnv, type Alias, type UserConfig } from 'vite'
import { compileTsconfigAliases, createTsconfigPathResolverPlugin } from '../core/alias'
import { looksLikeSecretName } from '../core/env-policy'
import { createPatternMatcher, matchesPattern } from '../core/match'
import type { ResolvedViteLinkConfig } from '../types'

export function createViteInlineConfig(
  config: ResolvedViteLinkConfig,
  options: { includeAdapterPlugins?: boolean } = {},
): UserConfig {
  const format: 'es' | 'cjs' = config.build.format === 'esm' ? 'es' : 'cjs'
  const externalOption = createRolldownExternalOption(config)
  const ssrExternal = [...config.external.include, ...config.external.alwaysExternal].filter(
    (pattern): pattern is string =>
      typeof pattern === 'string' &&
      !matchesPattern(pattern, config.external.noExternal) &&
      !matchesPattern(pattern, config.external.exclude),
  )

  const compiledAliases: { aliases: Alias[]; hasMultiTargetPaths: boolean } = config.tsconfigPaths
    ? compileTsconfigAliases(config.tsconfigRaw, config.tsconfig)
    : { aliases: [], hasMultiTargetPaths: false }

  const entryKeys = Object.keys(config.entries)
  const multiEntry = entryKeys.length > 1
  const bundlerOptions = {
    ...(multiEntry ? { input: config.entries } : {}),
    ...(config.tsconfigPaths ? { tsconfig: config.tsconfig } : {}),
    external: externalOption,
    output: {
      format,
      entryFileNames: config.build.entryFileName,
      chunkFileNames: config.build.chunkFileNames,
      preserveModules: config.build.preserveModules,
    },
  }

  return {
    root: config.root,
    clearScreen: config.clearScreen,
    plugins: [
      ...(config.tsconfigPaths && compiledAliases.hasMultiTargetPaths
        ? [createTsconfigPathResolverPlugin(config.tsconfigRaw, config.tsconfig)]
        : []),
      ...(options.includeAdapterPlugins === false
        ? []
        : config.adapters.flatMap((adapter) => adapter.plugins?.(config) ?? [])),
    ],
    appType: 'custom',
    resolve: {
      dedupe: config.monorepo.dedupe,
      ...(compiledAliases.aliases.length > 0 ? { alias: compiledAliases.aliases } : {}),
    },
    ssr: {
      target: 'node',
      external: [...new Set(ssrExternal)],
      noExternal: [...config.external.noExternal, ...config.external.exclude],
    },
    define: createEnvDefine(config),
    build: {
      ssr: multiEntry ? true : config.entry,
      outDir: resolve(config.root, config.build.outDir),
      emptyOutDir: config.build.emptyOutDir,
      sourcemap: config.build.sourcemap,
      minify: config.build.minify,
      target: config.build.target,
      reportCompressedSize: false,
      rolldownOptions: bundlerOptions,
    },
  }
}

/**
 * Compile externalization rules to Rust-native RegExp patterns whenever possible to avoid
 * crossing the Rolldown Rust <-> JS N-API boundary on every module import.
 */
function createRolldownExternalOption(
  config: ResolvedViteLinkConfig,
): Array<string | RegExp> | ((id: string) => boolean) {
  const blockers = [...config.external.exclude, ...config.external.noExternal]
  const rawExternal = [...config.external.include, ...config.external.alwaysExternal]

  if (blockers.length === 0) {
    return compileStaticExternals(rawExternal)
  }

  const hasRegexExternal = rawExternal.some((item) => item instanceof RegExp)
  const hasSubpathBlocker = blockers.some(
    (item) =>
      item instanceof RegExp ||
      (typeof item === 'string' &&
        rawExternal.some(
          (ext) => typeof ext === 'string' && item !== ext && item.startsWith(`${ext}/`),
        )),
  )

  if (!hasRegexExternal && !hasSubpathBlocker) {
    const filtered = rawExternal.filter(
      (item): item is string => typeof item === 'string' && !matchesPattern(item, blockers),
    )
    return compileStaticExternals(filtered)
  }

  return createExternalPredicate(config)
}

function compileStaticExternals(patterns: Array<string | RegExp>): Array<string | RegExp> {
  const seen = new Set<string>()
  const output: Array<string | RegExp> = []
  for (const pattern of patterns) {
    if (typeof pattern === 'string') {
      if (seen.has(pattern)) continue
      seen.add(pattern)
      output.push(new RegExp(`^${escapeRegex(pattern)}(?:/|$)`))
    } else {
      output.push(pattern)
    }
  }
  return output
}

function escapeRegex(input: string): string {
  return input.replace(/[|\\{}()[\]^$+?.*]/g, '\\$&')
}

export function createExternalPredicate(config: ResolvedViteLinkConfig) {
  const isExcluded = createPatternMatcher(config.external.exclude)
  const isNoExternal = createPatternMatcher(config.external.noExternal)
  const isAlwaysExternal = createPatternMatcher(config.external.alwaysExternal)
  const isIncluded = createPatternMatcher(config.external.include)

  return (id: string): boolean => {
    if (
      id.startsWith('.') ||
      id.startsWith('/') ||
      id.startsWith('\0') ||
      isAbsolute(id) ||
      /^[A-Za-z]:[\\/]/.test(id)
    ) {
      return false
    }
    if (isExcluded(id)) return false
    if (isNoExternal(id)) return false
    if (isAlwaysExternal(id)) return true
    if (isIncluded(id)) return true
    return false
  }
}

function createEnvDefine(config: ResolvedViteLinkConfig): Record<string, string> {
  const define: Record<string, string> = {}

  if (config.env.keepRuntime) {
    define['process.env.NODE_ENV'] = 'process.env.NODE_ENV'
  }

  const secretPolicy = {
    allowInline: config.env.allowInline,
    secretPatterns: config.env.secretPatterns,
  }
  const inlineKeys = config.env.inline.filter(
    (key) =>
      key.length > 0 &&
      !(config.env.keepRuntime && key === 'NODE_ENV') &&
      !(config.env.forbidInlineSecrets && looksLikeSecretName(key, secretPolicy)),
  )
  const env = inlineKeys.length > 0 ? loadEnv(config.mode, config.root, inlineKeys) : {}

  for (const key of inlineKeys) {
    if (key in env) {
      define[`process.env.${key}`] = JSON.stringify(env[key])
    }
  }

  return define
}
