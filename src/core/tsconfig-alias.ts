import { resolve } from 'node:path'
import type { Alias } from 'vite'
import { toPosixPath } from './fs'
import { getBaseUrl, getTsconfigPaths } from './tsconfig'

export interface CompiledTsconfigAliases {
  aliases: Alias[]
  hasMultiTargetPaths: boolean
}

/**
 * Compile single-target `tsconfig.paths` into Vite/Rolldown native Rust `resolve.alias` entries.
 * Multi-target fallback paths (e.g. `["./missing/*", "./src/*"]`) stay handled by Rolldown's
 * native `tsconfig` option or the fallback JS resolver.
 */
export function compileTsconfigAliases(
  tsconfig: Record<string, unknown>,
  tsconfigPath: string,
): CompiledTsconfigAliases {
  const paths = getTsconfigPaths(tsconfig)
  const baseUrl = getBaseUrl(tsconfig, tsconfigPath)
  const aliases: Alias[] = []
  let hasMultiTargetPaths = false

  for (const [key, replacements] of Object.entries(paths)) {
    const valid = replacements.filter(Boolean)
    if (valid.length === 0) continue
    if (valid.length > 1) {
      hasMultiTargetPaths = true
      continue
    }
    const target = valid[0] as string
    const starCount = key.split('*').length - 1
    if (starCount > 1 || target.split('*').length - 1 !== starCount) {
      hasMultiTargetPaths = true
      continue
    }

    if (starCount === 0) {
      aliases.push({
        find: new RegExp(`^${escapeRegex(key)}$`),
        replacement: toPosixPath(resolve(baseUrl, target)),
      })
    } else {
      const [prefix, suffix] = key.split('*') as [string, string]
      const [targetPrefix, targetSuffix] = target.split('*') as [string, string]
      const resolvedPrefix = toPosixPath(resolve(baseUrl, targetPrefix || '.'))
      const joinedPrefix =
        targetPrefix.endsWith('/') || targetPrefix.endsWith('\\')
          ? `${resolvedPrefix}/`
          : resolvedPrefix
      aliases.push({
        find: new RegExp(`^${escapeRegex(prefix)}(.+)${escapeRegex(suffix)}$`),
        replacement: `${joinedPrefix}$1${targetSuffix}`,
      })
    }
  }

  return { aliases, hasMultiTargetPaths }
}

function escapeRegex(input: string): string {
  return input.replace(/[|\\{}()[\]^$+?.*]/g, '\\$&')
}
