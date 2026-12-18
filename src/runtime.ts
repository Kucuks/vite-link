import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  isViteLinkProcessMessage,
  VITE_LINK_RUNTIME_READY,
  VITE_LINK_SHUTDOWN_REQUEST,
} from './process/protocol'

export interface ManagedApp {
  close?: () => Promise<unknown> | unknown
  closeAllConnections?: () => unknown
  closeIdleConnections?: () => unknown
}

export type CreateOrStartApp<T extends ManagedApp = ManagedApp> = () => Promise<T> | T

export interface ManagedBootstrapOptions {
  onError?: (error: unknown) => void
  /**
   * Bind process SIGTERM/SIGINT handlers.
   * Defaults to true unless the framework/application already registered a SIGTERM handler
   * during startup (for example Nest `app.enableShutdownHooks()`), avoiding double `close()`.
   */
  handleSignals?: boolean
  /**
   * When running under Vite Link managed dev mode, also invoke `closeAllConnections`
   * if exposed by the app before calling `close()` so active keep-alive/SSE/WS sockets
   * do not block restarts until `gracefulTimeout`. Defaults to true.
   */
  closeConnectionsOnDevRestart?: boolean
}

export function filename(importMetaUrl: string): string {
  return fileURLToPath(importMetaUrl)
}

export function dir(importMetaUrl: string): string {
  return dirname(filename(importMetaUrl))
}

export async function disposeApp(
  app: ManagedApp | null | undefined,
  options: { closeConnections?: boolean } = {},
): Promise<void> {
  if (!app) return
  if (options.closeConnections) {
    app.closeAllConnections?.()
  } else {
    app.closeIdleConnections?.()
  }
  if (app.close) await app.close()
}

export async function runManagedBootstrap<T extends ManagedApp>(
  factory: CreateOrStartApp<T>,
  options: ManagedBootstrapOptions = {},
): Promise<T> {
  const onError = options.onError ?? console.error
  const managed = process.env.VITE_LINK_MANAGED === '1'
  const closeConnections = managed && (options.closeConnectionsOnDevRestart ?? true)
  const startup = Promise.resolve().then(factory)
  let app: T | undefined
  let closing = false
  let signalsBound = false

  const cleanupListeners = () => {
    if (managed) process.off('message', onMessage)
    if (signalsBound) {
      process.off('SIGTERM', onSigterm)
      process.off('SIGINT', onSigint)
      signalsBound = false
    }
  }

  const shutdown = async (signal?: NodeJS.Signals) => {
    if (closing) return
    closing = true
    cleanupListeners()

    try {
      app ??= await startup
      await disposeApp(app, { closeConnections })
    } catch (error) {
      process.exitCode = 1
      onError(error)
    } finally {
      if (signal) {
        if (process.platform === 'win32') {
          process.exitCode ??= 0
        } else {
          process.kill(process.pid, signal)
        }
      } else if (managed && process.connected) {
        process.disconnect?.()
      }
    }
  }

  const onSigterm = () => void shutdown('SIGTERM')
  const onSigint = () => void shutdown('SIGINT')
  const onMessage = (message: unknown) => {
    if (isViteLinkProcessMessage(message) && message.type === VITE_LINK_SHUTDOWN_REQUEST) {
      void shutdown()
    }
  }

  if (managed) {
    process.on('message', onMessage)
  }

  try {
    app = await startup
  } catch (error) {
    cleanupListeners()
    process.exitCode = 1
    onError(error)
    if (managed && process.connected) {
      process.disconnect?.()
    }
    throw error
  }

  const shouldBindSignals =
    options.handleSignals ?? (managed || process.listenerCount('SIGTERM') === 0)
  if (!closing && shouldBindSignals) {
    process.once('SIGTERM', onSigterm)
    process.once('SIGINT', onSigint)
    signalsBound = true
  }

  if (!closing && managed) {
    process.send?.({ type: VITE_LINK_RUNTIME_READY })
  }

  return app
}
