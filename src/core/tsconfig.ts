import { createRequire } from 'node:module'
import { dirname, isAbsolute, resolve } from 'node:path'
import { fileExists, parseJsonc, readText } from './fs'

export interface TsconfigReadResult {
  path: string
  json: Record<string, unknown>
}

export async function readTsconfig(path: string): Promise<TsconfigReadResult> {
  const absolute = resolve(path)
  const json = await readTsconfigJson(absolute)
  const merged = await mergeExtends(absolute, json, new Set<string>())
  return { path: absolute, json: merged }
}

async function readTsconfigJson(path: string): Promise<Record<string, unknown>> {
  let text: string
  try {
    text = await readText(path)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(`Failed to read tsconfig ${path}: ${message}`, { cause: error })
  }
  try {
    const parsed = parseJsonc<unknown>(text)
    if (!isPlainObject(parsed)) {
      throw new Error('tsconfig root must be a JSON object')
    }
    return parsed
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(`Failed to read tsconfig ${path}: ${message}`, { cause: error })
  }
}

async function mergeExtends(
  path: string,
  json: Record<string, unknown>,
  seen: Set<string>,
): Promise<Record<string, unknown>> {
  if (seen.has(path)) {
    throw new Error(`Circular tsconfig extends chain detected at ${path}`)
  }
  seen.add(path)

  const configDir = dirname(path)
  const normalizedCurrent = normalizePathSensitiveOptions(
    path,
    expandConfigDir(json, configDir) as Record<string, unknown>,
  )
  const extensions = normalizeExtends(normalizedCurrent.extends)
  if (extensions.length === 0) return normalizedCurrent

  let mergedBase: Record<string, unknown> = {}
  for (const extension of extensions) {
    const basePath = await resolveExtends(path, extension)
    if (!basePath) {
      throw new Error(`Failed to resolve extended tsconfig "${extension}" from ${path}`)
    }

    const baseJson = await readTsconfigJson(basePath)
    const merged = await mergeExtends(basePath, baseJson, new Set(seen))
    mergedBase = mergeTsconfigObjects(mergedBase, merged)
  }

  return mergeTsconfigObjects(mergedBase, { ...normalizedCurrent, extends: undefined })
}

function normalizeExtends(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (Array.isArray(value) && value.every((item) => typeof item === 'string')) return value
  return []
}

async function resolveExtends(path: string, ext: string): Promise<string | undefined> {
  const candidates: string[] = []

  if (ext.startsWith('.')) {
    candidates.push(resolve(dirname(path), ext.endsWith('.json') ? ext : `${ext}.json`))
  } else if (isAbsolute(ext)) {
    candidates.push(ext.endsWith('.json') ? ext : `${ext}.json`)
  } else {
    const req = createRequire(path)
    for (const request of [
      ext,
      ext.endsWith('.json') ? ext : `${ext}.json`,
      `${ext}/tsconfig.json`,
    ]) {
      try {
        candidates.push(req.resolve(request))
      } catch {
        // Continue with the next resolution form.
      }
    }
  }

  for (const candidate of candidates) {
    if (await fileExists(candidate)) return candidate
  }

  return undefined
}

function expandConfigDir(value: unknown, configDir: string): unknown {
  if (typeof value === 'string') {
    return value.includes('${configDir}') ? value.replaceAll('${configDir}', configDir) : value
  }
  if (Array.isArray(value)) {
    return value.map((item) => expandConfigDir(item, configDir))
  }
  if (isPlainObject(value)) {
    const output: Record<string, unknown> = {}
    for (const [key, entry] of Object.entries(value)) {
      output[key] = expandConfigDir(entry, configDir)
    }
    return output
  }
  return value
}

function normalizePathSensitiveOptions(
  path: string,
  json: Record<string, unknown>,
): Record<string, unknown> {
  const compilerOptions = getCompilerOptions(json)
  if (Object.keys(compilerOptions).length === 0) return json

  const configDir = dirname(path)
  const normalized: Record<string, unknown> = { ...compilerOptions }
  const resolvedBaseUrl =
    typeof normalized.baseUrl === 'string'
      ? isAbsolute(normalized.baseUrl)
        ? normalized.baseUrl
        : resolve(configDir, normalized.baseUrl)
      : undefined

  if (resolvedBaseUrl) {
    normalized.baseUrl = resolvedBaseUrl
  }

  if (isPlainObject(normalized.paths)) {
    const pathsBase = resolvedBaseUrl ?? configDir
    const resolvedPaths: Record<string, unknown> = {}
    for (const [alias, targets] of Object.entries(normalized.paths)) {
      if (Array.isArray(targets) && targets.every((item) => typeof item === 'string')) {
        resolvedPaths[alias] = targets.map((target) =>
          isAbsolute(target) ? resolve(target) : resolve(pathsBase, target),
        )
      } else {
        resolvedPaths[alias] = targets
      }
    }
    normalized.paths = resolvedPaths
  }

  return { ...json, compilerOptions: normalized }
}

export function getCompilerOptions(tsconfig: Record<string, unknown>): Record<string, unknown> {
  const options = tsconfig.compilerOptions
  return options && typeof options === 'object' ? (options as Record<string, unknown>) : {}
}

export function getTsconfigPaths(tsconfig: Record<string, unknown>): Record<string, string[]> {
  const options = getCompilerOptions(tsconfig)
  const paths = options.paths
  if (!paths || typeof paths !== 'object') return {}

  const output: Record<string, string[]> = {}
  for (const [key, value] of Object.entries(paths as Record<string, unknown>)) {
    if (Array.isArray(value) && value.every((item) => typeof item === 'string')) {
      output[key] = value as string[]
    }
  }
  return output
}

export function getBaseUrl(tsconfig: Record<string, unknown>, tsconfigPath: string): string {
  const options = getCompilerOptions(tsconfig)
  const baseUrl = options.baseUrl
  if (typeof baseUrl === 'string') {
    return isAbsolute(baseUrl) ? baseUrl : resolve(dirname(tsconfigPath), baseUrl)
  }
  return dirname(tsconfigPath)
}

function mergeTsconfigObjects(
  base: Record<string, unknown>,
  override: Record<string, unknown>,
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...base }
  for (const [key, value] of Object.entries(override)) {
    if (value === undefined) continue
    if (key === 'compilerOptions' && isPlainObject(result[key]) && isPlainObject(value)) {
      // TypeScript replaces compilerOptions.paths wholesale when redefined in a child tsconfig.
      result[key] = { ...result[key], ...value }
    } else if (isPlainObject(result[key]) && isPlainObject(value)) {
      result[key] = mergeTsconfigObjects(result[key], value)
    } else {
      result[key] = value
    }
  }
  return result
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}
