import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { ChildProcess } from 'node:child_process'
import type { Plugin } from 'vite'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createTransformCacheKey,
  readDiskTransformCache,
  resolveDiskTransformCacheDir,
  writeDiskTransformCache,
} from '../src/adapters/nest/transform-cache'
import { resolveViteLinkConfig } from '../src/config/defaults'
import { compileTsconfigAliases, createTsconfigPathResolverPlugin } from '../src/core/alias'
import { walkSourceFiles } from '../src/core/source-walk'
import * as publicApi from '../src/index'
import { startMetadataWatcher } from '../src/metadata/run'
import { viteLink } from '../src/plugin'
import { watchEnvFiles } from '../src/process/env-watch'
import {
  getEnvFilesSignature,
  isDirectorySync,
  resolveDevEmittedEntry,
  terminateChild,
} from '../src/process/terminate'
import { createFixture } from './helpers'

const fixtures: string[] = []

async function createFilesFixture(files: Record<string, string>): Promise<string> {
  const root = await createFixture()
  fixtures.push(root)
  for (const [rel, content] of Object.entries(files)) {
    const full = join(root, rel)
    await mkdir(dirname(full), { recursive: true })
    await writeFile(full, content, 'utf8')
  }
  return root
}

afterEach(async () => {
  vi.restoreAllMocks()
  await Promise.all(
    fixtures
      .splice(0)
      .map((dir) => rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })),
  )
})

