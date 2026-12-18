import { relative, resolve } from 'node:path'
import type { FSWatcher } from 'chokidar'
import type { ResolvedViteLinkConfig } from '../types'
import { toPosixPath } from '../core/fs'
import { isOutside } from '../core/path-safety'
import { runCommand } from '../typecheck/run'

export async function runMetadataGenerators(
  config: ResolvedViteLinkConfig,
  options: { signal?: AbortSignal } = {},
): Promise<void> {
  if (!config.metadata.enabled) return

  const commands = collectMetadataCommands(config)
  for (const command of commands) {
    if (options.signal?.aborted) break
    await runShellCommand(command, config.root, options.signal)
  }
}

export interface MetadataWatcher {
  ready: Promise<void>
  close(): Promise<void>
}

export function startMetadataWatcher(
  config: ResolvedViteLinkConfig,
  onError: (error: unknown) => void = console.error,
): MetadataWatcher | undefined {
  if (!config.metadata.enabled || !config.metadata.watch) return undefined

  let timer: NodeJS.Timeout | undefined
  let running = false
  let queued = false
  let closed = false
  let currentRun: Promise<void> | undefined
  let activeAbort: AbortController | undefined
  let watcher: FSWatcher | undefined

  const watchRoots =
    config.metadata.watchPaths.length > 0
      ? config.metadata.watchPaths.map((item) => resolve(config.root, item))
      : [config.sourceRoot]
  const extensions = config.metadata.watchExtensions

  const run = () => {
    if (closed) return
    if (running) {
      queued = true
      return
    }

    running = true
    const controller = new AbortController()
    activeAbort = controller
    currentRun = runMetadataGenerators(config, { signal: controller.signal })
      .catch((error) => {
        if (!closed) onError(error)
      })
      .finally(() => {
        running = false
        if (activeAbort === controller) activeAbort = undefined
        currentRun = undefined
        if (queued && !closed) {
          queued = false
          schedule()
        }
      })
  }

  const schedule = () => {
    if (closed) return
    if (timer) clearTimeout(timer)
    timer = setTimeout(run, config.dev.debounce)
  }

  const handle = (path: string) => {
    if (closed) return
    if (extensions.some((ext) => path.endsWith(ext))) schedule()
  }

  const ready = (async () => {
    const { default: chokidar } = await import('chokidar')
    if (closed) return
    const instance = chokidar.watch(watchRoots, {
      ignoreInitial: true,
      ignored: (path) => isIgnoredMetadataPath(config, path),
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
    if (closed) await instance.close()
  })()
  void ready.catch(() => {})

  return {
    ready,
    async close() {
      closed = true
      queued = false
      if (timer) clearTimeout(timer)
      timer = undefined
      activeAbort?.abort()
      await ready.catch(() => {})
      await watcher?.close()
      await currentRun
    },
  }
}

function isIgnoredMetadataPath(config: ResolvedViteLinkConfig, path: string): boolean {
  const normalized = toPosixPath(path)
  if (normalized.split('/').includes('node_modules')) return true
  if (normalized.endsWith('.spec.ts') || normalized.endsWith('.test.ts')) return true

  const outDir = resolve(config.root, config.build.outDir)
  const outputRelative = relative(outDir, path)
  return outputRelative === '' || !isOutside(outputRelative)
}

export function collectMetadataCommands(config: ResolvedViteLinkConfig): string[] {
  return [...config.metadata.commands]
}

async function runShellCommand(command: string, cwd: string, signal?: AbortSignal): Promise<void> {
  if (process.platform === 'win32') {
    await runCommand(command, [], cwd, {
      shell: true,
      ...(signal ? { signal } : {}),
    })
    return
  }
  await runCommand('sh', ['-c', command], cwd, {
    shell: false,
    ...(signal ? { signal } : {}),
  })
}
