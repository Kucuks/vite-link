import type { UserConfig } from 'vite'
import type { Diagnostic, ResolvedViteLinkConfig } from '../types'
import { runConfigDiagnostics } from './config-rules'
import { markSourceScanComplete, runSourceDiagnostics } from './source-rules'

export async function runDiagnostics(
  config: ResolvedViteLinkConfig,
  viteConfig?: UserConfig,
): Promise<Diagnostic[]> {
  if (!config.diagnostics.enabled) return []

  const coreConfigPromise = runConfigDiagnostics(config, viteConfig)
  const sourceDiagnostics = config.diagnostics.scanSource ? await runSourceDiagnostics(config) : []

  if (config.diagnostics.scanSource) {
    markSourceScanComplete(config)
  }

  const [coreConfigDiagnostics, ...adapterConfigResults] = await Promise.all([
    coreConfigPromise,
    ...config.adapters.map(async (adapter) => adapter.configDiagnostics?.(config) ?? []),
  ])

  const all = [...coreConfigDiagnostics, ...adapterConfigResults.flat(), ...sourceDiagnostics]
  return applyDiagnosticRules(all, config.diagnostics.rules)
}

function applyDiagnosticRules(
  diagnostics: Diagnostic[],
  rules: ResolvedViteLinkConfig['diagnostics']['rules'],
): Diagnostic[] {
  if (Object.keys(rules).length === 0) return diagnostics
  const output: Diagnostic[] = []
  for (const diagnostic of diagnostics) {
    const override = rules[diagnostic.code]
    if (override === 'off') continue
    if (override) {
      output.push({ ...diagnostic, severity: override })
    } else {
      output.push(diagnostic)
    }
  }
  return output
}
