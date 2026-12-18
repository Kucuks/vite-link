import type { Stats } from 'node:fs'
import { lstat, realpath } from 'node:fs/promises'
import { dirname, relative, resolve } from 'node:path'
import { ensureDir } from '../core/fs'
import { findNearestExistingRealPath, isOutside } from '../core/path-safety'

export interface AssetBoundaryCache {
  realRoot: Promise<string>
  realRootValue?: string
  realSourceDirs: Map<string, Promise<string>>
  verifiedSourceDirs: Set<string>
  realOutDirs: Map<string, Promise<{ realOutDir: string; createdFresh: boolean }>>
  verifiedTargetParents: Map<string, Promise<boolean>>
  verifiedTargetParentFresh: Map<string, boolean>
}

export function createAssetBoundaryCache(root: string): AssetBoundaryCache {
  const cache: AssetBoundaryCache = {
    realRoot: realpath(root).then((value) => {
      cache.realRootValue = value
      return value
    }),
    realSourceDirs: new Map(),
    verifiedSourceDirs: new Set(),
    realOutDirs: new Map(),
    verifiedTargetParents: new Map(),
    verifiedTargetParentFresh: new Map(),
  }
  return cache
}

export async function assertRealAssetSourceContained(
  root: string,
  file: string,
  cache?: AssetBoundaryCache,
  preFetchedStat?: Stats,
): Promise<Stats | undefined> {
  if (!cache) {
    const [realRoot, realFile] = await Promise.all([realpath(root), realpath(file)])
    if (isOutside(relative(realRoot, realFile))) {
      throw new Error(`Asset source resolves outside the project root: ${file}`)
    }
    return preFetchedStat
  }

  const sourceDir = dirname(file)
  if (
    preFetchedStat &&
    !preFetchedStat.isSymbolicLink() &&
    cache.verifiedSourceDirs.has(sourceDir)
  ) {
    return preFetchedStat
  }

  let realSourceDirPromise = cache.realSourceDirs.get(sourceDir)
  if (!realSourceDirPromise) {
    realSourceDirPromise = realpath(sourceDir)
    cache.realSourceDirs.set(sourceDir, realSourceDirPromise)
  }

  const [realRoot, realSourceDir, fileStat] = await Promise.all([
    cache.realRootValue === undefined ? cache.realRoot : Promise.resolve(cache.realRootValue),
    realSourceDirPromise,
    preFetchedStat ? Promise.resolve(preFetchedStat) : lstat(file),
  ])
  if (isOutside(relative(realRoot, realSourceDir))) {
    throw new Error(`Asset source resolves outside the project root: ${file}`)
  }
  cache.verifiedSourceDirs.add(sourceDir)
  if (fileStat.isSymbolicLink()) {
    const realFile = await realpath(file)
    if (isOutside(relative(realRoot, realFile))) {
      throw new Error(`Asset source resolves outside the project root: ${file}`)
    }
  }
  return fileStat
}

/**
 * Validate containment BEFORE creating any directory so symlinks pointing outside
 * the project root can never cause directory creation outside the workspace.
 */
export async function assertRealAssetTargetContained(
  root: string,
  outDir: string,
  target: string,
  cache?: AssetBoundaryCache,
  options: { skipExistingTargetStat?: boolean } = {},
): Promise<Stats | undefined> {
  let createdFresh = false

  if (cache) {
    const targetParent = dirname(target)
    const parentKey = `${outDir}\0${targetParent}`
    const cachedFresh = cache.verifiedTargetParentFresh.get(parentKey)
    if (cachedFresh === undefined) {
      let realOutDirPromise = cache.realOutDirs.get(outDir)
      if (!realOutDirPromise) {
        realOutDirPromise = verifyAndEnsureOutDir(cache.realRoot, outDir)
        cache.realOutDirs.set(outDir, realOutDirPromise)
      }
      let verifiedParent = cache.verifiedTargetParents.get(parentKey)
      if (!verifiedParent) {
        verifiedParent = verifyAndEnsureTargetParent(realOutDirPromise, targetParent, target).then(
          (fresh) => {
            cache.verifiedTargetParentFresh.set(parentKey, fresh)
            return fresh
          },
        )
        cache.verifiedTargetParents.set(parentKey, verifiedParent)
      }
      createdFresh = await verifiedParent
    } else {
      createdFresh = cachedFresh
    }
  } else {
    const realRoot = await realpath(root)
    const outDirInfo = await verifyAndEnsureOutDir(Promise.resolve(realRoot), outDir)
    createdFresh = await verifyAndEnsureTargetParent(
      Promise.resolve(outDirInfo),
      dirname(target),
      target,
    )
  }

  if (options.skipExistingTargetStat || createdFresh) return undefined

  try {
    const targetStat = await lstat(target)
    if (targetStat.isSymbolicLink()) {
      throw new Error(`Asset target must not be a symbolic link: ${target}`)
    }
    return targetStat
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined
    throw error
  }
}

async function verifyAndEnsureOutDir(
  realRootPromise: Promise<string>,
  outDir: string,
): Promise<{ realOutDir: string; createdFresh: boolean }> {
  const [realRoot, existedBefore, nearestOutAncestor] = await Promise.all([
    realRootPromise,
    directoryExists(outDir),
    findNearestExistingRealPath(outDir),
  ])
  if (isOutside(relative(realRoot, nearestOutAncestor))) {
    throw new Error(`Asset output directory resolves outside the project root: ${outDir}`)
  }
  if (!existedBefore) {
    await ensureDir(outDir)
  }
  const realOutDir = await realpath(outDir)
  if (isOutside(relative(realRoot, realOutDir))) {
    throw new Error(`Asset output directory resolves outside the project root: ${outDir}`)
  }
  return { realOutDir, createdFresh: !existedBefore }
}

async function verifyAndEnsureTargetParent(
  outDirInfoPromise: Promise<{ realOutDir: string; createdFresh: boolean }>,
  targetParent: string,
  target: string,
): Promise<boolean> {
  const { realOutDir, createdFresh: outDirCreatedFresh } = await outDirInfoPromise
  const existedBefore = await directoryExists(targetParent)
  const nearestParent = await findNearestExistingRealPath(targetParent)
  if (isOutside(relative(realOutDir, nearestParent))) {
    throw new Error(`Asset target resolves outside its output directory: ${target}`)
  }
  if (!existedBefore) {
    await ensureDir(targetParent)
  }
  const realTargetParent = await realpath(targetParent)
  if (isOutside(relative(realOutDir, realTargetParent))) {
    throw new Error(`Asset target resolves outside its output directory: ${target}`)
  }
  return outDirCreatedFresh || !existedBefore
}

async function directoryExists(path: string): Promise<boolean> {
  try {
    await lstat(path)
    return true
  } catch {
    return false
  }
}

export function normalizeTargetKey(target: string): string {
  return process.platform === 'win32' || process.platform === 'darwin'
    ? target.toLowerCase()
    : target
}

export function normalizeProtectedOutputs(paths: ReadonlySet<string>): Set<string> {
  return new Set([...paths].map((path) => normalizeTargetKey(resolve(path))))
}

export function assertNotProtectedOutput(
  protectedTargets: ReadonlySet<string>,
  target: string,
): void {
  if (protectedTargets.has(normalizeTargetKey(target))) {
    throw new Error(`Asset target collision with emitted build output: ${target}`)
  }
}
