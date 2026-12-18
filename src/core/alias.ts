import { dirname, isAbsolute, resolve } from 'node:path'
import type { Plugin } from 'vite'
import {
  isCachedFileStillPresent,
  normalizeDrivePath,
  resolveExistingModule,
  type DirectorySnapshot,
} from './alias-fs'
import { getBaseUrl, getTsconfigPaths } from './tsconfig'
export { compileTsconfigAliases, type CompiledTsconfigAliases } from './tsconfig-alias'

interface TsconfigPathEntry {
  key: string
  replacement: string
  regex?: RegExp
}

export function createTsconfigPathResolverPlugin(
  tsconfig: Record<string, unknown>,
  tsconfigPath: string,
): Plugin {
  const paths = getTsconfigPaths(tsconfig)
  const baseUrl = getBaseUrl(tsconfig, tsconfigPath)
  const cache = new Map<string, string>()
  const dirCache = new Map<string, DirectorySnapshot | null>()
  const unmatchedBareSpecifiers = new Set<string>()
  let inBuild = false

  const entries: TsconfigPathEntry[] = Object.entries(paths).flatMap(([key, replacements]) =>
    replacements.filter(Boolean).map((replacement) =>
      key.includes('*')
        ? {
            key,
            replacement,
            regex: new RegExp(`^${key.split('*').map(escapeRegex).join('(.+)')}$`),
          }
        : { key, replacement },
    ),
  )

  const clearCaches = () => {
    cache.clear()
    dirCache.clear()
  }

  return {
    name: 'vite-link:module-canonicalizer',
    enforce: 'pre',
    buildStart() {
      inBuild = true
      clearCaches()
    },
    buildEnd() {
      inBuild = false
    },
    watchChange() {
      clearCaches()
    },
    resolveId(source, importer) {
      const { clean: sourceId, query } = splitQuery(source)
      if (!sourceId || isVirtualId(sourceId)) return null
      if (unmatchedBareSpecifiers.has(sourceId)) return null

      const importerId = importer ? splitQuery(importer).clean : undefined
      const cacheKey = `${importerId ?? ''}\0${sourceId}`
      const cached = cache.get(cacheKey)
      if (cached) {
        if (inBuild || isCachedFileStillPresent(cached, dirCache)) {
          return query ? `${cached}${query}` : cached
        }
        cache.delete(cacheKey)
        dirCache.clear()
      }

      const tsconfigResult = resolveTsconfigPath(sourceId, baseUrl, entries, dirCache, inBuild)
      if (tsconfigResult.resolved) {
        if (cache.size >= MODULE_RESOLUTION_CACHE_LIMIT) cache.clear()
        cache.set(cacheKey, tsconfigResult.resolved)
        return query ? `${tsconfigResult.resolved}${query}` : tsconfigResult.resolved
      }

      if (isBareSpecifier(sourceId)) {
        if (!tsconfigResult.matchedPattern) {
          if (unmatchedBareSpecifiers.size >= MODULE_RESOLUTION_CACHE_LIMIT) {
            unmatchedBareSpecifiers.clear()
          }
          unmatchedBareSpecifiers.add(sourceId)
        }
        return null
      }

      const resolved = resolveLocalPath(sourceId, importerId, dirCache, inBuild) ?? null
      if (resolved) {
        if (cache.size >= MODULE_RESOLUTION_CACHE_LIMIT) cache.clear()
        cache.set(cacheKey, resolved)
        return query ? `${resolved}${query}` : resolved
      }
      return null
    },
  }
}

function escapeRegex(input: string): string {
  return input.replace(/[|\\{}()[\]^$+?.*]/g, '\\$&')
}

function resolveTsconfigPath(
  source: string,
  baseUrl: string,
  entries: TsconfigPathEntry[],
  dirCache: Map<string, DirectorySnapshot | null>,
  inBuild: boolean,
): { resolved: string | undefined; matchedPattern: boolean } {
  if (!source || isVirtualId(source)) return { resolved: undefined, matchedPattern: false }

  let matchedPattern = false
  for (const entry of entries) {
    if (entry.regex) {
      const match = entry.regex.exec(source)
      if (!match) continue
      matchedPattern = true
      let index = 0
      const values = match.slice(1)
      const replacement = entry.replacement.replaceAll('*', () => values[index++] ?? '')
      const resolved = resolveExistingModule(resolve(baseUrl, replacement), dirCache, inBuild)
      if (resolved) return { resolved, matchedPattern: true }
      continue
    }
    if (source !== entry.key) continue
    matchedPattern = true
    const resolved = resolveExistingModule(resolve(baseUrl, entry.replacement), dirCache, inBuild)
    if (resolved) return { resolved, matchedPattern: true }
  }
  return { resolved: undefined, matchedPattern }
}

function resolveLocalPath(
  source: string,
  importer: string | undefined,
  dirCache: Map<string, DirectorySnapshot | null>,
  inBuild: boolean,
): string | undefined {
  if (!source || isVirtualId(source) || isBareSpecifier(source)) return undefined

  if (source.startsWith('.')) {
    if (!importer || isVirtualId(importer) || importer.includes('/node_modules/')) return undefined
    return resolveExistingModule(
      resolve(dirname(normalizeDrivePath(importer)), source),
      dirCache,
      inBuild,
    )
  }
  if (isAbsoluteSpecifier(source)) {
    const resolved = resolveExistingModule(normalizeDrivePath(source), dirCache, inBuild)
    return resolved?.includes('/node_modules/') ? undefined : resolved
  }
  return undefined
}

function splitQuery(id: string): { clean: string; query: string } {
  const index = id.indexOf('?')
  if (index === -1) return { clean: normalizeDrivePath(id), query: '' }
  return { clean: normalizeDrivePath(id.slice(0, index)), query: id.slice(index) }
}

function isBareSpecifier(source: string): boolean {
  return !source.startsWith('.') && !isAbsoluteSpecifier(source)
}

function isAbsoluteSpecifier(source: string): boolean {
  return isAbsolute(source) || /^[A-Za-z]:[\\/]/.test(source) || /^\/[A-Za-z]:\//.test(source)
}

function isVirtualId(source: string): boolean {
  return source.startsWith('\0') || source.startsWith('node:') || source.startsWith('data:')
}

const MODULE_RESOLUTION_CACHE_LIMIT = 50_000
