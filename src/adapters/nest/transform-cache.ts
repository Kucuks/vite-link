import { createHash } from 'node:crypto'
import { statSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

export interface CachedTransformEntry {
  code: string
  map: unknown
}

const CACHE_VERSION = 1

export function createTransformCacheKey(parts: {
  cleanId: string
  isEntry: boolean
  compilerMode: string
  emitDecoratorMetadata: boolean
  sourcemap: boolean
  target: string | string[]
  code: string
}): string {
  const targetKey = Array.isArray(parts.target) ? parts.target.join(',') : parts.target
  return createHash('sha1')
    .update(
      `v${CACHE_VERSION}\0${parts.cleanId}\0${parts.isEntry ? '1' : '0'}\0${parts.compilerMode}\0${parts.emitDecoratorMetadata ? '1' : '0'}\0${parts.sourcemap ? '1' : '0'}\0${targetKey}\0`,
    )
    .update(parts.code)
    .digest('hex')
}

export function resolveDiskTransformCacheDir(root: string): string | undefined {
  if (process.env.VITE_LINK_DISABLE_TRANSFORM_CACHE === '1') return undefined
  try {
    const nodeModules = resolve(root, 'node_modules')
    if (statSync(nodeModules).isDirectory()) {
      return join(nodeModules, '.vite-link', 'ts-transform-cache')
    }
  } catch {
    // Only persist cache when node_modules exists and is accessible.
  }
  return undefined
}

export async function readDiskTransformCache(
  cacheDir: string | undefined,
  key: string,
): Promise<CachedTransformEntry | undefined> {
  if (!cacheDir) return undefined
  try {
    const raw = await readFile(join(cacheDir, `${key}.json`), 'utf8')
    const parsed = JSON.parse(raw) as Partial<CachedTransformEntry>
    if (typeof parsed.code === 'string') {
      return { code: parsed.code, map: parsed.map ?? null }
    }
  } catch {
    // Cache miss or unreadable entry; fall through to transform.
  }
  return undefined
}

export async function writeDiskTransformCache(
  cacheDir: string | undefined,
  key: string,
  entry: CachedTransformEntry,
): Promise<void> {
  if (!cacheDir) return
  try {
    await mkdir(cacheDir, { recursive: true })
    await writeFile(join(cacheDir, `${key}.json`), JSON.stringify(entry), 'utf8')
  } catch {
    // Best-effort cache write; ignore read-only filesystems or race conditions.
  }
}
