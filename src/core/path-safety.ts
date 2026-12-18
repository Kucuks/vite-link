import { realpath } from 'node:fs/promises'
import { dirname, isAbsolute, relative, resolve } from 'node:path'

export function isOutside(relativePath: string): boolean {
  return (
    relativePath === '..' ||
    relativePath.startsWith('../') ||
    relativePath.startsWith('..\\') ||
    isAbsolute(relativePath)
  )
}

export function isAbsoluteOrParentPath(path: string): boolean {
  const normalized = path.replaceAll('\\', '/')
  return (
    normalized.startsWith('/') ||
    /^[A-Za-z]:/.test(normalized) ||
    normalized.split('/').includes('..')
  )
}

export async function findNearestExistingRealPath(path: string): Promise<string> {
  let current = resolve(path)
  while (true) {
    try {
      return await realpath(current)
    } catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error
      const parent = dirname(current)
      if (parent === current) throw error
      current = parent
    }
  }
}

export async function isPathContained(root: string, target: string): Promise<boolean> {
  const absoluteRoot = resolve(root)
  const absoluteTarget = resolve(target)
  if (isOutside(relative(absoluteRoot, absoluteTarget))) return false

  const [realRoot, realTargetAncestor] = await Promise.all([
    realpath(absoluteRoot),
    findNearestExistingRealPath(absoluteTarget),
  ])
  return !isOutside(relative(realRoot, realTargetAncestor))
}

export async function isPathStrictlyInside(root: string, target: string): Promise<boolean> {
  const absoluteRoot = resolve(root)
  const absoluteTarget = resolve(target)
  const rel = relative(absoluteRoot, absoluteTarget)
  if (rel === '' || isOutside(rel)) return false

  const [realRoot, realTargetAncestor] = await Promise.all([
    realpath(absoluteRoot),
    findNearestExistingRealPath(absoluteTarget),
  ])
  const realRel = relative(realRoot, realTargetAncestor)
  if (isOutside(realRel)) return false
  // If the target itself already exists and resolves to the root itself (e.g. symlink to root), reject.
  try {
    const realTarget = await realpath(absoluteTarget)
    return relative(realRoot, realTarget) !== '' && !isOutside(relative(realRoot, realTarget))
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return true
    throw error
  }
}
