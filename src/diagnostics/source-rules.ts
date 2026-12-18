import { createRequire } from 'node:module'
import { availableParallelism } from 'node:os'
import { resolve } from 'node:path'
import { parseSync } from 'rolldown/utils'
import type ts from 'typescript'
import { mapConcurrent } from '../core/concurrency'
import { readText } from '../core/fs'
import { offsetToLineCol } from '../core/source-location'
import { walkSourceFiles } from '../core/source-walk'
import type { Diagnostic, ResolvedViteLinkConfig, SourceDiagnosticContext } from '../types'

const sourceScanCompletedConfigs = new WeakSet<ResolvedViteLinkConfig>()

export function markSourceScanComplete(config: ResolvedViteLinkConfig): void {
  sourceScanCompletedConfigs.add(config)
}

export function wasSourceScanCompleted(config: ResolvedViteLinkConfig): boolean {
  return sourceScanCompletedConfigs.has(config)
}

let cachedTsModule: typeof ts | undefined

function loadTypeScriptSync(root: string): typeof ts {
  if (!cachedTsModule) {
    for (const anchor of [resolve(root, 'package.json'), resolve(process.cwd(), 'package.json')]) {
      try {
        const req = createRequire(anchor)
        cachedTsModule = req('typescript') as typeof ts
        break
      } catch {
        // Try next resolution anchor.
      }
    }
    if (!cachedTsModule) {
      throw new Error('Failed to load TypeScript compiler API for source diagnostics')
    }
  }
  return cachedTsModule
}

export async function runSourceDiagnostics(config: ResolvedViteLinkConfig): Promise<Diagnostic[]> {
  const files = await walkSourceFiles(config.sourceRoot, resolve(config.root, config.build.outDir))

  const concurrency = getDiagnosticReadConcurrency()
  const results = await mapConcurrent(files, concurrency, async (file) => {
    const context = await createSourceDiagnosticContext(config, file)
    const adapterResults = await Promise.all(
      config.adapters.map(async (adapter) => adapter.sourceDiagnostics?.(context) ?? []),
    )
    return [...runCoreSourceDiagnostics(context), ...adapterResults.flat()]
  })
  return results.flat()
}

async function createSourceDiagnosticContext(
  config: ResolvedViteLinkConfig,
  file: string,
): Promise<SourceDiagnosticContext> {
  const text = await readText(file)
  let sourceFile: ts.SourceFile | undefined
  return {
    config,
    file,
    text,
    get sourceFile() {
      if (!sourceFile) {
        const tsApi = loadTypeScriptSync(config.root)
        sourceFile = tsApi.createSourceFile(file, text, tsApi.ScriptTarget.Latest, true)
      }
      return sourceFile
    },
    set sourceFile(value: ts.SourceFile) {
      sourceFile = value
    },
  }
}

function runCoreSourceDiagnostics(context: SourceDiagnosticContext): Diagnostic[] {
  const { file, text } = context
  const diagnostics: Diagnostic[] = []

  const checkEntities = text.includes('entities') && text.includes('*.entity')
  const checkMigrations = text.includes('migrations') && text.includes('**')
  const checkDynamic = mayHaveDynamicImport(text)

  if (!checkEntities && !checkMigrations && !checkDynamic) return diagnostics

  const parsed = parseSync(file, text)
  if (parsed.errors.length > 0) {
    if (
      checkDynamic &&
      text.includes('\\u') &&
      hasTsNonLiteralDynamicImport(context.config.root, context.sourceFile)
    ) {
      diagnostics.push({
        code: 'DYNAMIC_IMPORT_NON_LITERAL',
        severity: 'warn',
        file,
        message: 'Dynamic import with non-literal specifier detected.',
        hint: 'Bundlers cannot discover arbitrary runtime module paths. Use explicit imports or a manifest.',
      })
    }
    return diagnostics
  }
  const program = parsed.program as unknown as Record<string, unknown>

  if (checkEntities) {
    const offset = findOrmGlobPropertyOffset(program, 'entities', /\.entity/)
    if (offset !== undefined) {
      diagnostics.push({
        code: 'ORM_ENTITY_GLOB',
        severity: 'error',
        file,
        ...offsetToLineCol(text, offset),
        message: 'ORM entity glob pattern detected.',
        hint: 'Bundled output may not contain physical entity files. Prefer explicit entity class references or a manifest strategy.',
      })
    }
  }
  if (checkMigrations) {
    const offset = findOrmGlobPropertyOffset(program, 'migrations', /\*\*/)
    if (offset !== undefined) {
      diagnostics.push({
        code: 'ORM_MIGRATION_GLOB',
        severity: 'warn',
        file,
        ...offsetToLineCol(text, offset),
        message: 'Migration glob pattern detected.',
        hint: 'Copy migrations as assets or build migrations separately.',
      })
    }
  }
  if (checkDynamic) {
    const offset = findNonLiteralDynamicImportOffset(program)
    if (offset !== undefined) {
      diagnostics.push({
        code: 'DYNAMIC_IMPORT_NON_LITERAL',
        severity: 'warn',
        file,
        ...offsetToLineCol(text, offset),
        message: 'Dynamic import with non-literal specifier detected.',
        hint: 'Bundlers cannot discover arbitrary runtime module paths. Use explicit imports or a manifest.',
      })
    }
  }

  return diagnostics
}

