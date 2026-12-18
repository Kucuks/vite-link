import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createViteInlineConfig } from '../src/config/vite'
import { runDiagnostics } from '../src/diagnostics'
import { createFixture, resolveNestTestConfig as resolveNestViteConfig } from './helpers'

describe('environment and define diagnostics', () => {
  it('blocks secret-like env variables from build-time inlining', async () => {
    const root = await createFixture()
    const config = await resolveNestViteConfig({
      root,
      env: { inline: ['NODE_ENV', 'DATABASE_URL'], forbidInlineSecrets: true },
    })
    const diagnostics = await runDiagnostics(config)

    expect(diagnostics.some((item) => item.code === 'ENV_INLINE_SECRET_BLOCKED')).toBe(true)
  })

  it('allows explicitly safe public key names while blocking JWT and DSN secrets', async () => {
    const root = await createFixture()
    const config = await resolveNestViteConfig({
      root,
      env: {
        inline: ['PUBLIC_KEY', 'CACHE_KEY_PREFIX', 'JWT_SIGNING', 'SENTRY_DSN', 'CUSTOM_SECRET_X'],
        allowInline: ['CUSTOM_SECRET_X'],
        forbidInlineSecrets: true,
      },
    })
    const diagnostics = await runDiagnostics(config)
    const blocked = diagnostics
      .filter((item) => item.code === 'ENV_INLINE_SECRET_BLOCKED')
      .map((item) => item.message)

    expect(blocked.some((message) => message.includes('JWT_SIGNING'))).toBe(true)
    expect(blocked.some((message) => message.includes('SENTRY_DSN'))).toBe(true)
    expect(blocked.some((message) => message.includes('PUBLIC_KEY'))).toBe(false)
    expect(blocked.some((message) => message.includes('CACHE_KEY_PREFIX'))).toBe(false)
    expect(blocked.some((message) => message.includes('CUSTOM_SECRET_X'))).toBe(false)
  })

  it('checks the effective Vite define map for entire-env and secret replacements', async () => {
    const root = await createFixture()
    const config = await resolveNestViteConfig({ root }, 'production')
    const diagnostics = await runDiagnostics(config, {
      define: {
        'process.env': JSON.stringify({ PUBLIC_BUILD_ID: 'fake-public-value' }),
        'process.env.API_TOKEN': JSON.stringify('fake-secret-value'),
        __ENV_SNAPSHOT__: JSON.stringify({ nested: { SESSION_TOKEN: 'fake-secret-value' } }),
      },
    })

    expect(diagnostics.filter((item) => item.code === 'PROCESS_ENV_INLINED')).toHaveLength(1)
    expect(diagnostics.filter((item) => item.code === 'VITE_DEFINE_SECRET_INLINED')).toHaveLength(2)
    expect(diagnostics.filter((item) => item.severity === 'fatal')).toHaveLength(3)
    expect(JSON.stringify(diagnostics)).not.toContain('fake-secret-value')
  })

  it('allows safe explicit Vite define constants', async () => {
    const root = await createFixture()
    const config = await resolveNestViteConfig({ root }, 'production')
    const diagnostics = await runDiagnostics(config, {
      define: { 'process.env.NODE_ENV': 'process.env.NODE_ENV', __BUILD_ID__: '"fake-id"' },
    })

    expect(diagnostics.some((item) => item.code === 'PROCESS_ENV_INLINED')).toBe(false)
    expect(diagnostics.some((item) => item.code === 'VITE_DEFINE_SECRET_INLINED')).toBe(false)
  })

  it('loads only explicitly inlined keys from mode-specific env files', async () => {
    const root = await createFixture()
    await writeFile(join(root, '.env'), 'PUBLIC_BUILD_ID=base\nDATABASE_URL=fake-base-secret\n')
    await writeFile(
      join(root, '.env.production'),
      'PUBLIC_BUILD_ID=production\nDATABASE_URL=fake-production-secret\n',
    )
    const config = await resolveNestViteConfig(
      {
        root,
        env: { inline: ['PUBLIC_BUILD_ID', 'DATABASE_URL'], forbidInlineSecrets: true },
      },
      'production',
    )

    const viteConfig = createViteInlineConfig(config)
    expect(viteConfig.define?.['process.env.PUBLIC_BUILD_ID']).toBe('"production"')
    expect(viteConfig.define).not.toHaveProperty('process.env.DATABASE_URL')
    expect(JSON.stringify(viteConfig.define)).not.toContain('fake-production-secret')
  })

  it('gives an existing process environment value precedence over env files', async () => {
    const root = await createFixture()
    const key = 'VITE_LINK_TEST_PUBLIC_BUILD_ID'
    await writeFile(join(root, '.env.production'), `${key}=fake-file-value\n`)
    const previous = process.env[key]
    try {
      process.env[key] = 'fake-process-value'
      const config = await resolveNestViteConfig({ root, env: { inline: [key] } }, 'production')
      const viteConfig = createViteInlineConfig(config)
      expect(viteConfig.define?.[`process.env.${key}`]).toBe('"fake-process-value"')
    } finally {
      if (previous === undefined) delete process.env[key]
      else process.env[key] = previous
    }
  })

  it('supports rule-level severity overrides and rule suppression', async () => {
    const root = await createFixture()
    await writeFile(join(root, 'src/dynamic.ts'), 'export const load = (p: string) => import(p)\n')
    const suppressed = await resolveNestViteConfig({
      root,
      diagnostics: { rules: { DYNAMIC_IMPORT_NON_LITERAL: 'off' } },
    })
    const elevated = await resolveNestViteConfig({
      root,
      diagnostics: { rules: { DYNAMIC_IMPORT_NON_LITERAL: 'error' } },
    })

    expect(
      (await runDiagnostics(suppressed)).some((item) => item.code === 'DYNAMIC_IMPORT_NON_LITERAL'),
    ).toBe(false)
    expect(
      (await runDiagnostics(elevated)).find((item) => item.code === 'DYNAMIC_IMPORT_NON_LITERAL')
        ?.severity,
    ).toBe('error')
  })

  it('does not flag generic type-only parameters as Nest DI risks', async () => {
    const root = await createFixture()
    await writeFile(
      join(root, 'src/cache.service.ts'),
      [
        "import { Injectable } from '@nestjs/common'",
        "import type { UserDto } from './user.dto'",
        'export class TypedCache<T> { value?: T }',
        '@Injectable()',
        'export class UserCacheService {',
        '  constructor(private readonly cache: TypedCache<UserDto>) {}',
        '}',
      ].join('\n'),
    )
    const config = await resolveNestViteConfig({ root }, 'production')
    expect(
      (await runDiagnostics(config)).some((item) => item.code === 'NEST_TYPE_ONLY_INJECTION_RISK'),
    ).toBe(false)
  })

  it('warns when a native dependency is forced into bundling via noExternal', async () => {
    const root = await createFixture()
    await writeFile(
      join(root, 'package.json'),
      JSON.stringify({ dependencies: { bcrypt: '^5.1.1' } }),
    )
    const config = await resolveNestViteConfig({ root, external: { noExternal: ['bcrypt'] } })
    expect(
      (await runDiagnostics(config)).some((item) => item.code === 'NATIVE_DEP_NOT_EXTERNAL'),
    ).toBe(true)
  })

  it('warns when nest-cli.json defines compiler plugins not configured in vite-link/nest', async () => {
    const root = await createFixture()
    await writeFile(
      join(root, 'nest-cli.json'),
      JSON.stringify({ compilerOptions: { plugins: ['@nestjs/swagger'] } }),
    )
    const config = await resolveNestViteConfig({ root })
    expect(
      (await runDiagnostics(config)).some((item) => item.code === 'NEST_CLI_PLUGINS_UNCONFIGURED'),
    ).toBe(true)
  })

  it('ignores ORM glob patterns inside comments and reports line/column for real matches', async () => {
    const root = await createFixture()
    await writeFile(
      join(root, 'src/orm.ts'),
      [
        "// entities: ['**/*.entity.ts']",
        "export const realConfig = { entities: ['dist/**/*.entity.js'] }",
      ].join('\n'),
    )
    const config = await resolveNestViteConfig({ root })
    const match = (await runDiagnostics(config)).find((item) => item.code === 'ORM_ENTITY_GLOB')
    expect(match?.line).toBe(2)
  })
})
