import pc from 'picocolors'
import type { Diagnostic, DiagnosticReportFormat, DiagnosticSeverity } from '../types'

const ORDER: Record<DiagnosticSeverity, number> = {
  info: 0,
  warn: 1,
  error: 2,
  fatal: 3,
}

export interface ReportDiagnosticsOptions {
  format?: DiagnosticReportFormat
  silent?: boolean
}

export function formatDiagnostics(
  diagnostics: Diagnostic[],
  format: DiagnosticReportFormat = 'text',
): string {
  if (format === 'json') {
    return JSON.stringify(
      {
        clean: diagnostics.length === 0,
        counts: countBySeverity(diagnostics),
        diagnostics,
      },
      null,
      2,
    )
  }

  if (format === 'sarif') {
    return JSON.stringify(toSarifLog(diagnostics), null, 2)
  }

  if (diagnostics.length === 0) {
    return pc.green('[vite-link] diagnostics clean')
  }

  const lines: string[] = [pc.bold('\nVite Link Diagnostics\n')]
  for (const diagnostic of diagnostics) {
    const label = colorSeverity(diagnostic.severity, diagnostic.severity.toUpperCase())
    lines.push(`${label} ${pc.bold(diagnostic.code)} ${diagnostic.message}`)
    if (diagnostic.file) {
      const colSuffix = typeof diagnostic.column === 'number' ? `:${diagnostic.column}` : ''
      const location =
        typeof diagnostic.line === 'number'
          ? `${diagnostic.file}:${diagnostic.line}${colSuffix}`
          : diagnostic.file
      lines.push(`  ${pc.dim(location)}`)
    }
    if (diagnostic.hint) lines.push(`  ${pc.dim(`hint: ${diagnostic.hint}`)}`)
  }
  const counts = countBySeverity(diagnostics)
  const summary = (['fatal', 'error', 'warn', 'info'] as const)
    .filter((level) => counts[level] > 0)
    .map((level) => `${counts[level]} ${level}`)
    .join(', ')
  lines.push(`\n${pc.dim(`[vite-link] ${diagnostics.length} diagnostic(s): ${summary}`)}\n`)
  return lines.join('\n')
}

export function reportDiagnostics(
  diagnostics: Diagnostic[],
  options: ReportDiagnosticsOptions = {},
): void {
  if (options.silent) return
  const format = options.format ?? 'text'
  const output = formatDiagnostics(diagnostics, format)
  if (format === 'json' || format === 'sarif') {
    console.log(output)
    return
  }
  const hasErrors = diagnostics.some(
    (item) => item.severity === 'error' || item.severity === 'fatal',
  )
  if (hasErrors) console.error(output)
  else console.log(output)
}

export function shouldFailDiagnostics(
  diagnostics: Diagnostic[],
  options: { strict: boolean; failOn: DiagnosticSeverity },
): boolean {
  if (!options.strict) return diagnostics.some((item) => item.severity === 'fatal')
  const threshold = ORDER[options.failOn]
  return diagnostics.some((item) => ORDER[item.severity] >= threshold)
}

function countBySeverity(diagnostics: Diagnostic[]): Record<DiagnosticSeverity, number> {
  const counts: Record<DiagnosticSeverity, number> = { info: 0, warn: 0, error: 0, fatal: 0 }
  for (const item of diagnostics) counts[item.severity] += 1
  return counts
}

function toSarifLog(diagnostics: Diagnostic[]) {
  const rulesMap = new Map<string, { id: string; shortDescription: { text: string } }>()
  for (const item of diagnostics) {
    if (!rulesMap.has(item.code)) {
      rulesMap.set(item.code, {
        id: item.code,
        shortDescription: { text: item.hint ?? item.message },
      })
    }
  }
  return {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    version: '2.1.0',
    runs: [
      {
        tool: {
          driver: {
            name: 'vite-link',
            rules: [...rulesMap.values()],
          },
        },
        results: diagnostics.map((item) => ({
          ruleId: item.code,
          level:
            item.severity === 'fatal' || item.severity === 'error'
              ? 'error'
              : item.severity === 'warn'
                ? 'warning'
                : 'note',
          message: {
            text: item.hint ? `${item.message} (${item.hint})` : item.message,
          },
          ...(item.file
            ? {
                locations: [
                  {
                    physicalLocation: {
                      artifactLocation: { uri: item.file.replaceAll('\\', '/') },
                      ...(typeof item.line === 'number'
                        ? {
                            region: {
                              startLine: item.line,
                              ...(typeof item.column === 'number'
                                ? { startColumn: item.column }
                                : {}),
                              ...(typeof item.endLine === 'number'
                                ? { endLine: item.endLine }
                                : {}),
                            },
                          }
                        : {}),
                    },
                  },
                ],
              }
            : {}),
        })),
      },
    ],
  }
}

function colorSeverity(severity: DiagnosticSeverity, text: string): string {
  if (severity === 'fatal') return pc.bgRed(pc.white(` ${text} `))
  if (severity === 'error') return pc.red(text)
  if (severity === 'warn') return pc.yellow(text)
  return pc.cyan(text)
}
