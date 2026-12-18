import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { build } from 'vite'
import nest from '../src/adapters/nest'
import { rewriteLocalPrimitiveTypeAliases } from '../src/adapters/nest/oxc-alias-metadata'
import { resolveViteLinkConfig } from '../src/config/defaults'
import { createViteInlineConfig } from '../src/config/vite'
import { createTsconfigPathResolverPlugin } from '../src/core/alias'
import { getTsconfigPaths, readTsconfig } from '../src/core/tsconfig'
import { copyAssets } from '../src/assets'
import { createFixture } from './helpers'

describe('Phase 0–4 regression and speed invariants', () => {
  it('rejects build.outDir equal to root or containing sourceRoot', async () => {
    const root = await createFixture()
    await expect(resolveViteLinkConfig({ root, build: { outDir: '.' } })).rejects.toThrow(
      /not the root itself/,
    )
    await expect(resolveViteLinkConfig({ root, build: { outDir: 'src' } })).rejects.toThrow(
      /must not be the same as or contain `sourceRoot`/,
    )
  })

  it('merges external.include with package.json dependencies instead of wiping them', async () => {
    const root = await createFixture()
    await writeFile(
      join(root, 'package.json'),
      JSON.stringify({ dependencies: { express: '^5.0.0' } }),
    )
    const config = await resolveViteLinkConfig({
      root,
      external: { include: ['custom-external'] },
    })

    expect(config.external.include).toContain('express')
    expect(config.external.include).toContain('custom-external')
  })

  it('respects tsconfigPaths: false and preserves Vite query strings (?raw/?url) in alias.ts', async () => {
    const root = await createFixture()
    await writeFile(join(root, 'src/query.sql'), 'SELECT 1;')
    await writeFile(
      join(root, 'tsconfig.build.json'),
      JSON.stringify({
        compilerOptions: {
          baseUrl: '.',
          paths: { '@sql/*': ['src/*'] },
        },
      }),
    )

    const disabled = await resolveViteLinkConfig({ root, tsconfigPaths: false })
    const disabledVite = createViteInlineConfig(disabled)
    expect(disabledVite.resolve?.alias).toBeUndefined()

    const tsconfig = await readTsconfig(join(root, 'tsconfig.build.json'))
    const plugin = createTsconfigPathResolverPlugin(tsconfig.json, tsconfig.path)
    const resolveId = plugin.resolveId as (s: string, i?: string) => string | null
    const resolved = resolveId.call({} as never, '@sql/query.sql?raw', join(root, 'src/main.ts'))
    expect(resolved).toMatch(/query\.sql\?raw$/)
  })

  it('expands ${configDir} and resolves inherited monorepo paths relative to base tsconfig', async () => {
    const root = await createFixture()
    await mkdir(join(root, 'packages/shared/src'), { recursive: true })
    await mkdir(join(root, 'apps/api'), { recursive: true })
    await writeFile(
      join(root, 'tsconfig.base.json'),
      JSON.stringify({
        compilerOptions: {
          paths: {
            '@shared/*': ['${configDir}/packages/shared/src/*'],
          },
        },
      }),
    )
    await writeFile(
      join(root, 'apps/api/tsconfig.build.json'),
      JSON.stringify({ extends: '../../tsconfig.base.json' }),
    )

    const loaded = await readTsconfig(join(root, 'apps/api/tsconfig.build.json'))
    const paths = getTsconfigPaths(loaded.json)
    expect(paths['@shared/*']?.[0]).toContain(join('packages', 'shared', 'src'))
  })

  it('skips unchanged assets on warm copy (copied === 0, skipped === N)', async () => {
    const root = await createFixture()
    await mkdir(join(root, 'src/views'), { recursive: true })
    await writeFile(join(root, 'src/views/index.hbs'), '<h1>Hi</h1>')
    const config = await resolveViteLinkConfig({
      root,
      assets: [{ include: ['src/views/**/*'], base: 'src' }],
    })

    const cold = await copyAssets(config)
    expect(cold.copied).toBe(1)
    expect(cold.skipped).toBe(0)

    const warm = await copyAssets(config)
    expect(warm.copied).toBe(0)
    expect(warm.skipped).toBe(1)
  })

  it('supports multi-entry builds emitting separate entry bundles', async () => {
    const root = await createFixture()
    await writeFile(join(root, 'src/main.ts'), "export const role = 'api'\n")
    await writeFile(join(root, 'src/worker.ts'), "export const role = 'worker'\n")

    const config = await resolveViteLinkConfig({
      root,
      entry: { main: 'src/main.ts', worker: 'src/worker.ts' },
      diagnostics: false,
      typecheck: false,
      build: { format: 'cjs' },
    })
    await build({ ...createViteInlineConfig(config), configFile: false, logLevel: 'silent' })

    expect(await readFile(join(root, 'dist/main.cjs'), 'utf8')).toContain('api')
    expect(await readFile(join(root, 'dist/worker.cjs'), 'utf8')).toContain('worker')
  })

  it('rewrites local primitive type aliases on decorated properties for TS 7 / Oxc parity', () => {
    const source = [
      "type Status = 'pending' | 'complete'",
      'type RetryCount = number | undefined',
      '@Schema()',
      'class Job {',
      '  @Prop() status!: Status',
      '  @Prop() retries!: RetryCount',
      '}',
    ].join('\n')

    const rewritten = rewriteLocalPrimitiveTypeAliases(source, 'job.ts')
    expect(rewritten).toContain('@Prop() status!: string')
    expect(rewritten).toContain('@Prop() retries!: number')
  })

  it('runs Hybrid Rust Oxc build with targeted TS fallback and custom TS transformers', async () => {
    const root = await createFixture()
    await writeFile(
      join(root, 'src/local-alias.ts'),
      [
        "type Status = 'pending' | 'complete'",
        'function Prop(): PropertyDecorator { return () => {} }',
        'function Schema(): ClassDecorator { return () => {} }',
        '@Schema()',
        'export class Job { @Prop() status!: Status }',
      ].join('\n'),
    )
    await writeFile(
      join(root, 'src/plain-dec.ts'),
      [
        'function Injectable(): ClassDecorator { return () => {} }',
        '@Injectable()',
        'export class Worker { constructor(readonly label: String) {} }',
      ].join('\n'),
    )
    await writeFile(
      join(root, 'src/main.ts'),
      [
        "import { Job } from './local-alias'",
        "import { Worker } from './plain-dec'",
        'export { Job, Worker }',
      ].join('\n'),
    )

    await build({
      root,
      configFile: false,
      logLevel: 'silent',
      plugins: [
        nest({
          root,
          diagnostics: false,
          typecheck: false,
          build: { format: 'cjs' },
        }),
      ],
    })

    const output = await readFile(join(root, 'dist/main.cjs'), 'utf8')
    expect(output).toContain('reflect-metadata')
    expect(output).toContain('__metadata("design:type", String)')
    expect(output).toContain('design:paramtypes')
  })
})