function hasTsNonLiteralDynamicImport(root: string, source: ts.SourceFile): boolean {
  const tsApi = loadTypeScriptSync(root)
  let found = false
  const visit = (node: ts.Node): void => {
    if (found) return
    if (tsApi.isCallExpression(node) && node.expression.kind === tsApi.SyntaxKind.ImportKeyword) {
      const [specifier] = node.arguments
      found = !specifier || !tsApi.isStringLiteralLike(specifier)
      return
    }
    tsApi.forEachChild(node, visit)
  }
  visit(source)
  return found
}

function mayHaveDynamicImport(text: string): boolean {
  if (text.includes('import(')) return true
  if (text.includes('\\u')) return true
  if (!text.includes('import')) return false
  return /\bimport\s*(?:\(|\/[/*])/.test(text)
}

function findNonLiteralDynamicImportOffset(root: Record<string, unknown>): number | undefined {
  let found: number | undefined
  const visit = (node: unknown): void => {
    if (found !== undefined || !node || typeof node !== 'object') return
    if (Array.isArray(node)) {
      for (const item of node) visit(item)
      return
    }
    const record = node as Record<string, unknown>
    if (record.type === 'ImportExpression') {
      const source = record.source as Record<string, unknown> | undefined
      if (!isStaticStringNode(source)) {
        found = typeof record.start === 'number' ? record.start : 0
        return
      }
    }
    for (const value of Object.values(record)) {
      if (value && typeof value === 'object') visit(value)
    }
  }
  visit(root)
  return found
}

function isStaticStringNode(node: Record<string, unknown> | undefined): boolean {
  if (!node) return false
  if (node.type === 'Literal' && typeof node.value === 'string') return true
  if (node.type === 'TemplateLiteral') {
    const expressions = node.expressions as unknown[] | undefined
    return !expressions || expressions.length === 0
  }
  return false
}

function findOrmGlobPropertyOffset(
  root: Record<string, unknown>,
  propertyName: string,
  pattern: RegExp,
): number | undefined {
  let found: number | undefined
  const visit = (node: unknown): void => {
    if (found !== undefined || !node || typeof node !== 'object') return
    if (Array.isArray(node)) {
      for (const item of node) visit(item)
      return
    }
    const record = node as Record<string, unknown>
    if (record.type === 'Property' || record.type === 'ObjectProperty') {
      const key = record.key as { type?: string; name?: string; value?: unknown } | undefined
      const keyName =
        key?.type === 'Identifier'
          ? key.name
          : key?.type === 'Literal' && typeof key.value === 'string'
            ? key.value
            : undefined
      if (keyName === propertyName) {
        const value = record.value as { type?: string; elements?: unknown[] } | undefined
        if (value?.type === 'ArrayExpression' && Array.isArray(value.elements)) {
          const hasGlob = value.elements.some((element) => containsGlobString(element, pattern))
          if (hasGlob) {
            found = typeof record.start === 'number' ? record.start : 0
            return
          }
        }
      }
    }
    for (const value of Object.values(record)) {
      if (value && typeof value === 'object') visit(value)
    }
  }
  visit(root)
  return found
}

function containsGlobString(node: unknown, pattern: RegExp): boolean {
  if (!node || typeof node !== 'object') return false
  if (Array.isArray(node)) return node.some((item) => containsGlobString(item, pattern))
  const record = node as Record<string, unknown>
  if (record.type === 'Literal' && typeof record.value === 'string') {
    return record.value.includes('**') && pattern.test(record.value)
  }
  if (record.type === 'TemplateElement') {
    const raw = (record.value as { raw?: string } | undefined)?.raw ?? ''
    return raw.includes('**') && pattern.test(raw)
  }
  return Object.values(record).some(
    (value) => value && typeof value === 'object' && containsGlobString(value, pattern),
  )
}

function getDiagnosticReadConcurrency(): number {
  const parallelism = typeof availableParallelism === 'function' ? availableParallelism() : 4
  return Math.min(64, Math.max(16, parallelism * 4))
}
