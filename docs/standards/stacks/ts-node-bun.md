---
id: "KUCUKS-STACK-TS"
version: "2.0.0"
category: "stack"
status: "active"
profiles: ["S", "M", "L"]
archetypes: ["A", "B", "D", "E", "F"]
tasks: ["code", "full"]
stacks: ["ts-node-bun"]
domains: []
depends_on: ["KUCUKS-ENG"]
legacy_aliases: ["standards/engineering-standard.md"]
---

# Kucuks Stack Standard: TypeScript 6.0+, Node.js 24+ LTS & Bun 1.4+

Document ID: `KUCUKS-STACK-TS` · Version: `2.0.0` · Effective date: `2026-12-31` · Status: active
Canonical source: `kucuks/standards/stacks/ts-node-bun.md` · Depends on: [KUCUKS-ENG 2.0.0](../core/engineering.md)
Config templates (`standards/templates/configs/`): `tsconfig.base.json`, `tsconfig.node.json`, `tsconfig.package.json`, `oxlintrc.json`

## 1. Node.js 24+ LTS, Modern JS ESM (`.mjs`) & Bun 1.4+ Boundary

- **Bun <-> Node Boundary Law:** Bun 1.4+ is the monorepo package manager and local task runner; Node.js 24+ LTS is the production server, npm package, and native TypeScript runtime. **Never leak `Bun.*` APIs into shared `packages/*` libraries**; use Web Standards (`fetch`, `crypto.subtle`, `ReadableStream`, `AbortSignal`) and `node:*` built-ins exclusively.
- **Mandatory ES2023-2025 & Node.js 24+ Primitives:**
  1. **Explicit Resource Management:** Use `using` / `await using` with `DisposableStack` / `AsyncDisposableStack` for deterministic LIFO cleanup of files, sockets, database handles, and locks.
  2. **Immutable Collection Methods:** Prefer `.toSorted()`, `.toReversed()`, and `.with(i, v)` over mutating `.sort()` / `.reverse()`. Use `Object.groupBy()` / `Map.groupBy()`, `Set.prototype.{union,intersection,difference}()`, and `structuredClone()` (`JSON.parse(JSON.stringify())` is forbidden).
  3. **Error Chaining (`Error.cause`):** Always preserve root causes when wrapping errors: `new StorageError('Failed to write receipt', { cause: error })`.
  4. **Context Propagation (`AsyncLocalStorage`):** Carry `requestId`, `tenantId`, and `actorId` via `node:async_hooks` `AsyncLocalStorage` rather than threading trace parameters through every signature.
  5. **Streams & Zero-Dep CLI:** Use `node:stream/promises` `pipeline()` for true backpressure on large transfers; use `node:util` `parseArgs()` in zero-dependency CLI scripts.
  6. **Plain `.mjs` / `.js` Scripts (`ladoc`, `laformatter`, `kucuks/scripts`):** Every uncompiled `.mjs` file starts with `// @ts-check` and documents parameters/returns with JSDoc `@param`/`@returns`/`@typedef`.

```ts
// @ts-check (for plain .mjs files)
import { AsyncLocalStorage } from 'node:async_hooks'
import { setDefaultResultOrder } from 'node:dns'
import { createServer } from 'node:http'

// WHY: Prevents dual-stack Linux containers from stalling 5s on broken IPv6 routes.
setDefaultResultOrder('ipv4first')

export interface RequestTraceContext {
  readonly requestId: string
  readonly startedAtMs: number
}

export const requestContext = new AsyncLocalStorage<RequestTraceContext>()

export interface ManagedPool extends AsyncDisposable {
  ping(): Promise<boolean>
}

export async function runWithManagedResources(
  port: number,
  openPool: () => Promise<ManagedPool>,
): Promise<void> {
  await using resources = new AsyncDisposableStack()
  let pool: ManagedPool
  try {
    pool = resources.use(await openPool())
  } catch (error) {
    throw new Error('Failed to initialize managed resource pool', { cause: error })
  }

  const server = createServer((request, response) => {
    const context: RequestTraceContext = {
      requestId: request.headers['x-request-id']?.toString() ?? crypto.randomUUID(),
      startedAtMs: Date.now(),
    }
    requestContext.run(context, () => {
      void pool
        .ping()
        .then((healthy) => {
          if (response.destroyed || response.headersSent) return
          response.writeHead(healthy ? 200 : 503, {
            'content-type': 'application/json',
            'x-request-id': context.requestId,
          })
          response.end(JSON.stringify({ status: healthy ? 'ok' : 'degraded', requestId: context.requestId }))
        })
        .catch(() => {
          if (response.destroyed || response.headersSent) return
          response.writeHead(503, { 'content-type': 'application/json', 'x-request-id': context.requestId })
          response.end(JSON.stringify({ status: 'unavailable', requestId: context.requestId }))
        })
    })
  })
  server.keepAliveTimeout = 5_000
  server.headersTimeout = 5_000
  server.requestTimeout = 10_000

  resources.defer(async () => {
    server.closeIdleConnections()
    await Promise.race([
      new Promise<void>((resolve) => server.close(() => resolve())),
      new Promise<void>((resolve) => setTimeout(resolve, 10_000).unref()),
    ])
  })

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, '0.0.0.0', () => {
      server.off('error', reject)
      resolve()
    })
  })
}
```

## 2. TypeScript 6.0+ Compiler Profiles & Type Engineering

