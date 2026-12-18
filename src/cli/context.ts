import { mergeConfig } from 'vite'
import {
  createViteInlineConfig,
  loadViteLinkConfig,
  mergeUserViteConfig,
  resolveViteLinkConfig,
} from '../config'
import type {
  BuildOptions,
  DiagnosticReportFormat,
  DiagnosticSeverity,
  ModuleFormat,
  ResolvedViteLinkConfig,
  ViteLinkOptions,
} from '../types'

export interface CliGlobalOptions {
  root?: string
  config?: string
  mode?: string
  strict?: boolean
  verbose?: boolean
  silent?: boolean
  clear?: boolean
  typecheck?: boolean
  port?: number | string
  entry?: string
  inspect?: boolean | string
  inspectBrk?: boolean | string
  format?: ModuleFormat | DiagnosticReportFormat
  outDir?: string
  sourcemap?: boolean | 'inline' | 'hidden'
  minify?: false | 'oxc' | 'esbuild' | 'terser'
  parallel?: boolean
  failOn?: DiagnosticSeverity
}

export async function createCliContext(
  options: CliGlobalOptions,
  command: 'serve' | 'build',
): Promise<{
  config: ResolvedViteLinkConfig
  viteConfig: ReturnType<typeof mergeConfig>
}> {
  const mode = options.mode ?? (command === 'build' ? 'production' : 'development')
  const loaded = await loadViteLinkConfig({
    root: options.root,
    configFile: options.config,
    command,
    mode,
  })

  const viteLinkOptions = applyCliOverrides(loaded.viteLinkOptions, options, command)

  const config = await resolveViteLinkConfig(
    viteLinkOptions,
    command === 'build' ? 'production' : 'development',
    mode,
    { configFile: loaded.configFile },
  )

  const inline = createViteInlineConfig(config)
  const viteConfig = {
    ...mergeUserViteConfig(inline, loaded.viteConfig),
    configFile: false as const,
    mode: config.mode,
  }

  return { config, viteConfig }
}

function applyCliOverrides(
  base: ViteLinkOptions,
  cli: CliGlobalOptions,
  command: 'serve' | 'build',
): ViteLinkOptions {
  const next: ViteLinkOptions = { ...base }

  if (cli.silent) next.logLevel = 'silent'
  else if (cli.verbose) next.logLevel = 'debug'
  if (cli.clear === false) next.clearScreen = false
  if (cli.typecheck === false) next.typecheck = false
  if (cli.parallel && next.typecheck !== false) {
    const existing = typeof next.typecheck === 'object' ? next.typecheck : {}
    next.typecheck = { ...existing, build: 'parallel' }
  }

  if (cli.strict !== undefined || cli.failOn !== undefined) {
    const existing =
      typeof next.diagnostics === 'object'
        ? next.diagnostics
        : next.diagnostics === false
          ? { enabled: false }
          : {}
    next.diagnostics = {
      ...existing,
      ...(typeof cli.strict === 'boolean' ? { strict: cli.strict } : {}),
      ...(cli.failOn ? { failOn: cli.failOn } : {}),
    }
  }

  if (command === 'serve') {
    const devOverrides = { ...next.dev }
    if (cli.port !== undefined) {
      const parsedPort = Number(cli.port)
      if (!Number.isInteger(parsedPort)) {
        throw new TypeError(`Invalid --port value: ${String(cli.port)}`)
      }
      devOverrides.port = parsedPort
    }
    if (cli.entry !== undefined) devOverrides.entry = cli.entry
    const inspectArgs = resolveInspectArgs(cli.inspect, cli.inspectBrk)
    if (inspectArgs.length > 0) {
      const existingArgs = devOverrides.nodeArgs ?? ['--enable-source-maps']
      devOverrides.nodeArgs = [...existingArgs, ...inspectArgs]
    }
    next.dev = devOverrides
  }

  if (command === 'build') {
    const buildOverrides: BuildOptions = { ...next.build }
    if (cli.format === 'cjs' || cli.format === 'esm' || cli.format === 'auto') {
      buildOverrides.format = cli.format
    }
    if (cli.outDir !== undefined) buildOverrides.outDir = cli.outDir
    if (cli.sourcemap !== undefined) buildOverrides.sourcemap = cli.sourcemap
    if (cli.minify !== undefined) buildOverrides.minify = cli.minify
    next.build = buildOverrides
  }

  return next
}

function resolveInspectArgs(
  inspect: boolean | string | undefined,
  inspectBrk: boolean | string | undefined,
): string[] {
  const args: string[] = []
  if (inspect === true) args.push('--inspect')
  else if (typeof inspect === 'string' && inspect.trim()) args.push(`--inspect=${inspect.trim()}`)
  if (inspectBrk === true) args.push('--inspect-brk')
  else if (typeof inspectBrk === 'string' && inspectBrk.trim()) {
    args.push(`--inspect-brk=${inspectBrk.trim()}`)
  }
  return args
}
