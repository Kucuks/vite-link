import { parseSync } from 'rolldown/utils'
import { transformWithOxc } from 'vite'

type PrimitiveName = 'string' | 'number' | 'boolean' | 'bigint' | 'symbol'

interface TextReplacement {
  start: number
  end: number
  value: string
}

/**
 * Resolve single-file local primitive type aliases on decorated class members/params
 * using Rust Oxc AST so `transformWithOxc` emits accurate `design:type` / `design:paramtypes`
 * metadata even without the TypeScript 5/6 programmatic compiler API (TypeScript 7 ready).
 */
export async function transformDecoratedWithOxcAliases(
  code: string,
  filename: string,
  options: { emitDecoratorMetadata: boolean; sourcemap: boolean; target?: string | string[] },
): Promise<{ code: string; map: unknown }> {
  const rewritten = options.emitDecoratorMetadata
    ? rewriteLocalPrimitiveTypeAliases(code, filename)
    : code

  const result = await transformWithOxc(rewritten, filename, {
    decorator: {
      legacy: true,
      emitDecoratorMetadata: options.emitDecoratorMetadata,
    },
    ...(options.target ? { target: options.target } : {}),
    sourcemap: options.sourcemap,
  })
  return { code: result.code, map: options.sourcemap ? (result.map ?? null) : null }
}

export function rewriteLocalPrimitiveTypeAliases(code: string, filename: string): string {
  const parsed = parseSync(filename, code)
  if (parsed.errors.length > 0) return code

  const program = parsed.program as unknown as { body?: Array<Record<string, unknown>> }
  const aliases = collectLocalPrimitiveAliases(program.body ?? [])
  if (aliases.size === 0) return code

  const replacements: TextReplacement[] = []
  collectDecoratedTypeAnnotationReplacements(program, aliases, replacements)
  if (replacements.length === 0) return code

  replacements.sort((a, b) => b.start - a.start)
  let output = code
  for (const item of replacements) {
    output = `${output.slice(0, item.start)}${item.value}${output.slice(item.end)}`
  }
  return output
}

function collectLocalPrimitiveAliases(
  statements: Array<Record<string, unknown>>,
): Map<string, PrimitiveName> {
  const rawAliases = new Map<string, Record<string, unknown>>()
  for (const statement of statements) {
    const decl =
      statement.type === 'ExportNamedDeclaration'
        ? (statement.declaration as Record<string, unknown> | undefined)
        : statement
    if (!decl || decl.type !== 'TSTypeAliasDeclaration') continue
    const id = decl.id as { name?: string } | undefined
    const annotation = decl.typeAnnotation as Record<string, unknown> | undefined
    if (id?.name && annotation) rawAliases.set(id.name, annotation)
  }

  const resolved = new Map<string, PrimitiveName>()
  const resolveNode = (
    node: Record<string, unknown> | undefined,
    visiting: Set<string>,
  ): PrimitiveName | undefined => {
    if (!node) return undefined
    switch (node.type) {
      case 'TSStringKeyword':
        return 'string'
      case 'TSNumberKeyword':
        return 'number'
      case 'TSBooleanKeyword':
        return 'boolean'
      case 'TSBigIntKeyword':
        return 'bigint'
      case 'TSSymbolKeyword':
        return 'symbol'
      case 'TSTemplateLiteralType':
        return 'string'
      case 'TSLiteralType': {
        const literal = node.literal as { type?: string; value?: unknown } | undefined
        if (!literal) return undefined
        if (typeof literal.value === 'string') return 'string'
        if (typeof literal.value === 'number') return 'number'
        if (typeof literal.value === 'boolean') return 'boolean'
        if (literal.type === 'UnaryExpression') return 'number'
        return undefined
      }
      case 'TSParenthesizedType':
        return resolveNode(node.typeAnnotation as Record<string, unknown> | undefined, visiting)
      case 'TSUnionType': {
        const types = (node.types as Array<Record<string, unknown>> | undefined) ?? []
        const nonNullish = types.filter(
          (item) => item.type !== 'TSNullKeyword' && item.type !== 'TSUndefinedKeyword',
        )
        if (nonNullish.length === 0) return undefined
        let common: PrimitiveName | undefined
        for (const item of nonNullish) {
          const kind = resolveNode(item, visiting)
          if (!kind) return undefined
          if (common && common !== kind) return undefined
          common = kind
        }
        return common
      }
      case 'TSTypeReference': {
        const typeName = node.typeName as { type?: string; name?: string } | undefined
        if (typeName?.type !== 'Identifier' || !typeName.name) return undefined
        if (visiting.has(typeName.name)) return undefined
        const target = rawAliases.get(typeName.name)
        if (!target) return undefined
        visiting.add(typeName.name)
        const result = resolveNode(target, visiting)
        visiting.delete(typeName.name)
        return result
      }
      default:
        return undefined
    }
  }

  for (const [name, node] of rawAliases.entries()) {
    const kind = resolveNode(node, new Set([name]))
    if (kind) resolved.set(name, kind)
  }
  return resolved
}

