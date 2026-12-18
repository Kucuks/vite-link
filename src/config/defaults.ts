import { relative, resolve } from 'node:path'
import type { ResolvedViteLinkConfig, ViteLinkOptions } from '../types'
import { fileExists } from '../core/fs'
import { readNearestPackageJson } from '../core/package'
import { readTsconfig } from '../core/tsconfig'
import { normalizeAssets } from './normalizers/assets'
import { normalizeBuild } from './normalizers/build'
import { normalizeExternal } from './normalizers/external'
import {
  normalizeDev,
  normalizeDiagnostics,
  normalizeEnv,
  normalizeMetadata,
  normalizeMonorepo,
  normalizeTypecheck,
  type ResolveMode,
} from './normalizers/runtime'
import { validateResolvedViteLinkConfig } from './validate'

export async function resolveViteLinkConfig(
  options: ViteLinkOptions = {},
  mode: ResolveMode = 'development',
  viteMode = mode === 'production' ? 'production' : 'development',
  meta: { configFile?: string | undefined } = {},
): Promise<ResolvedViteLinkConfig> {
  const root = resolve(options.root ?? process.cwd())
  const { entry, entries, multiEntry } = normalizeEntries(root, options.entry, options.dev?.entry)
  const preferredTsconfig = resolve(root, options.tsconfig ?? 'tsconfig.build.json')
  const [preferredExists, packageInfo] = await Promise.all([
    fileExists(preferredTsconfig),
    readNearestPackageJson(root),
  ])
  const tsconfigPath = preferredExists ? preferredTsconfig : resolve(root, 'tsconfig.json')
  const tsconfig = await readTsconfig(tsconfigPath)
  const autoI18n = options.autoI18n ?? true

  const config: ResolvedViteLinkConfig = {
    root,
    mode: viteMode,
    entry,
    entries,
    tsconfig: tsconfigPath,
    sourceRoot: resolve(root, options.sourceRoot ?? inferSourceRoot(entry, root)),
    clearScreen: options.clearScreen ?? true,
    logLevel: options.logLevel ?? 'info',
    autoI18n,
    build: normalizeBuild(options.build, tsconfig.json, packageInfo.json, { multiEntry }),
    dev: normalizeDev(options.dev),
    assets: await normalizeAssets(root, options.assets, autoI18n),
    typecheck: normalizeTypecheck(options.typecheck, options.tsconfig ?? tsconfigPath),
    metadata: normalizeMetadata(options.metadata),
    diagnostics: normalizeDiagnostics(options.diagnostics, mode),
    external: normalizeExternal(options.external, packageInfo.json),
    monorepo: normalizeMonorepo(options.monorepo),
    env: normalizeEnv(options.env),
    tsconfigPaths: options.tsconfigPaths ?? true,
    adapters: options.adapters ?? [],
    configFile: meta.configFile,
    packageJsonPath: packageInfo.path,
    packageJson: packageInfo.json,
    tsconfigRaw: tsconfig.json,
    originalOptions: options,
  }
  await validateResolvedViteLinkConfig(config)
  return config
}

function normalizeEntries(
  root: string,
  rawEntry: ViteLinkOptions['entry'],
  devEntry: string | undefined,
): { entry: string; entries: Record<string, string>; multiEntry: boolean } {
  if (!rawEntry || typeof rawEntry === 'string') {
    const resolved = resolve(root, rawEntry ?? 'src/main.ts')
    return { entry: resolved, entries: { main: resolved }, multiEntry: false }
  }

  const entries: Record<string, string> = {}
  for (const [name, file] of Object.entries(rawEntry)) {
    entries[name] = resolve(root, file)
  }
  const keys = Object.keys(entries)
  if (keys.length === 0) {
    const fallback = resolve(root, 'src/main.ts')
    return { entry: fallback, entries: { main: fallback }, multiEntry: false }
  }
  const selectedKey = devEntry && devEntry in entries ? devEntry : (keys[0] as string)
  const entry = entries[selectedKey] ?? resolve(root, devEntry ?? 'src/main.ts')
  return { entry, entries, multiEntry: keys.length > 1 }
}

function inferSourceRoot(entry: string, root: string): string {
  const segments = relative(root, entry).split(/[\\/]/)
  const sourceDirectory = segments.lastIndexOf('src')
  if (sourceDirectory !== -1 && sourceDirectory < segments.length - 1) {
    return resolve(root, ...segments.slice(0, sourceDirectory + 1))
  }
  return root
}
