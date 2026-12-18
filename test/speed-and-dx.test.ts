import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { build } from 'vite'
import nest from '../src/adapters/nest'
import {
  rewriteLocalPrimitiveTypeAliases,
  transformDecoratedWithOxcAliases,
} from '../src/adapters/nest/oxc-alias-metadata'
import { buildCommand } from '../src/cli/commands/build'
import { resolveViteLinkConfig } from '../src/config/defaults'
import { looksLikeSecretName } from '../src/core/env-policy'
import { createLogger, getDefaultLogLevel, setDefaultLogLevel } from '../src/core/logger'
import { defineViteLinkConfig, isViteLinkPlugin, viteLink } from '../src/plugin'
import { watchEnvFiles } from '../src/process/env-watch'
import { createFixture } from './helpers'

describe('speed, DX, and branch coverage invariants', () => {
  afterEach(() => {
    setDefaultLogLevel('info')
    vi.restoreAllMocks()
  })

  it('runs sequential buildCommand and fails when strict diagnostics report errors', async () => {
    const root = await createFixture()
    const pluginUrl = pathToFileURL(resolve('src/plugin.ts')).href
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
    await writeFile(
      join(root, 'vite.config.mts'),
      [
        `import viteLink from ${JSON.stringify(pluginUrl)}`,
        'export default {',
        '  plugins: [viteLink({ clearScreen: false, logLevel: "silent", typecheck: { build: "before" } })],',
        '}',
      ].join('\n'),
    )
    await writeFile(join(root, 'src/main.ts'), 'export const sequential = true\n')

    await buildCommand({ root, config: join(root, 'vite.config.mts'), silent: true })
    expect(await readFile(join(root, 'dist/main.cjs'), 'utf8')).toContain('sequential')

    await writeFile(
      join(root, 'src/orm.ts'),
      "export const db = { entities: ['dist/**/*.entity.js'] }\n",
    )
    await expect(
      buildCommand({ root, config: join(root, 'vite.config.mts'), strict: true, silent: true }),
    ).rejects.toThrow(/Diagnostics failed/)
  }, 15_000)

  it('auto-discovers src/i18n unless autoI18n is disabled or already configured', async () => {
    const root = await createFixture()
    await mkdir(join(root, 'src/i18n'), { recursive: true })
    await writeFile(join(root, 'src/i18n/en.json'), '{"ok":true}')

    const enabled = await resolveViteLinkConfig({ root })
    expect(enabled.assets.some((item) => JSON.stringify(item.include).includes('src/i18n'))).toBe(
      true,
    )

    const optedOut = await resolveViteLinkConfig({ root, autoI18n: false })
    expect(optedOut.assets).toEqual([])

    const covered = await resolveViteLinkConfig({
      root,
      assets: [{ include: './src/i18n/**/*.json', base: 'src' }],
    })
    expect(covered.assets).toHaveLength(1)
  })

  it('supports custom string and RegExp secretPatterns in env-policy', () => {
    expect(looksLikeSecretName('STRIPE_BILLING_HOOK', { secretPatterns: ['stripe_billing'] })).toBe(
      true,
    )
    expect(looksLikeSecretName('INTERNAL_VAULT_42', { secretPatterns: [/^INTERNAL_VAULT_/] })).toBe(
      true,
    )
    expect(looksLikeSecretName('SAFE_FLAG', { secretPatterns: ['stripe', /^VAULT_/] })).toBe(false)
  })

  it('honors logger verbosity levels across info, warn, error, debug, and silent', () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    setDefaultLogLevel('debug')
    expect(getDefaultLogLevel()).toBe('debug')
    const debugLogger = createLogger('test')
    debugLogger.info('i')
    debugLogger.success('s')
    debugLogger.warn('w')
    debugLogger.error('e')
    debugLogger.debug('d')
    expect(logSpy).toHaveBeenCalledTimes(3)
    expect(warnSpy).toHaveBeenCalledTimes(1)
    expect(errorSpy).toHaveBeenCalledTimes(1)

    const silentLogger = createLogger('test', 'silent')
    silentLogger.info('x')
    silentLogger.error('y')
    expect(logSpy).toHaveBeenCalledTimes(3)
    expect(errorSpy).toHaveBeenCalledTimes(1)
  })

  it('watches mode-relevant .env files and notifies on changes', async () => {
    const root = await createFixture()
    const config = await resolveViteLinkConfig({ root, dev: { watchEnv: true } })
    const changed: string[] = []
    const watcher = watchEnvFiles(config, (file) => {
      changed.push(file)
    })
    expect(watcher).toBeDefined()
    try {
      await watcher?.ready
      await writeFile(join(root, '.env.development'), 'PORT=4100\n')
      await vi.waitFor(() => expect(changed.length).toBeGreaterThan(0), { timeout: 5_000 })
      expect(changed[0]).toContain('.env.development')
    } finally {
      await watcher?.close()
    }

    const disabled = await resolveViteLinkConfig({ root, dev: { watchEnv: false } })
    expect(watchEnvFiles(disabled, () => {})).toBeUndefined()
  }, 10_000)

  it('transforms decorated classes with local aliases using pure Oxc mode (TS 7 path)', async () => {
    const source = [
      'export type AliasStr = `prefix-${string}`',
      'type Flag = true | false | null',
      'type NegNum = -1 | 1',
      'type Chain = (AliasStr)',
      'type Sym = symbol',
      'type Big = bigint',
      'function Injectable(): ClassDecorator { return () => {} }',
      'function Prop(): PropertyDecorator { return () => {} }',
      '@Injectable()',
      'export class Sample {',
      '  @Prop() a!: Chain',
      '  @Prop() b!: Flag',
      '  @Prop() c!: NegNum',
      '  @Prop() d!: Sym',
      '  @Prop() e!: Big',
      '  constructor(readonly label: Chain = "prefix-a") {}',
      '}',
    ].join('\n')

    const rewritten = rewriteLocalPrimitiveTypeAliases(source, 'sample.ts')
    expect(rewritten).toContain('@Prop() a!: string')
    expect(rewritten).toContain('@Prop() b!: boolean')
    expect(rewritten).toContain('@Prop() c!: number')
    expect(rewritten).toContain('@Prop() d!: symbol')
    expect(rewritten).toContain('@Prop() e!: bigint')

    const transformed = await transformDecoratedWithOxcAliases(source, 'sample.ts', {
      emitDecoratorMetadata: true,
      sourcemap: true,
    })
    expect(transformed.code).toContain('design:type')
    expect(transformed.code).toContain('String')
    expect(transformed.code).toContain('Boolean')
    expect(transformed.code).toContain('Number')
    expect(transformed.map).not.toBeNull()
  })

  it('supports nest({ compiler: "oxc" }) and plugin helper utilities', async () => {
    const root = await createFixture()
    await writeFile(
      join(root, 'src/main.ts'),
      [
        "type Mode = 'fast' | 'safe'",
        'function Schema(): ClassDecorator { return () => {} }',
        'function Prop(): PropertyDecorator { return () => {} }',
        '@Schema()',
        'export class OxcModel { @Prop() mode!: Mode }',
      ].join('\n'),
    )
    const opts = defineViteLinkConfig({ root, diagnostics: false, typecheck: false })
    const plugins = viteLink(opts)
    expect(Array.isArray(plugins)).toBe(true)
    expect(isViteLinkPlugin(plugins[0] as never)).toBe(true)

    await build({
      root,
      configFile: false,
      logLevel: 'silent',
      plugins: [nest({ root, compiler: 'oxc', diagnostics: false, typecheck: false })],
    })
    const output = await readFile(join(root, 'dist/main.cjs'), 'utf8')
    expect(output).toContain('design:type')
    expect(output).toContain('String')
  })
})
