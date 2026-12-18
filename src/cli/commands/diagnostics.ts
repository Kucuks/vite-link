import { reportDiagnostics, runDiagnostics, shouldFailDiagnostics } from '../../diagnostics'
import type { DiagnosticReportFormat } from '../../types'
import { createCliContext, type CliGlobalOptions } from '../context'

export async function diagnosticsCommand(options: CliGlobalOptions = {}): Promise<void> {
  const { config, viteConfig } = await createCliContext(options, 'build')
  const diagnostics = await runDiagnostics(config, viteConfig)
  const format: DiagnosticReportFormat =
    options.format === 'json' || options.format === 'sarif' ? options.format : 'text'

  reportDiagnostics(diagnostics, {
    format,
    silent: config.logLevel === 'silent',
  })

  if (
    shouldFailDiagnostics(diagnostics, {
      strict: options.strict ?? config.diagnostics.strict,
      failOn: options.failOn ?? config.diagnostics.failOn,
    })
  ) {
    process.exitCode = 1
  }
}
