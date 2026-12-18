import { resolve } from 'node:path'
import type { FSWatcher } from 'chokidar'
import { createLogger } from '../core/logger'
import type { ResolvedViteLinkConfig } from '../types'

export interface EnvWatcher {
  ready: Promise<void>
  close(): Promise<void>
}

function normalizeWatchKey(file: string): string {
  return process.platform === 'win32' ? resolve(file).toLowerCase() : resolve(file)
}

export function watchEnvFiles(
  config: ResolvedViteLinkConfig,
  onChange: (file: string) => void | Promise<void>,
  onError: (error: unknown) => void = console.error,
): EnvWatcher | undefined {
  if (!config.dev.watchEnv) return undefined

  const logger = createLogger('vite-link', config.logLevel)
  const envSet = new Set(
    [
      resolve(config.root, '.env'),
      resolve(config.root, '.env.local'),
      resolve(config.root, `.env.${config.mode}`),
      resolve(config.root, `.env.${config.mode}.local`),
    ].map(normalizeWatchKey),
  )
  const configFiles = new Set(
    [
      ...(config.configFile ? [config.configFile] : []),
      config.tsconfig,
      resolve(config.root, 'vite.config.ts'),
      resolve(config.root, 'vite.config.mts'),
      resolve(config.root, 'vite.config.js'),
      resolve(config.root, 'vite.config.mjs'),
    ].map(normalizeWatchKey),
  )
  let watcher: FSWatcher | undefined
  let closed = false

  const handle = (file: string) => {
    if (closed) return
    const key = normalizeWatchKey(file)
    if (envSet.has(key)) {
      void Promise.resolve(onChange(file)).catch(onError)
      return
    }
    if (configFiles.has(key)) {
      logger.warn(
        `Configuration file changed (${file}). Restart \`vite-link dev\` to apply changes.`,
      )
    }
  }

  const ready = (async () => {
    const { default: chokidar } = await import('chokidar')
    if (closed) return
    const instance = chokidar.watch(config.root, {
      ignoreInitial: true,
      depth: 0,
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
      await ready.catch(() => {})
      await watcher?.close()
    },
  }
}
