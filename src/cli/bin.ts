#!/usr/bin/env node
import { readFileSync, statSync } from 'node:fs'
import * as moduleApi from 'node:module'
import { resolve } from 'node:path'
import { cac } from 'cac'
import pc from 'picocolors'
import type { CliGlobalOptions } from './context'

enableCliCompileCache()

const packageMetadata = readPackageMetadata()
const cli = cac(packageMetadata.name)

function withGlobalOptions(command: ReturnType<typeof cli.command>) {
  return command
    .option('--root <path>', 'Project root')
    .option('--config <path>', 'Vite config file')
    .option('--mode <mode>', 'Vite mode')
    .option('--strict', 'Fail on configured diagnostic threshold')
    .option('--verbose', 'Enable verbose debug logging')
    .option('--silent', 'Suppress non-essential logging')
    .option('--no-clear', 'Disable console clearing')
}

withGlobalOptions(cli.command('dev', 'Start Vite build watcher and managed child-process runner'))
  .option('-p, --port <port>', 'Override dev server PORT')
  .option('--entry <name>', 'Select entry key in multi-entry projects')
  .option('--inspect [hostPort]', 'Enable Node.js inspector in child process')
  .option('--inspect-brk [hostPort]', 'Enable Node.js inspector and break on start')
  .option('--no-typecheck', 'Disable TypeScript checking during dev')
  .action(
    run(async (options: CliGlobalOptions) => {
      const { devCommand } = await import('./commands')
      await devCommand(options)
    }),
  )

withGlobalOptions(cli.command('build', 'Production build'))
  .option('--format <format>', 'Output module format (cjs, esm, auto)')
  .option('--out-dir <path>', 'Build output directory')
  .option('--sourcemap [mode]', 'Sourcemap mode (true, false, inline, hidden)')
  .option('--minify [engine]', 'Minifier (false, oxc, esbuild, terser)')
  .option('--no-typecheck', 'Skip TypeScript checking during build')
  .option('--parallel', 'Run diagnostics, typecheck, and Vite build concurrently')
  .action(
    run(async (options: CliGlobalOptions) => {
      const { buildCommand } = await import('./commands')
      await buildCommand(options)
    }),
  )

withGlobalOptions(cli.command('diagnostics', 'Run Vite Link diagnostics'))
  .option('--format <format>', 'Output format (text, json, sarif)')
  .option('--fail-on <severity>', 'Fail threshold (info, warn, error, fatal)')
  .action(
    run(async (options: CliGlobalOptions) => {
      const { diagnosticsCommand } = await import('./commands')
      await diagnosticsCommand(options)
    }),
  )

withGlobalOptions(cli.command('metadata', 'Run configured metadata generator commands')).action(
  run(async (options: CliGlobalOptions) => {
    const { metadataCommand } = await import('./commands')
    await metadataCommand(options)
  }),
)

withGlobalOptions(cli.command('init', 'Scaffold a starter vite.config.ts')).action(
  run(async (options: CliGlobalOptions) => {
    const { initCommand } = await import('./commands/init')
    await initCommand(options)
  }),
)

withGlobalOptions(cli.command('doctor', 'Inspect environment and project configuration'))
  .option('--format <format>', 'Output format (text, json)')
  .option('--fail-on <severity>', 'Fail threshold (info, warn, error, fatal)')
  .action(
    run(async (options: CliGlobalOptions) => {
      const { doctorCommand } = await import('./commands')
      await doctorCommand(options)
    }),
  )

cli.on('command:*', () => {
  const unknown = cli.args.join(' ')
  console.error(pc.red(`[${packageMetadata.name}] Unknown command: ${unknown}`))
  cli.outputHelp()
  process.exitCode = 1
})

cli.help()
cli.version(packageMetadata.version)

const parsed = cli.parse(process.argv, { run: false })
if (
  !cli.matchedCommand &&
  !parsed.options.help &&
  !parsed.options.version &&
  cli.args.length === 0
) {
  cli.outputHelp()
} else {
  cli.runMatchedCommand()
}

function run<T extends Record<string, unknown>>(handler: (options: T) => Promise<void>) {
  return async (options: T) => {
    try {
      await handler(options)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.error(pc.red(`[${packageMetadata.name}] ${message}`))
      process.exitCode = 1
    }
  }
}

function enableCliCompileCache(): void {
  if (process.env.NODE_DISABLE_COMPILE_CACHE === '1') return
  const enable = (moduleApi as { enableCompileCache?: (dir?: string) => unknown })
    .enableCompileCache
  if (typeof enable !== 'function') return
  try {
    const nodeModulesDir = resolve(process.cwd(), 'node_modules')
    if (statSync(nodeModulesDir).isDirectory()) {
      enable(resolve(nodeModulesDir, '.vite-link/cli-compile-cache'))
    }
  } catch {
    // Ignore when node_modules is missing or read-only.
  }
}

function readPackageMetadata(): { name: string; version: string } {
  try {
    const json = JSON.parse(
      readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
    ) as Partial<{ name: string; version: string }>
    return {
      name: json.name || 'vite-link',
      version: json.version || '0.0.0',
    }
  } catch {
    return { name: 'vite-link', version: '0.0.0' }
  }
}
