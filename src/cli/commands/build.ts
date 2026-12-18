import { build as viteBuild } from 'vite'
import { collectEmittedOutputPaths, copyAssets } from '../../assets'
import { clearConsole } from '../../core/console'
import { reportDiagnostics, runDiagnostics, shouldFailDiagnostics } from '../../diagnostics'
import { runMetadataGenerators } from '../../metadata'
import { runTypecheck } from '../../typecheck'
import { createCliContext, type CliGlobalOptions } from '../context'
import { validateBuildOutput } from '../validate'

export async function buildCommand(options: CliGlobalOptions = {}): Promise<void> {
  const { config, viteConfig } = await createCliContext(options, 'build')
  const silent = config.logLevel === 'silent'

  clearConsole(config.clearScreen && !silent)
  const runParallel = config.typecheck.build === 'async' || config.typecheck.build === 'parallel'

  let buildResult: Awaited<ReturnType<typeof viteBuild>>
  if (runParallel) {
    const [diagnostics, , result] = await Promise.all([
      runDiagnostics(config, viteConfig),
      runTypecheck(config),
      viteBuild({ ...viteConfig, ...(silent ? { logLevel: 'silent' as const } : {}) }),
    ])
    reportDiagnostics(diagnostics, { silent })
    if (
      shouldFailDiagnostics(diagnostics, {
        strict: options.strict ?? config.diagnostics.strict,
        failOn: config.diagnostics.failOn,
      })
    ) {
      throw new Error('Diagnostics failed')
    }
    buildResult = result
  } else {
    const diagnostics = await runDiagnostics(config, viteConfig)
    reportDiagnostics(diagnostics, { silent })
    if (
      shouldFailDiagnostics(diagnostics, {
        strict: options.strict ?? config.diagnostics.strict,
        failOn: config.diagnostics.failOn,
      })
    ) {
      throw new Error('Diagnostics failed')
    }
    if (config.typecheck.build !== false) {
      await runTypecheck(config)
    }
    buildResult = await viteBuild({
      ...viteConfig,
      ...(silent ? { logLevel: 'silent' as const } : {}),
    })
  }

  await Promise.all([
    validateBuildOutput(config),
    copyAssets(config, collectEmittedOutputPaths(config, buildResult)),
  ])
  await runMetadataGenerators(config)
}