function collectDecoratedTypeAnnotationReplacements(
  node: unknown,
  aliases: Map<string, PrimitiveName>,
  out: TextReplacement[],
): void {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) {
    for (const item of node) collectDecoratedTypeAnnotationReplacements(item, aliases, out)
    return
  }
  const record = node as Record<string, unknown>
  const decorators = Array.isArray(record.decorators) ? record.decorators : []

  if (
    (record.type === 'PropertyDefinition' || record.type === 'AccessorProperty') &&
    decorators.length > 0
  ) {
    maybeRecordReplacement(
      record.typeAnnotation as Record<string, unknown> | undefined,
      aliases,
      out,
    )
  } else if (record.type === 'ClassDeclaration' || record.type === 'ClassExpression') {
    collectClassMemberReplacements(record, decorators.length > 0, aliases, out)
    return
  }

  for (const value of Object.values(record)) {
    if (value && typeof value === 'object') {
      collectDecoratedTypeAnnotationReplacements(value, aliases, out)
    }
  }
}

function collectClassMemberReplacements(
  classNode: Record<string, unknown>,
  classHasDecorators: boolean,
  aliases: Map<string, PrimitiveName>,
  out: TextReplacement[],
): void {
  const body = classNode.body as { body?: Array<Record<string, unknown>> } | undefined
  for (const member of body?.body ?? []) {
    if (member.type === 'MethodDefinition') {
      const memberDecorators = Array.isArray(member.decorators) ? member.decorators : []
      if (memberDecorators.length > 0 || (member.kind === 'constructor' && classHasDecorators)) {
        collectMethodParamReplacements(member, aliases, out)
      }
    }
    collectDecoratedTypeAnnotationReplacements(member, aliases, out)
  }
}

function collectMethodParamReplacements(
  member: Record<string, unknown>,
  aliases: Map<string, PrimitiveName>,
  out: TextReplacement[],
): void {
  const fn = member.value as { params?: Array<Record<string, unknown>> } | undefined
  for (const param of fn?.params ?? []) {
    const target =
      param.type === 'TSParameterProperty'
        ? (param.parameter as Record<string, unknown> | undefined)
        : param
    const ident =
      target?.type === 'AssignmentPattern'
        ? (target.left as Record<string, unknown> | undefined)
        : target
    maybeRecordReplacement(
      ident?.typeAnnotation as Record<string, unknown> | undefined,
      aliases,
      out,
    )
  }
}

function maybeRecordReplacement(
  annotationWrapper: Record<string, unknown> | undefined,
  aliases: Map<string, PrimitiveName>,
  out: TextReplacement[],
): void {
  const typeNode =
    annotationWrapper?.type === 'TSTypeAnnotation'
      ? (annotationWrapper.typeAnnotation as Record<string, unknown> | undefined)
      : annotationWrapper
  if (!typeNode || typeNode.type !== 'TSTypeReference') return
  const typeName = typeNode.typeName as { type?: string; name?: string } | undefined
  if (typeName?.type !== 'Identifier' || !typeName.name) return
  const primitive = aliases.get(typeName.name)
  if (!primitive) return
  if (typeof typeNode.start === 'number' && typeof typeNode.end === 'number') {
    out.push({ start: typeNode.start, end: typeNode.end, value: primitive })
  }
}
