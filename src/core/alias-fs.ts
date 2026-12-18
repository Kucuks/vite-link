import { readdirSync, realpathSync, statSync } from 'node:fs'
import { basename, dirname, extname } from 'node:path'
import { toPosixPath } from './fs'

export interface DirectoryEntry {
  name: string
  isFile: boolean
  isDirectory: boolean
  isSymbolicLink: boolean
}

export interface DirectorySnapshot {
  realDir: string
  entries: Map<string, DirectoryEntry>
}

export function isCachedFileStillPresent(
  filePath: string,
  dirCache: Map<string, DirectorySnapshot | null>,
): boolean {
  const snapshot = dirCache.get(dirname(filePath))
  if (snapshot) return snapshot.entries.has(normalizeEntryKey(basename(filePath)))
  return isFile(filePath)
}

export function resolveExistingModule(
  target: string,
  dirCache: Map<string, DirectorySnapshot | null>,
  inBuild: boolean,
): string | undefined {
  const normalized = normalizeDrivePath(target)
  const dir = dirname(normalized)
  const hadCachedDir = dirCache.has(dir)
  const resolved = resolveExistingModuleFromCache(normalized, dir, dirCache)
  if (resolved) return resolved

  if (!inBuild && hadCachedDir) {
    dirCache.delete(dir)
    dirCache.delete(normalized)
    return resolveExistingModuleFromCache(normalized, dir, dirCache)
  }
  return undefined
}

function resolveExistingModuleFromCache(
  normalized: string,
  dir: string,
  dirCache: Map<string, DirectorySnapshot | null>,
): string | undefined {
  const snapshot = getDirectorySnapshot(dir, dirCache)
  if (!snapshot) return undefined

  const base = basename(normalized)
  const ext = extname(base)

  const exactEntry = snapshot.entries.get(normalizeEntryKey(base))
  if (exactEntry) {
    const exactMatch = resolveDirectoryEntryAsFile(snapshot.realDir, exactEntry)
    if (exactMatch) return exactMatch
  }

  const tsCounterpart = jsToTsExtension(ext)
  if (tsCounterpart) {
    const entry = snapshot.entries.get(
      normalizeEntryKey(base.slice(0, -ext.length) + tsCounterpart),
    )
    if (entry) {
      const match = resolveDirectoryEntryAsFile(snapshot.realDir, entry)
      if (match) return match
    }
  }

  if (!MODULE_EXTENSIONS.includes(ext)) {
    for (const candidateExt of MODULE_EXTENSIONS) {
      const entry = snapshot.entries.get(normalizeEntryKey(`${base}${candidateExt}`))
      if (!entry) continue
      const match = resolveDirectoryEntryAsFile(snapshot.realDir, entry)
      if (match) return match
    }
  }

  if (exactEntry && (exactEntry.isDirectory || exactEntry.isSymbolicLink)) {
    const subSnapshot = getDirectorySnapshot(normalized, dirCache)
    if (subSnapshot) {
      for (const candidateExt of MODULE_EXTENSIONS) {
        const entry = subSnapshot.entries.get(normalizeEntryKey(`index${candidateExt}`))
        if (!entry) continue
        const match = resolveDirectoryEntryAsFile(subSnapshot.realDir, entry)
        if (match) return match
      }
    }
  }
  return undefined
}

function getDirectorySnapshot(
  dir: string,
  dirCache: Map<string, DirectorySnapshot | null>,
): DirectorySnapshot | null {
  const cached = dirCache.get(dir)
  if (cached !== undefined) return cached

  let snapshot: DirectorySnapshot | null = null
  try {
    const realDir = toPosixPath(realpathSync.native(dir))
    const entries = new Map<string, DirectoryEntry>()
    for (const dirent of readdirSync(realDir, { withFileTypes: true })) {
      entries.set(normalizeEntryKey(dirent.name), {
        name: dirent.name,
        isFile: dirent.isFile(),
        isDirectory: dirent.isDirectory(),
        isSymbolicLink: dirent.isSymbolicLink(),
      })
    }
    snapshot = { realDir, entries }
  } catch {
    snapshot = null
  }

  if (dirCache.size >= DIRECTORY_CACHE_LIMIT) dirCache.clear()
  dirCache.set(dir, snapshot)
  return snapshot
}

function resolveDirectoryEntryAsFile(realDir: string, entry: DirectoryEntry): string | undefined {
  const fullPath = `${realDir}/${entry.name}`
  if (entry.isFile) return fullPath
  if (entry.isSymbolicLink && isFile(fullPath)) return toPosixPath(realpathSync.native(fullPath))
  return undefined
}

export function normalizeDrivePath(path: string): string {
  return toPosixPath(path).replace(/^\/([A-Za-z]:\/)/, '$1')
}

function normalizeEntryKey(name: string): string {
  return IS_CASE_INSENSITIVE_FS ? name.toLowerCase() : name
}

function jsToTsExtension(ext: string): string | undefined {
  if (ext === '.js') return '.ts'
  if (ext === '.mjs') return '.mts'
  if (ext === '.cjs') return '.cts'
  if (ext === '.jsx') return '.tsx'
  return undefined
}

function isFile(path: string): boolean {
  try {
    return statSync(path).isFile()
  } catch {
    return false
  }
}

const DIRECTORY_CACHE_LIMIT = 5_000
const IS_CASE_INSENSITIVE_FS = process.platform === 'win32' || process.platform === 'darwin'
const MODULE_EXTENSIONS = ['.ts', '.mts', '.cts', '.tsx', '.js', '.mjs', '.cjs', '.jsx', '.json']
