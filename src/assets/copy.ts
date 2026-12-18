import { constants as fsConstants, type Stats } from 'node:fs'
import { copyFile, rm } from 'node:fs/promises'
import { availableParallelism } from 'node:os'
import { dirname, isAbsolute, relative, resolve } from 'node:path'
import type { AssetPattern, ResolvedViteLinkConfig } from '../types'
import { mapConcurrent } from '../core/concurrency'
import { fileExists, toPosixPath } from '../core/fs'
import { isExcludedByGlob, matchesGlobPattern } from '../core/glob'
import { isOutside } from '../core/path-safety'
import {
  assertNotProtectedOutput,
  assertRealAssetSourceContained,
  assertRealAssetTargetContained,
  createAssetBoundaryCache,
  normalizeProtectedOutputs,
  normalizeTargetKey,
} from './boundary'

const ASSET_COPY_FLAGS = process.platform === 'win32' ? 0 : fsConstants.COPYFILE_FICLONE

export interface AssetCopyResult {
  copied: number
  skipped: number
  removed: number
  files: string[]
}

export async function copyAssets(
  config: ResolvedViteLinkConfig,
  protectedOutputs: ReadonlySet<string> = collectEmittedOutputPaths(config),
): Promise<AssetCopyResult> {
  if (config.assets.length === 0) return { copied: 0, skipped: 0, removed: 0, files: [] }

  const tasks: Array<{ source: string; target: string; outDir: string; stat?: Stats }> = []
  const targetOwners = new Map<string, string>()
  const protectedTargets = normalizeProtectedOutputs(protectedOutputs)

  const matchedGroups = await Promise.all(
    config.assets.map(async (pattern) => ({
      pattern,
      matches: await matchAssetFiles(config, pattern),
    })),
  )

  for (const { pattern, matches } of matchedGroups) {
    for (const match of matches) {
      const { target, outDir } = resolveAssetMapping(
        config.root,
        config.build.outDir,
        pattern,
        match.path,
      )
      const targetKey = normalizeTargetKey(target)
      assertNotProtectedOutput(protectedTargets, target)
      const previous = targetOwners.get(targetKey)
      if (previous && previous !== match.path) {
        throw new Error(
          `Asset target collision: ${previous} and ${match.path} both map to ${target}`,
        )
      }
      if (previous) continue
      targetOwners.set(targetKey, match.path)
      tasks.push({
        source: match.path,
        target,
        outDir,
        ...(match.stats ? { stat: match.stats } : {}),
      })
    }
  }

  if (tasks.length === 0) return { copied: 0, skipped: 0, removed: 0, files: [] }

  const boundaryCache = createAssetBoundaryCache(config.root)
  let copied = 0
  let skipped = 0
  const files = await mapConcurrent(
    tasks,
    getAssetCopyConcurrency(),
    async ({ source, target, outDir, stat }) => {
      const sourceStat =
        stat && !stat.isSymbolicLink() && boundaryCache.verifiedSourceDirs.has(dirname(source))
          ? stat
          : await assertRealAssetSourceContained(config.root, source, boundaryCache, stat)
      const targetStat = await assertRealAssetTargetContained(
        config.root,
        outDir,
        target,
        boundaryCache,
      )
      if (shouldCopyAsset(sourceStat, targetStat)) {
        await copyFile(source, target, ASSET_COPY_FLAGS)
        copied += 1
      } else {
        skipped += 1
      }
      return target
    },
  )

  return { copied, skipped, removed: 0, files }
}

export async function copyChangedAsset(
  config: ResolvedViteLinkConfig,
  file: string,
  protectedOutputs: ReadonlySet<string> = collectEmittedOutputPaths(config),
): Promise<{ copied: boolean; removed: boolean; restart: boolean; target?: string }> {
  const absolute = isAbsolute(file) ? file : resolve(config.root, file)
  const pattern = findMatchingAssetPattern(config, absolute)
  if (!pattern) return { copied: false, removed: false, restart: false }

  const { target, outDir } = resolveAssetMapping(
    config.root,
    config.build.outDir,
    pattern,
    absolute,
  )
  assertNotProtectedOutput(normalizeProtectedOutputs(protectedOutputs), target)
  if (await fileExists(absolute)) {
    await assertRealAssetSourceContained(config.root, absolute)
    await assertRealAssetTargetContained(config.root, outDir, target)
    await copyFile(absolute, target, ASSET_COPY_FLAGS)
    return { copied: true, removed: false, restart: pattern.restart ?? false, target }
  }

  if (await fileExists(target)) {
    await assertRealAssetTargetContained(config.root, outDir, target)
    await rm(target, { force: true })
    return { copied: false, removed: true, restart: pattern.restart ?? false, target }
  }
  return { copied: false, removed: false, restart: pattern.restart ?? false, target }
}

