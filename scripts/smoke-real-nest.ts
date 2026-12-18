import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runSmokeCommand, verifyBunMaintenance, verifySmokeServer } from './smoke-nest-helpers'

const repoRoot = resolve(fileURLToPath(new URL('..', import.meta.url)))
const tempRoot = await mkdtemp(join(tmpdir(), 'vite-link-smoke-'))
const projectRoot = join(tempRoot, 'app')
const port = 31_000 + Math.floor(Math.random() * 5_000)
const typescriptVersion = process.env.VITE_LINK_SMOKE_TYPESCRIPT ?? '6.0.3'
const viteVersion = process.env.VITE_LINK_SMOKE_VITE ?? '^8.0.0'

try {
  await runSmokeCommand('npm', ['pack', '--pack-destination', tempRoot], repoRoot)
  const packageMetadata = JSON.parse(await readFile(join(repoRoot, 'package.json'), 'utf8'))
  const tarballName = `${String(packageMetadata.name).replace(/^@/, '').replace('/', '-')}-${packageMetadata.version}.tgz`
  const tarball = join(tempRoot, tarballName)

  await mkdir(join(projectRoot, 'src'), { recursive: true })
  await writeFile(
    join(projectRoot, 'package.json'),
    JSON.stringify(
      {
        name: 'vite-link-real-nest-smoke',
        private: true,
        type: 'module',
        scripts: {
          build: 'vite-link build --strict',
          start: 'node --enable-source-maps dist/main.cjs',
        },
        dependencies: {},
        devDependencies: {},
      },
      null,
      2,
    ),
  )
  await writeFile(
    join(projectRoot, 'tsconfig.build.json'),
    JSON.stringify(
      {
        compilerOptions: {
          target: 'ES2022',
          module: 'ESNext',
          moduleResolution: 'Bundler',
          experimentalDecorators: true,
          emitDecoratorMetadata: true,
          isolatedModules: true,
          strict: true,
          esModuleInterop: true,
          skipLibCheck: true,
        },
        include: ['src/**/*.ts'],
      },
      null,
      2,
    ),
  )
  await writeFile(
    join(projectRoot, 'vite.config.ts'),
    [
      "import { defineConfig } from 'vite'",
      "import nest from 'vite-link/nest'",
      '',
      'export default defineConfig({',
      '  plugins: [',
      '    nest({',
      "      entry: 'src/main.ts',",
      "      build: { format: 'cjs', outDir: 'dist' },",
      "      typecheck: { dev: false, build: 'before' },",
      '      diagnostics: { enabled: true, strict: true },',
      '    }),',
      '  ],',
      '})',
    ].join('\n'),
  )
  await writeFile(
    join(projectRoot, 'src/app.service.ts'),
    [
      "import { Injectable } from '@nestjs/common'",
      "import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'",
      '',
      "type Status = 'pending' | 'complete'",
      '@Schema()',
      'class Fields {',
      "  @Prop({ enum: ['pending', 'complete'] }) status!: Status",
      '}',
      'const schema = SchemaFactory.createForClass(Fields)',
      '',
      '@Injectable()',
      'export class AppService {',
      '  health() {',
      "    if (Reflect.getMetadata('design:type', Fields.prototype, 'status') !== String ||",
      "        schema.path('status').instance !== 'String') throw new Error('Incorrect status metadata')",
      "    return { ok: true, source: 'vite-link-smoke' }",
      '  }',
      '}',
    ].join('\n'),
  )
  await writeFile(
    join(projectRoot, 'src/app.controller.ts'),
    [
      "import { Controller, Get } from '@nestjs/common'",
      "import { AppService } from './app.service'",
      '',
      '@Controller()',
      'export class AppController {',
      '  constructor(private readonly appService: AppService) {}',
      '',
      "  @Get('/health')",
      '  health() {',
      '    return this.appService.health()',
      '  }',
      '}',
    ].join('\n'),
  )
  await writeFile(
    join(projectRoot, 'src/app.module.ts'),
    [
      "import { Module } from '@nestjs/common'",
      "import { AppController } from './app.controller'",
      "import { AppService } from './app.service'",
      '',
      '@Module({',
      '  controllers: [AppController],',
      '  providers: [AppService],',
      '})',
      'export class AppModule {}',
    ].join('\n'),
  )
  await writeFile(
    join(projectRoot, 'src/main.ts'),
    [
      "import 'reflect-metadata'",
      "import { NestFactory } from '@nestjs/core'",
      "import { FastifyAdapter } from '@nestjs/platform-fastify'",
      "import { AppModule } from './app.module'",
      "import { runManagedBootstrap } from 'vite-link/runtime'",
      '',
      'export async function createApp() {',
      '  const app = await NestFactory.create(AppModule, new FastifyAdapter(), { logger: false })',
      '  app.enableShutdownHooks()',
      '  return app',
      '}',
      '',
      'export async function start() {',
      '  const app = await createApp()',
      "  console.log('[smoke-fixture] app created')",
      "  await app.listen(Number(process.env.PORT ?? 3000), '127.0.0.1')",
      "  console.log('[smoke-fixture] listening')",
      '  return app',
      '}',
      '',
      "console.log(`[smoke-fixture] starting port=${process.env.PORT ?? '3000'}`)",
      'void runManagedBootstrap(start)',
    ].join('\n'),
  )

  await runSmokeCommand(
    'npm',
    [
      'install',
      '--no-audit',
      '--registry=https://registry.npmjs.org',
      tarball,
      '@nestjs/common@^11.1.27',
      '@nestjs/core@^11.1.27',
      '@nestjs/platform-fastify@^11.1.27',
      '@nestjs/mongoose@^11.0.4',
      'mongoose@^9.8.1',
      'reflect-metadata@^0.2.2',
      'rxjs@^7.8.2',
      `typescript@${typescriptVersion}`,
      `vite@${viteVersion}`,
      '@types/node@^22.15.30',
    ],
    projectRoot,
  )

  await runSmokeCommand(
    process.execPath,
    [
      '-e',
      "const core = require('vite-link'); const nest = require('vite-link/nest'); const runtime = require('vite-link/runtime'); if (typeof core.default !== 'function' || typeof core.viteLink !== 'function' || typeof core.build !== 'function' || typeof core.startDevSession !== 'function' || typeof nest.default !== 'function' || typeof runtime.runManagedBootstrap !== 'function') process.exit(1)",
    ],
    projectRoot,
  )
  await runSmokeCommand(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      "import viteLink, { viteLink as named, build, startDevSession } from 'vite-link'; if (typeof viteLink !== 'function' || viteLink !== named || typeof build !== 'function' || typeof startDevSession !== 'function') process.exit(1)",
    ],
    projectRoot,
  )
  await runSmokeCommand('npm', ['run', 'build'], projectRoot)
  await verifySmokeServer(projectRoot, port, 'managed CLI build')

  await rm(join(projectRoot, 'dist'), { recursive: true, force: true })
  await runSmokeCommand(
    process.execPath,
    [join(projectRoot, 'node_modules/vite/bin/vite.js'), 'build'],
    projectRoot,
  )
  const directBuild = await readFile(join(projectRoot, 'dist/main.cjs'), 'utf8')
  if (
    (!directBuild.includes('__decorate') && !directBuild.includes('_decorate')) ||
    (!directBuild.includes('__metadata') && !directBuild.includes('_decorateMetadata')) ||
    !directBuild.includes('design:paramtypes')
  ) {
    throw new Error('Direct Vite build did not run the Nest decorator adapter')
  }
  await verifySmokeServer(projectRoot, port, 'direct Vite build')

  if (process.env.VITE_LINK_SMOKE_BUN === '1') {
    await verifyBunMaintenance(projectRoot)
  }

  console.log(`[smoke] real Nest CLI/direct-build/start/HTTP checks passed on port ${port}`)
} finally {
  if (process.env.VITE_LINK_KEEP_SMOKE === '1') {
    console.log(`[smoke] kept fixture at ${tempRoot}`)
  } else {
    await rm(tempRoot, { recursive: true, force: true })
  }
}
