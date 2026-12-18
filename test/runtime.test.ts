import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { dir, disposeApp, filename, runManagedBootstrap } from '../src/runtime'
import { VITE_LINK_RUNTIME_READY, VITE_LINK_SHUTDOWN_REQUEST } from '../src/process/protocol'

const noopSignalListener = () => {}

describe('runtime helpers', () => {
  const originalManaged = process.env.VITE_LINK_MANAGED
  const originalExitCode = process.exitCode

  afterEach(() => {
    if (originalManaged === undefined) delete process.env.VITE_LINK_MANAGED
    else process.env.VITE_LINK_MANAGED = originalManaged
    process.exitCode = originalExitCode
    vi.restoreAllMocks()
  })

  it('resolves ESM filename and directory paths', () => {
    const url = pathToFileURL(process.cwd()).href
    expect(filename(url)).toBe(process.cwd())
    expect(dir(`${url}/index.mjs`)).toBe(process.cwd())
  })

  it('disposes managed apps safely and invokes connection close hooks when requested', async () => {
    const calls: string[] = []
    const unsetApp: Parameters<typeof disposeApp>[0] = null
    await disposeApp(unsetApp)
    await disposeApp({})
    await disposeApp(
      {
        closeAllConnections: () => calls.push('all'),
        closeIdleConnections: () => calls.push('idle'),
        close: async () => {
          calls.push('close')
        },
      },
      { closeConnections: true },
    )
    expect(calls).toEqual(['all', 'close'])

    calls.length = 0
    await disposeApp(
      {
        closeIdleConnections: () => calls.push('idle'),
        close: () => {
          calls.push('close')
        },
      },
      { closeConnections: false },
    )
    expect(calls).toEqual(['idle', 'close'])
  })

  it('isolates IPC communication when VITE_LINK_MANAGED is not set', async () => {
    delete process.env.VITE_LINK_MANAGED
    const sendSpy = vi.fn()
    Object.defineProperty(process, 'send', { value: sendSpy, configurable: true, writable: true })

    const app = await runManagedBootstrap(() => ({ close: vi.fn() }), { handleSignals: false })
    expect(app).toBeDefined()
    expect(sendSpy).not.toHaveBeenCalled()
  })

  it('avoids binding duplicate SIGTERM listeners when framework shutdown hooks already exist', async () => {
    delete process.env.VITE_LINK_MANAGED
    process.on('SIGTERM', noopSignalListener)
    const beforeCount = process.listenerCount('SIGTERM')
    try {
      await runManagedBootstrap(() => ({ close: vi.fn() }))
      expect(process.listenerCount('SIGTERM')).toBe(beforeCount)
    } finally {
      process.off('SIGTERM', noopSignalListener)
    }
  })

  it('advertises readiness and shuts down idempotently over IPC in managed mode', async () => {
    process.env.VITE_LINK_MANAGED = '1'
    const sendSpy = vi.fn()
    const disconnectSpy = vi.fn()
    const closeSpy = vi.fn(async () => {})
    const closeAllSpy = vi.fn()
    Object.defineProperty(process, 'send', { value: sendSpy, configurable: true, writable: true })
    vi.spyOn(process, 'disconnect').mockImplementation(disconnectSpy)

    const beforeMessages = process.listenerCount('message')
    await runManagedBootstrap(() => ({ close: closeSpy, closeAllConnections: closeAllSpy }), {
      handleSignals: false,
    })
    expect(sendSpy).toHaveBeenCalledWith({ type: VITE_LINK_RUNTIME_READY })

    process.emit('message' as never, { type: VITE_LINK_SHUTDOWN_REQUEST } as never)
    process.emit('message' as never, { type: VITE_LINK_SHUTDOWN_REQUEST } as never)
    await vi.waitFor(() => expect(disconnectSpy).toHaveBeenCalledTimes(1))
    expect(closeSpy).toHaveBeenCalledTimes(1)
    expect(closeAllSpy).toHaveBeenCalledTimes(1)
    expect(process.listenerCount('message')).toBe(beforeMessages)
  })

  it('reports startup failures via onError, sets exitCode, and removes listeners', async () => {
    process.env.VITE_LINK_MANAGED = '1'
    const onError = vi.fn()
    vi.spyOn(process, 'disconnect').mockImplementation(() => {})
    const beforeMessages = process.listenerCount('message')

    await expect(
      runManagedBootstrap(
        async () => {
          throw new Error('startup boom')
        },
        { onError, handleSignals: false },
      ),
    ).rejects.toThrow('startup boom')

    expect(onError).toHaveBeenCalledTimes(1)
    expect(process.exitCode).toBe(1)
    expect(process.listenerCount('message')).toBe(beforeMessages)
  })
})
