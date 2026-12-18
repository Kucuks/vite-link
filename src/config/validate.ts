import { realpath } from 'node:fs/promises'
import { relative, resolve } from 'node:path'
import type { ResolvedViteLinkConfig } from '../types'
import {
  findNearestExistingRealPath,
  isAbsoluteOrParentPath,
  isOutside,
  isPathContained,
  isPathStrictlyInside,
} from '../core/path-safety'

export async function validateResolvedViteLinkConfig(
  config: ResolvedViteLinkConfig,
): Promise<void> {
  const errors = [
    ...validateDev(config),
    ...(await validateSourceRoot(config)),
    ...(await validateBuild(config)),
    ...validateAdapters(config),
    ...validateMetadata(config),
    ...validateAssets(config),
  ]
  if (errors.length === 0) return
  throw new Error(`Invalid Vite Link configuration:\n- ${errors.join('\n- ')}`)
}

async function validateSourceRoot(config: ResolvedViteLinkConfig): Promise<string[]> {
  return (await isPathContained(config.root, config.sourceRoot))
    ? []
    : ['`sourceRoot` must resolve inside the project root.']
}

function validateDev(config: ResolvedViteLinkConfig): string[] {
  const errors: string[] = []
  if (!Number.isInteger(config.dev.port) || config.dev.port < 0 || config.dev.port > 65_535) {
    errors.push('`dev.port` must be an integer between 0 and 65535.')
  }
  if (!Number.isFinite(config.dev.debounce) || config.dev.debounce < 0) {
    errors.push('`dev.debounce` must be a non-negative finite number.')
  }
  if (!Number.isFinite(config.dev.gracefulTimeout) || config.dev.gracefulTimeout < 0) {
    errors.push('`dev.gracefulTimeout` must be a non-negative finite number.')
  }
  return errors
}

async function validateBuild(config: ResolvedViteLinkConfig): Promise<string[]> {
  const errors: string[] = []
  const validOutDir = typeof config.build.outDir === 'string' && !!config.build.outDir.trim()
  const outDir = resolve(config.root, validOutDir ? config.build.outDir : '')
  if (!validOutDir) {
    errors.push('`build.outDir` must be a non-empty string.')
  } else if (!(await isPathContained(config.root, outDir))) {
    errors.push('`build.outDir` must resolve inside the project root.')
  } else if (!(await isPathStrictlyInside(config.root, outDir))) {
    errors.push(
      '`build.outDir` must be a subdirectory inside the project root, not the root itself.',
    )
  } else if (
    config.sourceRoot !== config.root &&
    (await isOutDirContainingSource(outDir, config.sourceRoot))
  ) {
    errors.push('`build.outDir` must not be the same as or contain `sourceRoot`.')
  }

  for (const [name, value] of [
    ['build.entryFileName', config.build.entryFileName],
    ['build.chunkFileNames', config.build.chunkFileNames],
  ] as const) {
    if (typeof value !== 'string' || !value.trim() || isAbsoluteOrParentPath(value)) {
      errors.push(`\`${name}\` must be a relative path inside the build output directory.`)
    } else if (
      validOutDir &&
      !(await isBuildOutputPathContained(config.root, outDir, resolve(outDir, value)))
    ) {
      errors.push(`\`${name}\` must resolve inside the build output directory.`)
    }
  }
  return errors
}

async function isOutDirContainingSource(outDir: string, sourceRoot: string): Promise<boolean> {
  const rel = relative(outDir, sourceRoot)
  if (!isOutside(rel)) return true
  try {
    const [realOutDir, realSource] = await Promise.all([realpath(outDir), realpath(sourceRoot)])
    return !isOutside(relative(realOutDir, realSource))
  } catch {
    return false
  }
}

async function isBuildOutputPathContained(
  root: string,
  outDir: string,
  target: string,
): Promise<boolean> {
  if (isOutside(relative(outDir, target)) || !(await isPathContained(root, target))) return false

  let realOutDir: string
  try {
    realOutDir = await realpath(outDir)
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return true
    throw error
  }
  return !isOutside(relative(realOutDir, await findNearestExistingRealPath(target)))
}

function validateAdapters(config: ResolvedViteLinkConfig): string[] {
  const errors: string[] = []
  const names = new Set<string>()
  for (const adapter of config.adapters) {
    const name = typeof adapter.name === 'string' ? adapter.name.trim() : ''
    if (!name) {
      errors.push('Every adapter must have a non-empty name.')
      continue
    }
    if (names.has(name)) errors.push(`Adapter name \`${name}\` is configured more than once.`)
    names.add(name)
  }
  return errors
}

function validateMetadata(config: ResolvedViteLinkConfig): string[] {
  return config.metadata.commands.some((command) => typeof command !== 'string' || !command.trim())
    ? ['`metadata.commands` must not contain empty commands.']
    : []
}

function validateAssets(config: ResolvedViteLinkConfig): string[] {
  const errors: string[] = []
  for (const [index, asset] of config.assets.entries()) {
    const includes = Array.isArray(asset.include) ? asset.include : [asset.include]
    if (
      includes.length === 0 ||
      includes.some((pattern) => typeof pattern !== 'string' || !pattern.trim())
    ) {
      errors.push(`\`assets[${index}].include\` must contain at least one non-empty pattern.`)
    }
  }
  return errors
}
