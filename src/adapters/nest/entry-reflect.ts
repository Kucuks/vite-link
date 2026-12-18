import { realpathSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import type { Plugin } from 'vite'
import { resolveViteLinkConfig } from '../../config/defaults'
import { toPosixPath } from '../../core/fs'
import type { ResolvedViteLinkConfig, ViteLinkOptions } from '../../types'

const TS_FILE_RE = /\.(?:[cm]?ts)$/
const DTS_FILE_RE = /\.d\.[cm]?ts$/
const REFLECT_METADATA_RE =
  /(?:import\s+['"]reflect-metadata['"]|from\s+['"]reflect-metadata['"]|require\(['"]reflect-metadata['"]\))/
const FIRST_IMPORT_OR_REQUIRE_RE =
  /(?:^\s*import\s+(?:type\s+)?[\s\S]*?(?:from\s+['"][^'"]+['"]|['"][^'"]+['"])|\brequire\s*\(\s*['"][^'"]+['"]\s*\))/m

export function createNestEntryReflectPlugin(
  options: ViteLinkOptions | ResolvedViteLinkConfig,
): Plugin {
  let resolved = isResolvedConfig(options) ? Promise.resolve(options) : undefined
  let entryIds = new Set<string>()
  let entryBasenames = new Set<string>()
  const entryIdFilter = buildEntryIdFilter(options)

  const prepare = async (viteRoot?: string, viteMode?: string) => {
    const root = options.root ?? viteRoot
    resolved ??= resolveViteLinkConfig(
      { ...options, ...(root ? { root } : {}) },
      'production',
      viteMode ?? 'production',
    )
    const config = await resolved
    entryIds = collectEntryIds(config)
    entryBasenames = new Set([...entryIds].map((id) => basename(id)))
  }

  return {
    name: 'vite-link:nest-entry-reflect',
    enforce: 'pre',
    async configResolved(config) {
      await prepare(config.root, config.mode)
    },
    transform: {
      filter: {
        id: { include: entryIdFilter, exclude: [DTS_FILE_RE, /node_modules/] },
      },
      async handler(code, id) {
        const cleanId = id.split('?')[0]
        if (!cleanId) return null
        if (entryIds.size === 0) await prepare()
        if (!entryBasenames.has(basename(cleanId)) || !entryIds.has(normalizeNestId(cleanId))) {
          return null
        }
        if (hasReflectMetadataFirst(code)) return null
        return {
          code: `import 'reflect-metadata';\n${code}`,
          map: null,
        }
      },
    },
  }
}

function buildEntryIdFilter(options: ViteLinkOptions | ResolvedViteLinkConfig): RegExp | RegExp[] {
  const candidates: string[] = []
  if (isResolvedConfig(options)) {
    candidates.push(options.entry, ...Object.values(options.entries))
  } else if (typeof options.entry === 'string') {
    candidates.push(options.entry)
  } else if (options.entry && typeof options.entry === 'object') {
    candidates.push(...Object.values(options.entry))
  } else {
    candidates.push('src/main.ts')
  }

  const names = [...new Set(candidates.map((entry) => basename(entry)).filter(Boolean))]
  if (names.length === 0) return TS_FILE_RE
  return names.map((name) => new RegExp(`(?:^|[\\\\/])${escapeRegex(name)}(?:\\?.*)?$`))
}

function escapeRegex(value: string): string {
  return value.replace(/[|\\{}()[\]^$+?.*]/g, '\\$&')
}

export function maybePrependReflectMetadata(output: string, isEntry: boolean): string {
  if (!isEntry || hasReflectMetadataFirst(output)) return output
  return `import 'reflect-metadata';\n${output}`
}

export function hasReflectMetadataFirst(code: string): boolean {
  const reflectIndex = code.search(REFLECT_METADATA_RE)
  if (reflectIndex === -1) return false
  const firstImportIndex = code.search(FIRST_IMPORT_OR_REQUIRE_RE)
  return firstImportIndex === -1 || reflectIndex <= firstImportIndex
}

export function collectEntryIds(config: ResolvedViteLinkConfig): Set<string> {
  const ids = new Set<string>()
  for (const entry of [config.entry, ...Object.values(config.entries)]) {
    ids.add(normalizeNestId(entry))
    try {
      ids.add(normalizeNestId(realpathSync(entry)))
    } catch {
      // Entry may not exist yet during config resolution.
    }
  }
  return ids
}

export function normalizeNestId(id: string): string {
  return toPosixPath(resolve(id)).replace(/^\/([A-Za-z]:\/)/, '$1')
}

export function isResolvedConfig(
  value: ViteLinkOptions | ResolvedViteLinkConfig,
): value is ResolvedViteLinkConfig {
  return 'originalOptions' in value && 'packageJson' in value
}
