import { resolve } from 'node:path'
import { mapConcurrent } from '../../core/concurrency'
import { fileExists, readJson, readText } from '../../core/fs'
import { walkSourceFiles } from '../../core/source-walk'
import { getCompilerOptions } from '../../core/tsconfig'
import { wasSourceScanCompleted } from '../../diagnostics/source-rules'
import type { Diagnostic, ResolvedViteLinkConfig, SourceDiagnosticContext } from '../../types'
import { findTypeOnlyInjectionHits } from './injection-ast'
import type { NestTransformOptions } from './typescript-transform'

const shutdownHooksDetectedRoots = new WeakSet<ResolvedViteLinkConfig>()

export function markNestShutdownHooksSeen(config: ResolvedViteLinkConfig): void {
  shutdownHooksDetectedRoots.add(config)
}

export async function runNestConfigDiagnostics(
  config: ResolvedViteLinkConfig,
): Promise<Diagnostic[]> {
  const diagnostics = [...checkNestCompilerOptions(config), ...(await checkNestCliPlugins(config))]
  if (!(await fileExists(config.entry))) return diagnostics

  if (config.diagnostics.strict && !(await projectUsesShutdownHooks(config))) {
    diagnostics.push({
      code: 'NEST_SHUTDOWN_HOOKS_RECOMMENDED',
      severity: 'info',
      file: config.entry,
      message: '`app.enableShutdownHooks()` was not detected.',
      hint: 'Enable shutdown hooks so child-process restarts can close DB connections, queues and sockets cleanly.',
    })
  }
  return diagnostics
}

async function projectUsesShutdownHooks(config: ResolvedViteLinkConfig): Promise<boolean> {
  if (shutdownHooksDetectedRoots.has(config)) return true
  if (wasSourceScanCompleted(config)) return false
  try {
    const entryText = await readText(config.entry)
    if (/enableShutdownHooks\s*\(/.test(entryText)) return true
  } catch {
    // Fall back to scanning the source root if the entry cannot be read directly.
  }

  const files = await walkSourceFiles(config.sourceRoot, resolve(config.root, config.build.outDir))
  let found = false
  await mapConcurrent(files, 16, async (file) => {
    if (found) return
    const text = await readText(file)
    if (text.includes('enableShutdownHooks') && /enableShutdownHooks\s*\(/.test(text)) {
      found = true
    }
  })
  return found
}

export function runNestSourceDiagnostics(context: SourceDiagnosticContext): Diagnostic[] {
  const { file, text, config } = context
  if (
    !shutdownHooksDetectedRoots.has(config) &&
    text.includes('enableShutdownHooks') &&
    /enableShutdownHooks\s*\(/.test(text)
  ) {
    markNestShutdownHooksSeen(config)
  }
  if (!text.includes('@')) return []
  if (!text.includes('\\u') && (!text.includes('type') || !text.includes('constructor'))) return []

  const hits = findTypeOnlyInjectionHits(file, text)
  if (hits.length === 0) return []
  const names = [...new Set(hits.map((hit) => hit.name))].sort()
  const first = hits[0]
  return [
    {
      code: 'NEST_TYPE_ONLY_INJECTION_RISK',
      severity: 'warn',
      file,
      ...(first ? { line: first.line, column: first.column } : {}),
      message: `Constructor injection uses type-only import(s): ${names.join(', ')}.`,
      hint: 'Constructor injection tokens must exist at runtime. Use value imports or explicit `@Inject()` tokens.',
    },
  ]
}

function checkNestCompilerOptions(config: ResolvedViteLinkConfig): Diagnostic[] {
  const options = getCompilerOptions(config.tsconfigRaw)
  const diagnostics: Diagnostic[] = []

  if (options.experimentalDecorators !== true) {
    diagnostics.push({
      code: 'NEST_DECORATORS_DISABLED',
      severity: 'fatal',
      file: config.tsconfig,
      message: '`experimentalDecorators` is not enabled.',
      hint: 'NestJS depends on decorators. Enable `compilerOptions.experimentalDecorators: true`.',
    })
  }
  if (options.emitDecoratorMetadata !== true) {
    diagnostics.push({
      code: 'NEST_METADATA_DISABLED',
      severity: 'fatal',
      file: config.tsconfig,
      message: '`emitDecoratorMetadata` is not enabled.',
      hint: 'Enable it or use explicit `@Inject()` tokens for every dependency.',
    })
  }
  if (options.useDefineForClassFields === true) {
    diagnostics.push({
      code: 'NEST_USE_DEFINE_FOR_CLASS_FIELDS',
      severity: 'warn',
      file: config.tsconfig,
      message:
        '`useDefineForClassFields: true` can break legacy property decorators in NestJS/ORM models.',
      hint: 'Set `compilerOptions.useDefineForClassFields: false` when using legacy decorators.',
    })
  }
  return diagnostics
}

async function checkNestCliPlugins(config: ResolvedViteLinkConfig): Promise<Diagnostic[]> {
  const nestCliPath = resolve(config.root, 'nest-cli.json')
  if (!(await fileExists(nestCliPath))) return []
  const orig = config.originalOptions as NestTransformOptions
  const hasTransformers = Boolean(
    orig.transformers &&
    ((orig.transformers.before?.length ?? 0) > 0 || (orig.transformers.after?.length ?? 0) > 0),
  )
  if (hasTransformers) return []
  try {
    const nestCli = await readJson<{ compilerOptions?: { plugins?: unknown[] } }>(nestCliPath)
    const plugins = nestCli.compilerOptions?.plugins
    if (Array.isArray(plugins) && plugins.length > 0) {
      return [
        {
          code: 'NEST_CLI_PLUGINS_UNCONFIGURED',
          severity: 'warn',
          file: nestCliPath,
          message: `nest-cli.json defines ${plugins.length} Nest CLI compiler plugin(s) that are not configured in vite-link/nest.`,
          hint: 'Pass the corresponding TypeScript transformers via `nest({ transformers: { before: [...] } })` or run metadata generation explicitly.',
        },
      ]
    }
  } catch {
    // Ignore invalid nest-cli.json; it is outside Vite Link's required contract.
  }
  return []
}