export function findMatchingAssetPattern(
  config: ResolvedViteLinkConfig,
  file: string,
): AssetPattern | undefined {
  const absolute = isAbsolute(file) ? file : resolve(config.root, file)

  for (const pattern of config.assets) {
    if (!matchesGlobPattern(config.root, absolute, pattern.include)) continue
    if (isExcludedByGlob(config.root, absolute, pattern.exclude)) continue
    return pattern
  }
  return undefined
}

async function matchAssetFiles(
  config: ResolvedViteLinkConfig,
  pattern: AssetPattern,
): Promise<Array<{ path: string; stats?: Stats }>> {
  const { default: fg } = await import('fast-glob')
  const include = Array.isArray(pattern.include) ? pattern.include : [pattern.include]
  const exclude = Array.isArray(pattern.exclude)
    ? pattern.exclude
    : pattern.exclude
      ? [pattern.exclude]
      : []
  const outDirRelative = toPosixPath(
    relative(config.root, resolve(config.root, config.build.outDir)),
  )
  const outDirIgnore =
    outDirRelative && !outDirRelative.startsWith('..') ? `${outDirRelative}/**` : '**/dist/**'

  const entries = await fg(include, {
    cwd: config.root,
    absolute: true,
    onlyFiles: true,
    stats: true,
    ignore: ['**/node_modules/**', outDirIgnore, ...exclude],
    followSymbolicLinks: false,
  })
  return entries.map((entry) => ({
    path: entry.path,
    ...(entry.stats ? { stats: entry.stats } : {}),
  }))
}

export function resolveAssetTarget(
  root: string,
  buildOutDir: string,
  pattern: AssetPattern,
  file: string,
): string {
  return resolveAssetMapping(root, buildOutDir, pattern, file).target
}

function resolveAssetMapping(
  root: string,
  buildOutDir: string,
  pattern: AssetPattern,
  file: string,
): { target: string; outDir: string } {
  const base = resolve(root, pattern.base ?? inferBase(pattern))
  const outDir = resolve(root, pattern.outDir ?? buildOutDir)
  const rel = relative(base, file)
  if (isOutside(rel)) {
    throw new Error(`Asset source is outside its configured base: ${file}`)
  }

  const target = resolve(outDir, rel)
  if (isOutside(relative(outDir, target))) {
    throw new Error(`Asset target escapes its configured output directory: ${target}`)
  }
  return { target, outDir }
}

function inferBase(pattern: AssetPattern): string {
  const first = Array.isArray(pattern.include) ? pattern.include[0] : pattern.include
  if (!first) return '.'
  const wildcardIndex = first.search(/[*{]/)
  const prefix = wildcardIndex === -1 ? dirname(first) : first.slice(0, wildcardIndex)
  const clean = prefix.replace(/[/\\][^/\\]*$/, '')
  return toPosixPath(clean || '.')
}

function shouldCopyAsset(sourceStat: Stats | undefined, targetStat: Stats | undefined): boolean {
  if (!sourceStat || !targetStat || !targetStat.isFile()) return true
  return sourceStat.size !== targetStat.size || targetStat.mtimeMs < sourceStat.mtimeMs
}

/** Collect the emitted entry, chunks and assets reported by a Vite build. */
export function collectEmittedOutputPaths(
  config: ResolvedViteLinkConfig,
  buildResult?: unknown,
): Set<string> {
  const outDir = resolve(config.root, config.build.outDir)
  const paths = new Set<string>(
    Object.keys(config.entries).length > 1
      ? Object.keys(config.entries).map((name) =>
          resolve(outDir, config.build.entryFileName.replaceAll('[name]', name)),
        )
      : [resolve(outDir, config.build.entryFileName)],
  )
  const results = Array.isArray(buildResult) ? buildResult : [buildResult]
  for (const result of results) {
    if (!result || typeof result !== 'object' || !('output' in result)) continue
    const output = result.output
    if (!Array.isArray(output)) continue
    for (const item of output) {
      if (!item || typeof item !== 'object' || !('fileName' in item)) continue
      if (typeof item.fileName === 'string') {
        const emittedPath = resolve(outDir, item.fileName)
        paths.add(emittedPath)
        if (
          'type' in item &&
          item.type === 'chunk' &&
          (config.build.sourcemap === true || config.build.sourcemap === 'hidden')
        ) {
          paths.add(`${emittedPath}.map`)
        }
      }
    }
  }
  return paths
}

function getAssetCopyConcurrency(): number {
  const parallelism = typeof availableParallelism === 'function' ? availableParallelism() : 4
  return Math.min(64, Math.max(16, parallelism * 4))
}
