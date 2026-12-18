import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileExists } from '../../core/fs'
import { createLogger } from '../../core/logger'
import { readNearestPackageJson } from '../../core/package'
import type { CliGlobalOptions } from '../context'

export interface InitResult {
  configPath: string
  framework: 'nest' | 'node'
  created: boolean
}

export async function initCommand(options: CliGlobalOptions = {}): Promise<InitResult> {
  const root = resolve(options.root ?? process.cwd())
  const logger = createLogger('vite-link', options.silent ? 'silent' : 'info')
  const configPath = resolve(root, options.config ?? 'vite.config.ts')

  if (await fileExists(configPath)) {
    logger.warn(`Config already exists at ${configPath}; skipping write.`)
    return { configPath, framework: 'node', created: false }
  }

  const pkg = await readNearestPackageJson(root)
  const deps = {
    ...(pkg.json.dependencies && typeof pkg.json.dependencies === 'object'
      ? (pkg.json.dependencies as Record<string, unknown>)
      : {}),
    ...(pkg.json.devDependencies && typeof pkg.json.devDependencies === 'object'
      ? (pkg.json.devDependencies as Record<string, unknown>)
      : {}),
  }
  const isNest = '@nestjs/core' in deps || '@nestjs/common' in deps
  const format = pkg.json.type === 'module' ? 'esm' : 'cjs'
  const template = isNest ? renderNestTemplate(format) : renderNodeTemplate(format)

  await writeFile(configPath, template, 'utf8')
  logger.success(`Created ${configPath} (${isNest ? 'Nest adapter' : 'framework-neutral core'})`)
  return { configPath, framework: isNest ? 'nest' : 'node', created: true }
}

function renderNestTemplate(format: 'cjs' | 'esm'): string {
  return [
    "import { defineConfig } from 'vite'",
    "import nest from 'vite-link/nest'",
    '',
    'export default defineConfig({',
    '  plugins: [',
    '    nest({',
    "      entry: 'src/main.ts',",
    `      build: { outDir: 'dist', format: '${format}' },`,
    "      typecheck: { dev: 'async', build: 'before' },",
    '      diagnostics: true,',
    '    }),',
    '  ],',
    '})',
    '',
  ].join('\n')
}

function renderNodeTemplate(format: 'cjs' | 'esm'): string {
  return [
    "import { defineConfig } from 'vite'",
    "import viteLink from 'vite-link'",
    '',
    'export default defineConfig({',
    '  plugins: [',
    '    viteLink({',
    "      entry: 'src/main.ts',",
    `      build: { outDir: 'dist', format: '${format}' },`,
    "      typecheck: { dev: 'async', build: 'before' },",
    '    }),',
    '  ],',
    '})',
    '',
  ].join('\n')
}
