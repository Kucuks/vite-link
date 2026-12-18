import { resolve } from 'node:path'
import { build as viteBuild } from 'vite'
import { collectEmittedOutputPaths, copyAssets, watchAssets } from '../../assets'
import { clearConsole } from '../../core/console'
import { toPosixPath } from '../../core/fs'
import { reportDiagnostics, runDiagnostics, shouldFailDiagnostics } from '../../diagnostics'
import { startMetadataWatcher } from '../../metadata'
import {
  ChildRunner,
  RestartController,
  bindProcessShutdown,
  resolveDevEmittedEntry,
  watchEnvFiles,
} from '../../process'
import { runTypecheck, startTypecheckWatcher, stopTypecheckWatcher } from '../../typecheck'
import { createCliContext, type CliGlobalOptions } from '../context'

export async function devCommand(options: CliGlobalOptions = {}): Promise<void> {
  const session = await startDevSession(options)
  bindProcessShutdown(session.close)
}

export interface DevSession {
  /** Resolves after the first successful build has spawned the application process. */
  ready: Promise<void>
  /** Resolves when the first application reports successful startup via runManagedBootstrap. */
  applicationReady: Promise<void>
  close(): Promise<void>
}

export async function startDevSession(options: CliGlobalOptions = {}): Promise<DevSession> {
  const { config, viteConfig } = await createCliContext(options, 'serve')
  const silent = config.logLevel === 'silent'

  clearConsole(config.clearScreen && !silent)

  if (config.dev.strategy !== 'restart') {
    throw new Error(`Unsupported dev strategy: ${config.dev.strategy}`)
  }

  const strictDiagnostics = options.strict ?? config.diagnostics.strict
  const diagnosticsPromise = runDiagnostics(config, viteConfig)
  if (config.typecheck.dev === 'before') {
    const [diagnostics] = await Promise.all([diagnosticsPromise, runTypecheck(config)])
    reportDiagnostics(diagnostics, { silent })
    if (
      shouldFailDiagnostics(diagnostics, {
        strict: strictDiagnostics,
        failOn: config.diagnostics.failOn,
      })
    ) {
      throw new Error('Diagnostics failed')
    }
  }

  const protectedOutputs = new Set([resolveDevEmittedEntry(config)])
  const runner = new ChildRunner(config)
  const observeApplicationReady = () => {
    void runner.applicationReady.then(
      () => settleApplicationReady(),
      (error: unknown) => {
        if (
          !closed &&
          error instanceof Error &&
          error.message === 'Application stopped before reporting readiness'
        ) {
          return
        }
        settleApplicationReady(error instanceof Error ? error : new Error(String(error)))
      },
    )
  }
  const restarter = new RestartController(config.dev.debounce, async () => {
    await runner.restart()
    if (!closed) observeApplicationReady()
  })
  const previousNodeEnv = process.env.NODE_ENV
  let nodeEnvChanged = false
  let typecheck: ReturnType<typeof startTypecheckWatcher>
  let metadataWatcher: ReturnType<typeof startMetadataWatcher>
  let assetWatcher: ReturnType<typeof watchAssets>
  let envWatcher: ReturnType<typeof watchEnvFiles>
  let watcher: ViteWatcher | undefined
  let closed = false
  let closing: Promise<void> | undefined

  const { promise: ready, settle: settleReady } = createDeferred()
  const { promise: applicationReady, settle: settleApplicationReady } = createDeferred()

  const close = (): Promise<void> => {
    if (closing) return closing
    closed = true
    const closeError = new Error('The Vite Link development session closed before startup')
    settleReady(closeError)
    settleApplicationReady(closeError)
    const restarterClose = restarter.close()
    const runnerClose = runner.close()

    closing = (async () => {
      const results = await Promise.allSettled([
        stopTypecheckWatcher(typecheck),
        metadataWatcher?.close(),
        assetWatcher?.close(),
        envWatcher?.close(),
        watcher?.close(),
        restarterClose,
        runnerClose,
      ])
      const cleanupErrors = results
        .filter((result): result is PromiseRejectedResult => result.status === 'rejected')
        .map((result) => result.reason)

      if (nodeEnvChanged) {
        if (previousNodeEnv === undefined) delete process.env.NODE_ENV
        else process.env.NODE_ENV = previousNodeEnv
        nodeEnvChanged = false
      }

      if (cleanupErrors.length > 0) {
        throw new AggregateError(cleanupErrors, 'Failed to close the Vite Link development session')
      }
    })()
    return closing
  }

  let firstBuild = true
  let startupAllowed = config.typecheck.dev === 'before'
  let pendingFirstBundle = false

  const startFirstApplication = () => {
    if (closed) return
    const startApp = () => {
      if (closed) return
      try {
        runner.start()
        settleReady()
        observeApplicationReady()
      } catch (error) {
        const startupError = error instanceof Error ? error : new Error(String(error))
        settleReady(startupError)
        settleApplicationReady(startupError)
        console.error(startupError)
      }
    }

    if (config.assets.length > 0) {
      void copyAssets(config, protectedOutputs).then(startApp, (error: unknown) => {
        const assetError = error instanceof Error ? error : new Error(String(error))
        settleReady(assetError)
        settleApplicationReady(assetError)
        console.error(assetError)
      })
    } else {
      startApp()
    }
  }

  const handleWatcherEvent = (event: { code: string; error?: unknown }) => {
    if (closed) return
    if (event.code === 'ERROR') {
      console.error(event.error)
      return
    }
    if (event.code !== 'BUNDLE_END') return

    clearConsole(config.clearScreen && !silent)
    if (firstBuild) {
      firstBuild = false
      if (startupAllowed) startFirstApplication()
      else pendingFirstBundle = true
    } else {
      void restarter.flush().catch(console.error)
    }
  }

  try {
    typecheck = startTypecheckWatcher(config)
    metadataWatcher = startMetadataWatcher(config)
    assetWatcher = watchAssets(
      config,
      async () => restarter.schedule(),
      undefined,
      protectedOutputs,
    )
    envWatcher = watchEnvFiles(config, async () => restarter.schedule())
    process.env.NODE_ENV = resolveDevNodeEnv(config.dev.env.NODE_ENV, previousNodeEnv)
    nodeEnvChanged = true

    const outDirGlob = `${toPosixPath(resolve(config.root, config.build.outDir))}/**`
    const existingWatch =
      viteConfig.build?.watch && typeof viteConfig.build.watch === 'object'
        ? viteConfig.build.watch
        : undefined
    const existingRolldown =
      (viteConfig.build as { rolldownOptions?: Record<string, unknown> } | undefined)
        ?.rolldownOptions ?? {}
    const existingExperimental =
      (existingRolldown.experimental as Record<string, unknown> | undefined) ?? {}

    const buildResult = await viteBuild({
      ...viteConfig,
      ...(silent ? { logLevel: 'silent' as const } : {}),
      plugins: [
        ...(viteConfig.plugins ?? []),
        {
          name: 'vite-link-protect-dev-outputs',
          generateBundle(_options, bundle) {
            const emitted = collectEmittedOutputPaths(config, { output: Object.values(bundle) })
            for (const output of emitted) protectedOutputs.add(output)
          },
        },
      ],
      build: {
        ...viteConfig.build,
        rolldownOptions: {
          ...existingRolldown,
          experimental: {
            nativeMagicString: true,
            incrementalBuild: true,
            ...existingExperimental,
          },
        },
        watch: {
          buildDelay: 0,
          exclude: ['**/node_modules/**', '**/.git/**', outDirGlob],
          ...existingWatch,
        },
      },
    })

    if (!isRolldownWatcher(buildResult)) {
      throw new Error('Vite did not return a Rolldown watcher in dev mode')
    }
    watcher = buildResult
    // Attach event listener immediately before awaiting diagnostics so fast builds never drop BUNDLE_END.
    watcher.on('event', handleWatcherEvent)

    if (config.typecheck.dev !== 'before') {
      const diagnostics = await diagnosticsPromise
      reportDiagnostics(diagnostics, { silent })
      if (
        shouldFailDiagnostics(diagnostics, {
          strict: strictDiagnostics,
          failOn: config.diagnostics.failOn,
        })
      ) {
        throw new Error('Diagnostics failed')
      }
      startupAllowed = true
      if (pendingFirstBundle) {
        pendingFirstBundle = false
        startFirstApplication()
      }
    }
  } catch (error) {
    try {
      await close()
    } catch (cleanupError) {
      throw new AggregateError(
        [error, cleanupError],
        'Failed to start and clean up the Vite Link development session',
        { cause: cleanupError },
      )
    }
    throw error
  }

  return { ready, applicationReady, close }
}

function createDeferred(): { promise: Promise<void>; settle: (error?: Error) => void } {
  let resolvePromise!: () => void
  let rejectPromise!: (error: Error) => void
  const promise = new Promise<void>((res, rej) => {
    resolvePromise = res
    rejectPromise = rej
  })
  void promise.catch(() => {})
  let settled = false
  return {
    promise,
    settle(error?: Error) {
      if (settled) return
      settled = true
      if (error) rejectPromise(error)
      else resolvePromise()
    },
  }
}

interface ViteWatcher {
  on: (event: 'event', cb: (event: { code: string; error?: unknown }) => void) => void
  close: () => Promise<void>
}
function isRolldownWatcher(value: unknown): value is ViteWatcher {
  return value !== null && typeof value === 'object' && 'on' in value && 'close' in value
}
function resolveDevNodeEnv(configured: string | undefined, inherited: string | undefined): string {
  return configured ?? (inherited && inherited !== 'production' ? inherited : 'development')
}
