import { spawnSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildCommand } from '../src/cli/commands/build'
import { diagnosticsCommand } from '../src/cli/commands/diagnostics'
import { doctorCommand } from '../src/cli/commands/doctor'
import { initCommand } from '../src/cli/commands/init'
import { metadataCommand } from '../src/cli/commands/metadata'
import { createCliContext } from '../src/cli/context'
import { bindProcessShutdown } from '../src/process/signals'
import { createFixture } from './helpers'

describe('CLI commands and subprocess contract', () => {
  const originalExitCode = process.exitCode

  afterEach(() => {
    process.exitCode = originalExitCode
    vi.restoreAllMocks()
  })

  it('runs buildCommand (including parallel typecheck + diagnostics + assets + metadata)', async () => {
    const root = await createFixture()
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
    const pluginUrl = pathToFileURL(resolve('src/plugin.ts')).href
    await mkdir(join(root, 'src/templates'), { recursive: true })
    await writeFile(join(root, 'src/templates/hello.txt'), 'hello-asset')
    const metadataMarker = join(root, 'meta-done.txt')
    await writeFile(
      join(root, 'run-meta.cjs'),
      `require('node:fs').writeFileSync(${JSON.stringify(metadataMarker)}, 'ok')\n`,
    )
    await writeFile(
      join(root, 'vite.config.mts'),
      [
        `import viteLink from ${JSON.stringify(pluginUrl)}`,
        'export default {',
        '  plugins: [viteLink({',
        '    clearScreen: false,',
        '    logLevel: "silent",',
        '    build: { format: "cjs", outDir: "dist" },',
        '    assets: [{ include: ["src/templates/**/*.txt"], base: "src" }],',
        '    typecheck: { build: "parallel" },',
        `    metadata: { enabled: true, commands: [${JSON.stringify(`"${process.execPath}" run-meta.cjs`)}] },`,
        '  })],',
        '}',
      ].join('\n'),
    )
    await writeFile(join(root, 'src/main.ts'), 'export const answer: number = 42\n')

    await buildCommand({ root, config: join(root, 'vite.config.mts'), silent: true })

    expect(await readFile(join(root, 'dist/main.cjs'), 'utf8')).toContain('42')
    expect(await readFile(join(root, 'dist/templates/hello.txt'), 'utf8')).toBe('hello-asset')
    expect(await readFile(metadataMarker, 'utf8')).toBe('ok')
  }, 15_000)

  it('runs diagnosticsCommand with JSON and SARIF output and sets exitCode on failures', async () => {
    const root = await createFixture()
    await writeFile(join(root, 'src/dynamic.ts'), 'export const load = (p: string) => import(p)\n')
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})

    await diagnosticsCommand({ root, format: 'json', strict: true, failOn: 'warn' })
    expect(process.exitCode).toBe(1)
    const jsonPayload = JSON.parse(String(logSpy.mock.calls[0]?.[0])) as {
      clean: boolean
      diagnostics: Array<{ code: string }>
    }
    expect(jsonPayload.clean).toBe(false)
    expect(jsonPayload.diagnostics.some((item) => item.code === 'DYNAMIC_IMPORT_NON_LITERAL')).toBe(
      true,
    )

    process.exitCode = 0
    logSpy.mockClear()
    await diagnosticsCommand({ root, format: 'sarif' })
    const sarif = JSON.parse(String(logSpy.mock.calls[0]?.[0])) as { version: string }
    expect(sarif.version).toBe('2.1.0')
  })

  it('runs metadataCommand, initCommand, and doctorCommand', async () => {
    const root = await createFixture()
    const pluginUrl = pathToFileURL(resolve('src/plugin.ts')).href
    const marker = join(root, 'meta-only.txt')

    const initFirst = await initCommand({ root, silent: true })
    expect(initFirst.created).toBe(true)
    expect(initFirst.framework).toBe('nest')
    expect(await readFile(initFirst.configPath, 'utf8')).toContain("from 'vite-link/nest'")

    const initSecond = await initCommand({ root, silent: true })
    expect(initSecond.created).toBe(false)

    const nodeRoot = await createFixture()
    await writeFile(join(nodeRoot, 'package.json'), JSON.stringify({ type: 'module' }))
    const initNode = await initCommand({ root: nodeRoot, silent: true })
    expect(initNode.created).toBe(true)
    expect(initNode.framework).toBe('node')
    expect(await readFile(initNode.configPath, 'utf8')).toContain("from 'vite-link'")

    await writeFile(
      join(root, 'run-meta-only.cjs'),
      `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'ran')\n`,
    )
    await writeFile(
      join(root, 'vite.config.mts'),
      [
        `import viteLink from ${JSON.stringify(pluginUrl)}`,
        'export default {',
        '  plugins: [viteLink({',
        `    metadata: { enabled: true, commands: [${JSON.stringify(`"${process.execPath}" run-meta-only.cjs`)}] },`,
        '  })],',
        '}',
      ].join('\n'),
    )
    await metadataCommand({ root, config: join(root, 'vite.config.mts') })
    expect(await readFile(marker, 'utf8')).toBe('ran')

    const doctor = await doctorCommand({
      root,
      config: join(root, 'vite.config.mts'),
      silent: true,
    })
    expect(doctor.healthy).toBe(true)
    expect(doctor.tsconfigExists).toBe(true)
    expect(doctor.entryExists).toBe(true)
  })

  it('applies CLI flag overrides (--port, --inspect, --no-typecheck, --format, --out-dir)', async () => {
    const root = await createFixture()
    const serveCtx = await createCliContext(
      { root, port: '4500', inspect: '127.0.0.1:9230', typecheck: false, clear: false },
      'serve',
    )
    expect(serveCtx.config.dev.port).toBe(4_500)
    expect(serveCtx.config.dev.nodeArgs).toContain('--inspect=127.0.0.1:9230')
    expect(serveCtx.config.typecheck.dev).toBe(false)
    expect(serveCtx.config.clearScreen).toBe(false)

    const buildCtx = await createCliContext(
      { root, format: 'esm', outDir: 'build-out', parallel: true },
      'build',
    )
    expect(buildCtx.config.build.format).toBe('esm')
    expect(buildCtx.config.build.outDir).toBe('build-out')
    expect(buildCtx.config.typecheck.build).toBe('parallel')

    await expect(createCliContext({ root, port: 'not-a-port' }, 'serve')).rejects.toThrow(TypeError)
  })

  it('binds process shutdown once and cleans up before re-signaling', async () => {
    const stop = vi.fn(async () => {})
    const handlers = new Map<string, () => void>()
    const onceSpy = vi.spyOn(process, 'once').mockImplementation(((
      event: string,
      listener: () => void,
    ) => {
      handlers.set(event, listener)
      return process
    }) as typeof process.once)
    const killSpy = vi.spyOn(process, 'kill').mockImplementation(() => true)

    bindProcessShutdown(stop)
    expect(onceSpy).toHaveBeenCalledTimes(2)
    handlers.get('SIGTERM')?.()
    handlers.get('SIGINT')?.()
    await vi.waitFor(() => expect(killSpy).toHaveBeenCalledWith(process.pid, 'SIGTERM'))
    expect(stop).toHaveBeenCalledTimes(1)
  })

  it('prints help on bare invocation and rejects unknown commands with exit code 1', () => {
    const bin = resolve('src/cli/bin.ts')
    const tsxCli = resolve('node_modules/tsx/dist/cli.mjs')
    const bare = spawnSync(process.execPath, [tsxCli, bin], { encoding: 'utf8' })
    expect(bare.status).toBe(0)
    expect(bare.stdout).toContain('Usage:')
    expect(bare.stdout).toContain('doctor')

    const unknown = spawnSync(process.execPath, [tsxCli, bin, 'nonexistent-cmd'], {
      encoding: 'utf8',
    })
    expect(unknown.status).toBe(1)
    expect(unknown.stderr).toContain('Unknown command')
  }, 15_000)
})
