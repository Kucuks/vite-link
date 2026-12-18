import { parseSync } from 'rolldown/utils'
import { offsetToLineCol } from '../../core/source-location'

export interface InjectionHit {
  name: string
  line: number
  column: number
}

const NEST_INJECTION_DECORATORS = new Set([
  'Catch',
  'CommandHandler',
  'Controller',
  'EventsHandler',
  'Injectable',
  'Module',
  'Processor',
  'QueryHandler',
  'Resolver',
  'Scalar',
  'WebSocketGateway',
])

export function findTypeOnlyInjectionHits(file: string, text: string): InjectionHit[] {
  const parsed = parseSync(file, text)
  if (parsed.errors.length > 0) return []
  const program = parsed.program as unknown as { body?: Array<Record<string, unknown>> }
  const imports = collectOxcImportNames(program.body ?? [])
  if (imports.typeOnly.size === 0) return []

  const hits: InjectionHit[] = []
  const visit = (node: unknown): void => {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) {
      for (const item of node) visit(item)
      return
    }
    const record = node as Record<string, unknown>
    if (
      (record.type === 'ClassDeclaration' || record.type === 'ClassExpression') &&
      isNestInjectionClass(record)
    ) {
      collectConstructorHits(record, imports, text, hits)
      return
    }
    for (const value of Object.values(record)) {
      if (value && typeof value === 'object') visit(value)
    }
  }

  visit(program)
  return hits
}

function collectConstructorHits(
  classNode: Record<string, unknown>,
  imports: { typeOnly: Set<string>; value: Set<string> },
  text: string,
  hits: InjectionHit[],
): void {
  const body = classNode.body as { body?: Array<Record<string, unknown>> } | undefined
  for (const member of body?.body ?? []) {
    if (member.type !== 'MethodDefinition' || member.kind !== 'constructor') continue
    const fn = member.value as { params?: Array<Record<string, unknown>> } | undefined
    for (const param of fn?.params ?? []) {
      if (hasInjectDecorator(param)) continue
      const target =
        param.type === 'TSParameterProperty'
          ? (param.parameter as Record<string, unknown> | undefined)
          : param
      const ident =
        target?.type === 'AssignmentPattern'
          ? (target.left as Record<string, unknown> | undefined)
          : target
      const rootType = extractRuntimeTypeReference(
        ident?.typeAnnotation as Record<string, unknown> | undefined,
      )
      if (rootType && imports.typeOnly.has(rootType.name) && !imports.value.has(rootType.name)) {
        hits.push({ name: rootType.name, ...offsetToLineCol(text, rootType.offset) })
      }
    }
  }
}

function isNestInjectionClass(node: Record<string, unknown>): boolean {
  const decorators = Array.isArray(node.decorators) ? node.decorators : []
  return decorators.some((decorator) => {
    const expr = (decorator as { expression?: Record<string, unknown> }).expression
    const callee =
      expr?.type === 'CallExpression' ? (expr.callee as Record<string, unknown> | undefined) : expr
    const name =
      callee?.type === 'Identifier'
        ? (callee.name as string)
        : callee?.type === 'MemberExpression'
          ? (callee.property as { name?: string } | undefined)?.name
          : undefined
    return name ? NEST_INJECTION_DECORATORS.has(name) : false
  })
}

function collectOxcImportNames(statements: Array<Record<string, unknown>>): {
  typeOnly: Set<string>
  value: Set<string>
} {
  const typeOnly = new Set<string>()
  const value = new Set<string>()
  const add = (name: string, isTypeOnly: boolean) => (isTypeOnly ? typeOnly : value).add(name)

  for (const stmt of statements) {
    if (stmt.type !== 'ImportDeclaration') continue
    const declTypeOnly = stmt.importKind === 'type'
    const specifiers = (stmt.specifiers as Array<Record<string, unknown>> | undefined) ?? []
    for (const spec of specifiers) {
      const local = (spec.local as { name?: string } | undefined)?.name
      if (!local) continue
      add(local, declTypeOnly || spec.importKind === 'type')
    }
  }
  return { typeOnly, value }
}

function extractRuntimeTypeReference(
  annotationWrapper: Record<string, unknown> | undefined,
): { name: string; offset: number } | undefined {
  const typeNode =
    annotationWrapper?.type === 'TSTypeAnnotation'
      ? (annotationWrapper.typeAnnotation as Record<string, unknown> | undefined)
      : annotationWrapper
  if (!typeNode) return undefined
  if (typeNode.type === 'TSParenthesizedType') {
    return extractRuntimeTypeReference(
      typeNode.typeAnnotation as Record<string, unknown> | undefined,
    )
  }
  if (typeNode.type !== 'TSTypeReference') return undefined
  const name = getRootIdentifierName(typeNode.typeName as Record<string, unknown> | undefined)
  if (!name) return undefined
  return { name, offset: typeof typeNode.start === 'number' ? typeNode.start : 0 }
}

function getRootIdentifierName(node: Record<string, unknown> | undefined): string | undefined {
  if (!node) return undefined
  if (node.type === 'Identifier') return node.name as string
  if (node.type === 'TSQualifiedName') {
    return getRootIdentifierName(node.left as Record<string, unknown> | undefined)
  }
  return undefined
}

function hasInjectDecorator(param: Record<string, unknown>): boolean {
  const decorators = Array.isArray(param.decorators) ? param.decorators : []
  return decorators.some((decorator) =>
    isInjectExpression((decorator as { expression?: Record<string, unknown> }).expression),
  )
}

function isInjectExpression(expr: Record<string, unknown> | undefined): boolean {
  if (!expr) return false
  if (expr.type === 'Identifier') return String(expr.name ?? '').startsWith('Inject')
  if (expr.type === 'CallExpression') {
    return isInjectExpression(expr.callee as Record<string, unknown> | undefined)
  }
  if (expr.type === 'MemberExpression') {
    return String((expr.property as { name?: string } | undefined)?.name ?? '').startsWith('Inject')
  }
  return false
}
