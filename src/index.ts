import type { DevSession } from './cli/commands/dev'
import type { DoctorReport } from './cli/commands/doctor'
import type { CliGlobalOptions } from './cli/context'

export { default, defineViteLinkConfig, isViteLinkPlugin, viteLink } from './plugin'
export { resolveViteLinkConfig } from './config/defaults'
export { initCommand as init, type InitResult } from './cli/commands/init'
export type { CliGlobalOptions, DevSession, DoctorReport }
export {
  formatDiagnostics,
  reportDiagnostics,
  runDiagnostics,
  shouldFailDiagnostics,
  type ReportDiagnosticsOptions,
} from './diagnostics'
export { runMetadataGenerators } from './metadata'
export * from './types'
export * from './runtime'

export async function build(options: CliGlobalOptions = {}): Promise<void> {
  const { buildCommand } = await import('./cli/commands')
  return buildCommand(options)
}

export async function startDevSession(options: CliGlobalOptions = {}): Promise<DevSession> {
  const { startDevSession: start } = await import('./cli/commands')
  return start(options)
}

export async function doctor(options: CliGlobalOptions = {}): Promise<DoctorReport> {
  const { doctorCommand } = await import('./cli/commands')
  return doctorCommand(options)
}
