import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { resolveViteLinkConfig } from '../src/config/defaults'
import {
  formatDiagnostics,
  reportDiagnostics,
  shouldFailDiagnostics,
} from '../src/diagnostics/reporter'
import {
  resolveIncrementalArgs,
  resolveTypeScriptCompiler,
  runCommand,
  runTypecheck,
  startTypecheckWatcher,
  stopTypecheckWatcher,
} from '../src/typecheck'
import { createFixture } from './helpers'

describe('typecheck and diagnostics reporter', () => {
  it('runs typecheck with incremental tsbuildinfo and rejects invalid TypeScript', async () => {
    const root = await createFixture()
    await mkdir(join(root, 'node_modules'), { recursive: true })
    await writeFile(
      join(root, 'tsconfig.build.json'),
      JSON.stringify({
        compilerOptions: {
          target: 'ES2022',
          module: 'ESNext',
          isolatedModules: true,
          strict: true,
        },
        include: ['src/**/*.ts'],
      }),
    )
    await writeFile(join(root, 'src/main.ts'), 'export const valid: number = 1\n')
    const config = await resolveViteLinkConfig({ root })

    const args = await resolveIncrementalArgs(config)
    expect(args).toContain('--incremental')
    expect(args.some((arg) => arg.endsWith('typecheck.tsbuildinfo'))).toBe(true)

    await expect(runTypecheck(config)).resolves.toBeUndefined()

    await writeFile(join(root, 'src/main.ts'), 'export const broken: number = "wrong"\n')
    await expect(runTypecheck(config)).rejects.toThrow(/exited with code/)
  }, 15_000)

  it('respects custom typecheck.tsconfig compilerOptions for incremental args', async () => {
    const root = await createFixture()
    await mkdir(join(root, 'node_modules'), { recursive: true })
    await writeFile(
      join(root, 'tsconfig.check.json'),
      JSON.stringify({ compilerOptions: { incremental: false } }),
    )
    const config = await resolveViteLinkConfig({
      root,
      typecheck: { build: 'before', tsconfig: 'tsconfig.check.json' },
    })

    expect(await resolveIncrementalArgs(config)).toEqual([])
    expect(resolveTypeScriptCompiler(root).command).toBeTruthy()
  })

  it('starts and cleanly stops the async typecheck watcher', async () => {
    const root = await createFixture()
    await writeFile(join(root, 'src/main.ts'), 'export const ok = true\n')
    const disabled = await resolveViteLinkConfig({ root, typecheck: { dev: false } })
    expect(startTypecheckWatcher(disabled)).toBeUndefined()

    const enabled = await resolveViteLinkConfig({ root, typecheck: { dev: 'async' } })
    const watcher = startTypecheckWatcher(enabled)
    expect(watcher?.pid).toBeTypeOf('number')
    await stopTypecheckWatcher(watcher)
    expect(watcher?.exitCode !== null || watcher?.signalCode !== null).toBe(true)
  }, 15_000)

  it('supports AbortSignal cancellation in runCommand', async () => {
    const root = await createFixture()
    const controller = new AbortController()
    const promise = runCommand(process.execPath, ['-e', 'setTimeout(() => {}, 10000)'], root, {
      shell: false,
      signal: controller.signal,
    })
    setTimeout(() => controller.abort(), 50)
    await expect(promise).rejects.toThrow(/aborted/i)
  })

  it('formats text, json, and SARIF diagnostics and enforces strict/failOn thresholds', () => {
    const sample = [
      {
        code: 'WARN_CODE',
        severity: 'warn' as const,
        file: 'src/app.ts',
        line: 12,
        column: 4,
        message: 'Sample warning',
        hint: 'Fix it',
      },
      {
        code: 'ERR_CODE',
        severity: 'error' as const,
        file: 'src/err.ts',
        message: 'Sample error',
      },
    ]

    const text = formatDiagnostics(sample, 'text')
    expect(text).toContain('src/app.ts:12:4')
    expect(text).toContain('hint: Fix it')
    expect(formatDiagnostics([], 'text')).toContain('diagnostics clean')

    const json = JSON.parse(formatDiagnostics(sample, 'json')) as {
      counts: { warn: number; error: number }
    }
    expect(json.counts.warn).toBe(1)
    expect(json.counts.error).toBe(1)

    const sarif = JSON.parse(formatDiagnostics(sample, 'sarif')) as {
      runs: Array<{ results: Array<{ ruleId: string; level: string }> }>
    }
    expect(sarif.runs[0]?.results[0]?.level).toBe('warning')
    expect(sarif.runs[0]?.results[1]?.level).toBe('error')

    expect(shouldFailDiagnostics(sample, { strict: false, failOn: 'warn' })).toBe(false)
    expect(shouldFailDiagnostics(sample, { strict: true, failOn: 'error' })).toBe(true)
    expect(shouldFailDiagnostics(sample, { strict: true, failOn: 'fatal' })).toBe(false)

    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    reportDiagnostics(sample)
    expect(errSpy).toHaveBeenCalledTimes(1)
    reportDiagnostics(sample, { silent: true })
    expect(errSpy).toHaveBeenCalledTimes(1)
    reportDiagnostics([], { format: 'text' })
    expect(logSpy).toHaveBeenCalledTimes(1)
    errSpy.mockRestore()
    logSpy.mockRestore()
  })
})
