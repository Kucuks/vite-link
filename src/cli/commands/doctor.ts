import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { fileExists } from '../../core/fs'
import { createLogger } from '../../core/logger'
import { runDiagnostics, shouldFailDiagnostics } from '../../diagnostics'
import { createCliContext, type CliGlobalOptions } from '../context'

export interface DoctorReport {
  node: string
  platform: string
  vite: string | undefined
  typescript: string | undefined
  configFile: string | undefined
  tsconfigExists: boolean
  entryExists: boolean
  diagnosticsCount: number
  healthy: boolean
}

export async function doctorCommand(options: CliGlobalOptions = {}): Promise<DoctorReport> {
  const { config, viteConfig } = await createCliContext(options, 'build')
  const logger = createLogger('vite-link', options.silent ? 'silent' : 'info')
  const req = createRequire(resolve(config.root, 'package.json'))

  const [tsconfigExists, entryExists, diagnostics] = await Promise.all([
    fileExists(config.tsconfig),
    fileExists(config.entry),
    runDiagnostics(config, viteConfig),
  ])

  const vite = readInstalledVersion(req, 'vite/package.json')
  const typescript = readInstalledVersion(req, 'typescript/package.json')
  const failed = shouldFailDiagnostics(diagnostics, {
    strict: options.strict ?? config.diagnostics.strict,
    failOn: options.failOn ?? config.diagnostics.failOn,
  })
  const healthy = tsconfigExists && entryExists && !failed

  const report: DoctorReport = {
    node: process.version,
    platform: `${process.platform}-${process.arch}`,
    vite,
    typescript,
    configFile: config.configFile,
    tsconfigExists,
    entryExists,
    diagnosticsCount: diagnostics.length,
    healthy,
  }

  if (options.format === 'json') {
    console.log(JSON.stringify(report, null, 2))
  } else {
    logger.info(`Node: ${report.node} (${report.platform})`)
    logger.info(
      `Vite: ${report.vite ?? 'not resolved'} | TypeScript: ${report.typescript ?? 'not resolved'}`,
    )
    logger.info(
      `Config: ${report.configFile ?? '(defaults)'} | Entry: ${config.entry} (${entryExists ? 'ok' : 'missing'})`,
    )
    logger.info(
      `Tsconfig: ${config.tsconfig} (${tsconfigExists ? 'ok' : 'missing'}) | Diagnostics: ${diagnostics.length}`,
    )
    if (healthy) logger.success('Environment health check passed')
    else logger.error('Environment health check found issues')
  }

  if (!healthy) process.exitCode = 1
  return report
}

function readInstalledVersion(req: NodeJS.Require, specifier: string): string | undefined {
  try {
    const pkg = req(specifier) as { version?: string }
    return pkg.version
  } catch {
    return undefined
  }
}
