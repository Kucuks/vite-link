import { dirname, isAbsolute, relative, resolve } from 'node:path'
import type { FSWatcher } from 'chokidar'
import type { ResolvedViteLinkConfig } from '../types'
import { TaskQueue } from '../core/concurrency'
import { toPosixPath } from '../core/fs'
import { isOutside } from '../core/path-safety'
import { collectEmittedOutputPaths, copyChangedAsset } from './copy'

export interface AssetWatcher {
  ready: Promise<void>
  close(): Promise<void>
}

export function watchAssets(
  config: ResolvedViteLinkConfig,
  onRestartRequired: (file: string) => void | Promise<void>,
  onError: (error: unknown) => void = console.error,
  protectedOutputs: ReadonlySet<string> = collectEmittedOutputPaths(config),
): AssetWatcher | undefined {
  if (config.assets.length === 0) return undefined

  // Validate watch roots synchronously before launching Chokidar asynchronously.
  const watchRoots = getAssetWatchRoots(config)
  const pending = new Map<string, Promise<void>>()
  const queue = new TaskQueue(ASSET_WATCH_CONCURRENCY)
  let watcher: FSWatcher | undefined
  let closed = false

  const handle = (file: string) => {
    if (closed) return
    const absolute = isAbsolute(file) ? file : resolve(config.root, file)
    const previous = pending.get(absolute) ?? Promise.resolve()
    let task: Promise<void>
    task = previous
      .catch(() => {})
      .then(() =>
        queue.add(async () => {
          if (closed) return
          const result = await copyChangedAsset(config, absolute, protectedOutputs)
          if (result.restart && !closed) await onRestartRequired(absolute)
        }),
      )
      .catch(onError)
      .finally(() => {
        if (pending.get(absolute) === task) pending.delete(absolute)
      })
    pending.set(absolute, task)
  }

  const ready = (async () => {
    const { default: chokidar } = await import('chokidar')
    if (closed) return
    const instance = chokidar.watch(watchRoots, {
      ignoreInitial: true,
      ignored: (path) => isIgnoredWatchPath(config, path),
      followSymlinks: false,
    })
    watcher = instance
    instance.on('add', handle)
    instance.on('change', handle)
    instance.on('unlink', handle)
    instance.on('error', onError)
    await new Promise<void>((resolveReady) => {
      if (closed) {
        resolveReady()
        return
      }
      instance.once('ready', resolveReady)
    })
    if (closed) {
      await instance.close()
    }
  })()
  void ready.catch(() => {})

  return {
    ready,
    async close() {
      closed = true
      await ready.catch(() => {})
      await watcher?.close()
      await Promise.allSettled(pending.values())
      await queue.onIdle()
    },
  }
}

export function getAssetWatchRoots(config: ResolvedViteLinkConfig): string[] {
  const roots = new Set<string>()
  for (const asset of config.assets) {
    const includes = Array.isArray(asset.include) ? asset.include : [asset.include]
    for (const include of includes) {
      const absolute = isAbsolute(include) ? include : resolve(config.root, include)
      const watchRoot = getStaticWatchParent(absolute)
      if (isOutside(relative(config.root, watchRoot))) {
        throw new Error(`Asset watch root is outside the project root: ${watchRoot}`)
      }
      roots.add(watchRoot)
    }
  }
  return [...roots]
}

const ASSET_WATCH_CONCURRENCY = 16

function getStaticWatchParent(pattern: string): string {
  const normalized = toPosixPath(pattern)
  const wildcardIndex = normalized.search(/[*?{[]/)
  if (wildcardIndex === -1) return dirname(pattern)

  const prefix = normalized.slice(0, wildcardIndex)
  const separatorIndex = prefix.lastIndexOf('/')
  if (separatorIndex === -1) return process.cwd()
  const parent = prefix.slice(0, separatorIndex)
  return parent || '/'
}

function isIgnoredWatchPath(config: ResolvedViteLinkConfig, path: string): boolean {
  const normalized = toPosixPath(path)
  if (normalized.split('/').includes('node_modules')) return true

  const outDir = resolve(config.root, config.build.outDir)
  const outputRelative = relative(outDir, path)
  return outputRelative === '' || !isOutside(outputRelative)
}