Select from the five canonical `tsconfig` templates under `standards/templates/configs/`:
- **Bundler Erasable-Strict (`tsconfig.base.json`):** `Vite`/`Rolldown`/`tsup` base (`ES2025`, `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `erasableSyntaxOnly`, `verbatimModuleSyntax`).
- **Node Native TS (`tsconfig.node.json`):** `NodeNext` + `allowImportingTsExtensions` + `noEmit` for Pure Fastify 5 and CLIs.
- **Published Package (`tsconfig.package.json`):** adds `isolatedDeclarations: true`, `declaration: true`, `declarationMap: true` for fast parallel Rolldown/Oxc `.d.ts` emit.
- **Vue (`tsconfig.vue.json`)** and **NestJS Decorators (`tsconfig.nest.json`):** owned by the Vue and Backend stack standards.

### Mandatory TypeScript Idioms

1. Replace `enum` / `const enum` / `namespace` with `as const` tuples plus derived unions (required by `erasableSyntaxOnly: true`).
2. Use `satisfies` to validate config and map shapes while retaining exact literal narrowing.
3. Use `<const T>` and `NoInfer<T>` on generic builders so fallback arguments cannot widen inferred literals.
4. Model permission keys (`` `${Module}.${Action}` ``) and event names with template literal types.
5. Enforce explicit return types on all exported functions and constants in `packages/*` (`isolatedDeclarations: true`).
6. Enforce compile-time immutability (`readonly T[]`, `ReadonlyMap`, `ReadonlySet`), type predicates (`x is T`), assertion functions (`asserts x is T`), branded IDs, and exhaustive `never` checks.

```ts
export const WORKSPACE_STATES = ['active', 'archived', 'locked', 'soft_deleted'] as const
export type WorkspaceState = (typeof WORKSPACE_STATES)[number]

declare const brandSymbol: unique symbol
export type Brand<T, Name extends string> = T & { readonly [brandSymbol]: Name }
export type WorkspaceId = Brand<string, 'WorkspaceId'>

export type PermissionKey<M extends string, A extends string> = `${M}.${A}`
export type WorkspacePermission = PermissionKey<'workspace', 'read' | 'update' | 'archive'>

export const DEFAULT_LIMITS = {
  maxUploadBytes: 50 * 1024 * 1024,
  rateLimitPerMinute: 60,
} as const satisfies Record<string, number>

export function pickAllowedState<const T extends string>(
  allowed: readonly T[],
  candidate: string,
  fallback: NoInfer<T>,
): T {
  return allowed.find((item) => item === candidate) ?? fallback
}

export type Result<T, E extends { readonly code: string }> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E }

export function assertNonEmptyString(value: unknown, fieldName: string): asserts value is string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`Expected non-empty string for ${fieldName}`)
  }
}

export type AccessVerdict =
  | { readonly kind: 'allow' }
  | { readonly kind: 'deny'; readonly code: 'scope_mismatch' | 'workspace_locked' }

export function formatAccessVerdict(verdict: AccessVerdict): string {
  switch (verdict.kind) {
    case 'allow':
      return 'ALLOW'
    case 'deny':
      return `DENY:${verdict.code}`
    default: {
      const unreachable: never = verdict
      throw new Error(`Unhandled AccessVerdict: ${String(unreachable)}`)
    }
  }
}
```

## 3. Blueprint F: Single-Package TS Library / CLI (`vite-link` Model)

```text
<library>/
├── src/
│   ├── index.ts                         # Explicit narrow public API surface
│   ├── types.ts                         # Public contract types
│   ├── core/                            # Runtime-independent core algorithm
│   ├── adapters/                        # Node / Vite / Bun adapters
│   ├── config/                          # Schema-validated config loader
│   └── cli/                             # [CLI only] Thin arg parser (cac / node:util parseArgs)
├── test/
│   ├── unit/
│   └── integration/
├── package.json                         # "type": "module", explicit "exports", "sideEffects": false
├── tsconfig.json
├── tsconfig.build.json
├── tsup.config.ts
├── .oxlintrc.json
└── vitest.config.ts
```

## 4. TSDoc Standard & Node/TS Profiling Playbook

- **TSDoc Rule:** Never repeat TypeScript types in JSDoc; document invariants, `@remarks`, and `@throws`:

```ts
/**
 * Computes a deterministic, driver-independent MongoDB index name.
 *
 * @remarks
 * Truncates the human-readable prefix to 100 chars and appends a 12-char SHA-256
 * digest of canonical keys + behavioral options so index renames never collide.
 *
 * @throws {Error} When `collection` is empty or violates snake_case naming.
 */
export function persistenceIndexName(
  collection: string,
  key: Record<string, unknown>,
  options: object = {},
): string {
  return `${collection}_${Object.keys(key).join('_')}_${Object.keys(options).length}`
}
```

- **Profiling Playbook:** Start with `autocannon`/`oha` and `perf_hooks.monitorEventLoopDelay()`, then deep-profile with `node --cpu-prof`, `--heap-prof`, or `clinic flame`. Target compiled `schema.response`, monomorphic `decorateRequest`, `stream.pipeline()`, bounded LRU caches, and offloading CPU work to `worker_threads` or Rust.

## 5. TypeScript & Node.js Anti-Patterns

| Forbidden Pattern | Risk / Failure Mode |
| --- | --- |
| `enum`, `const enum`, `namespace` | Breaks `erasableSyntaxOnly: true` and Node native TS stripping |
| `as any`, `as unknown as`, unbranded interchangeable `string` IDs | Silent runtime type errors and parameter-swap bugs |
| Exported functions without explicit return types in `packages/*` | Breaks `isolatedDeclarations: true` fast `.d.ts` builds |
| Calling `Bun.*` APIs inside `packages/*` | Crashes Node.js 24 production consumers |
| Unclosed I/O handles, rethrowing without `{ cause }`, in-place `.sort()`/`.reverse()`, `JSON.parse(JSON.stringify())` | FD leaks, lost root stack traces, silent state mutation |