describe('plugin hooks, watchers, disk cache, and termination hardening', () => {
  it('exercises plugin buildStart diagnostic failure, configureServer warnings, and index exports', async () => {
    const root = await createFilesFixture({ 'src/main.ts': 'export const ok = true\n' })
    const plugins = viteLink({
      root,
      clearScreen: false,
      env: { inline: ['API_SECRET'], forbidInlineSecrets: true },
      diagnostics: { enabled: true, strict: true },
    })
    const core = (Array.isArray(plugins) ? plugins[0] : plugins) as Plugin
    expect(publicApi.isViteLinkPlugin(core)).toBe(true)

    const buildStart =
      typeof core.buildStart === 'function' ? core.buildStart : core.buildStart?.handler
    await expect(buildStart?.call({} as never, {} as never)).rejects.toThrow(
      'vite-link diagnostics failed',
    )

    const warnings: string[] = []
    const infos: string[] = []
    const listeners: Array<(file: string) => void> = []
    const configureServer =
      typeof core.configureServer === 'function'
        ? core.configureServer
        : core.configureServer?.handler
    configureServer?.call(
      {} as never,
      {
        config: {
          logger: {
            warn: (msg: string) => warnings.push(msg),
            info: (msg: string) => infos.push(msg),
          },
        },
        watcher: {
          on(_event: string, listener: (file: string) => void) {
            listeners.push(listener)
          },
        },
      } as never,
    )
    for (const listener of listeners) {
      listener('src/main.ts')
      listener('src/views/home.hbs')
    }

    expect(warnings.some((m) => m.includes('vite-link dev'))).toBe(true)
    expect(infos.some((m) => m.includes('home.hbs'))).toBe(true)
    expect(typeof publicApi.build).toBe('function')
    expect(typeof publicApi.startDevSession).toBe('function')
    expect(typeof publicApi.doctor).toBe('function')
  })

  it('watches metadata changes with custom watchPaths and ignores outDir/spec files', async () => {
    const root = await createFilesFixture({
      'src/main.ts': 'export const x = 1\n',
      'schemas/user.gql': 'type User { id: ID! }\n',
    })
    const marker = join(root, 'meta-ran.txt')
    const script = join(root, 'run-meta.cjs')
    await writeFile(script, `require('node:fs').appendFileSync(${JSON.stringify(marker)}, '1\\n')`)

    const config = await resolveViteLinkConfig({
      root,
      dev: { debounce: 25 },
      metadata: {
        enabled: true,
        watch: true,
        commands: [`"${process.execPath}" "${script}"`],
        watchPaths: ['schemas'],
        watchExtensions: ['.gql'],
      },
    })
    const watcher = startMetadataWatcher(config)
    expect(watcher).toBeDefined()
    await watcher!.ready

    await writeFile(join(root, 'schemas/user.gql'), 'type User { id: ID!, name: String }\n')
    await waitFor(async () => {
      try {
        return (await readFile(marker, 'utf8')).trim().length > 0
      } catch {
        return false
      }
    })
    await watcher!.close()
  })

  it('watches .env changes for restart and warns on vite.config changes', async () => {
    const root = await createFilesFixture({
      'src/main.ts': 'export const ok = true\n',
      '.env': 'PORT=3000\n',
      'vite.config.ts': 'export default {}\n',
    })
    const config = await resolveViteLinkConfig({ root, logLevel: 'warn' })
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const changed: string[] = []
    const watcher = watchEnvFiles(config, (file) => {
      changed.push(file)
    })
    expect(watcher).toBeDefined()
    await watcher!.ready

    await writeFile(join(root, '.env'), 'PORT=3001\n')
    await writeFile(join(root, 'vite.config.ts'), 'export default { base: "/" }\n')
    await waitFor(async () => changed.length > 0 && warnSpy.mock.calls.length > 0)
    await watcher!.close()

    expect(changed.some((file) => file.endsWith('.env'))).toBe(true)
    expect(warnSpy.mock.calls.some((args) => String(args[0]).includes('Configuration file'))).toBe(
      true,
    )
  })

  it('persists and reads Nest transform disk cache and handles corrupt/disabled cache', async () => {
    const root = await createFilesFixture({ 'src/main.ts': 'export const ok = true\n' })
    expect(resolveDiskTransformCacheDir(root)).toBeUndefined()

    await mkdir(join(root, 'node_modules'), { recursive: true })
    const cacheDir = resolveDiskTransformCacheDir(root)
    expect(cacheDir).toContain('.vite-link')

    const key = createTransformCacheKey({
      cleanId: join(root, 'src/a.ts'),
      isEntry: false,
      compilerMode: 'hybrid',
      emitDecoratorMetadata: true,
      sourcemap: true,
      target: 'node22',
      code: 'export class A {}',
    })
    expect(await readDiskTransformCache(cacheDir, key)).toBeUndefined()

    await writeDiskTransformCache(cacheDir, key, { code: 'export class A {}', map: null })
    expect(await readDiskTransformCache(cacheDir, key)).toEqual({
      code: 'export class A {}',
      map: null,
    })

    await writeFile(join(cacheDir!, `${key}.json`), '{broken-json')
    expect(await readDiskTransformCache(cacheDir, key)).toBeUndefined()

    process.env.VITE_LINK_DISABLE_TRANSFORM_CACHE = '1'
    try {
      expect(resolveDiskTransformCacheDir(root)).toBeUndefined()
    } finally {
      delete process.env.VITE_LINK_DISABLE_TRANSFORM_CACHE
    }
  })

  it('covers terminate helpers, multi-entry dev resolution, and source-walk exclusions', async () => {
    const root = await createFilesFixture({
      'src/main.ts': 'export const a = 1\n',
      'src/worker.ts': 'export const b = 2\n',
      'src/extra.mts': 'export const c = 3\n',
      'src/types.d.mts': 'export type X = string\n',
      'src/a.spec.ts': 'export const t = 1\n',
      'out/emitted.ts': 'export const e = 1\n',
    })
    const config = await resolveViteLinkConfig({
      root,
      entry: { api: 'src/main.ts', worker: 'src/worker.ts' },
      dev: { entry: 'worker' },
      build: { outDir: 'out', format: 'esm' },
    })
    expect(resolveDevEmittedEntry(config)).toBe(join(root, 'out', 'worker.mjs'))
    expect(isDirectorySync(root)).toBe(true)
    expect(isDirectorySync(join(root, 'missing-dir'))).toBe(false)
    expect(getEnvFilesSignature(root, 'development')).toBe('-|-|-|-|')

    const walked = await walkSourceFiles(root, join(root, 'out'))
    expect(walked.some((file) => file.endsWith('extra.mts'))).toBe(true)
    expect(walked.some((file) => file.endsWith('types.d.mts'))).toBe(false)
    expect(walked.some((file) => file.endsWith('a.spec.ts'))).toBe(false)
    expect(walked.some((file) => file.endsWith('emitted.ts'))).toBe(false)
    expect(await walkSourceFiles(join(root, 'does-not-exist'), join(root, 'out'))).toEqual([])

    const errors: unknown[] = []
    let failed = false
    const fakeChild = {
      pid: 999999,
      kill() {
        throw new Error('ESRCH')
      },
    } as unknown as ChildProcess
    terminateChild(
      fakeChild,
      'SIGTERM',
      false,
      (e) => errors.push(e),
      () => {
        failed = true
      },
    )
    expect(errors).toHaveLength(1)
    expect(failed).toBe(true)
  })

  it('covers alias exact matches, multi-target fallback, absolute specifiers, and deleted cache invalidation', async () => {
    const root = await createFilesFixture({
      'src/exact.ts': 'export const exact = 1\n',
      'src/abs.ts': 'export const abs = 2\n',
      'src/temp.ts': 'export const temp = 3\n',
    })
    const tsconfig = {
      compilerOptions: {
        baseUrl: '.',
        paths: {
          '@exact': ['src/exact.ts'],
          '@multi/*': ['missing/*', 'src/*'],
          '@weird/*/*': ['src/*'],
        },
      },
    }
    const compiled = compileTsconfigAliases(tsconfig, join(root, 'tsconfig.json'))
    expect(compiled.hasMultiTargetPaths).toBe(true)
    expect(compiled.aliases).toHaveLength(1)

    const plugin = createTsconfigPathResolverPlugin(tsconfig, join(root, 'tsconfig.json'))
    const hook = plugin.resolveId as (
      this: unknown,
      source: string,
      importer?: string,
    ) => string | null
    expect(hook.call({}, '@exact', join(root, 'src/main.ts'))).toContain('exact.ts')
    expect(hook.call({}, join(root, 'src/abs.ts'), join(root, 'src/main.ts'))).toContain('abs.ts')

    const tempResolved = hook.call({}, '@multi/temp?raw', join(root, 'src/main.ts'))
    expect(tempResolved).toMatch(/temp\.ts\?raw$/)
    await rm(join(root, 'src/temp.ts'))
    const watchChange =
      typeof plugin.watchChange === 'function' ? plugin.watchChange : plugin.watchChange?.handler
    watchChange?.call({} as never, join(root, 'src/temp.ts'), { event: 'delete' })
    expect(hook.call({}, '@multi/temp', join(root, 'src/main.ts'))).toBeNull()
  })
})

async function waitFor(predicate: () => Promise<boolean>, timeoutMs = 4_000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (await predicate()) return
    await new Promise((res) => setTimeout(res, 30))
  }
  throw new Error(`Condition not met within ${timeoutMs}ms`)
}
