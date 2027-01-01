---
id: "KUCUKS-ENG"
version: "2.0.0"
category: "core"
status: "active"
profiles: ["S", "M", "L"]
archetypes: ["A", "B", "C", "D", "E", "F"]
tasks: ["code", "full"]
stacks: []
domains: []
depends_on: ["KUCUKS-GOV", "KUCUKS-ARCH"]
legacy_aliases: ["standards/engineering-standard.md"]
---

# Kucuks Core Engineering, Naming, Config & Resilience Standard

Document ID: `KUCUKS-ENG` · Version: `2.0.0` · Effective date: `2026-12-31` · Status: active
Canonical source: `kucuks/standards/core/engineering.md` · Depends on: [KUCUKS-GOV 2.0.0](governance.md), [KUCUKS-ARCH 2.0.0](architecture-selection.md)

This core standard defines language-independent engineering laws shared by every Kucuks codebase: polyglot naming, cross-boundary error envelopes, fail-fast configuration, network resilience and outbox reliability, AI-native determinism, CI gate sequencing, and the 15-point pre-flight checklist. Language-specific idioms live under `standards/stacks/`; cross-cutting security, contract, and observability standards live under `standards/domains/`.

## 1. Polyglot Naming Constitution

### Universal Case Matrix

| Construct / Symbol | TS / JS / Vue | Rust (RFC 430) | Python 3.13+ | MongoDB / SQLite | CSS / SCSS | PowerShell / Bash | C / C-ABI |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Package / Crate / Repo** | `kebab-case` | `kebab-case` | Dist: `kebab-case`, Mod: `snake_case` | - | `kebab-case` | `kebab-case` | `kebab-case` |
| **Source File** | `kebab-case.ts` / `PascalCase.vue` (>= 2 words) / `use-kebab.ts` | `snake_case.rs` | `snake_case.py` | Migration: `0001_slug.sql` | `kebab-case.scss` | PS: `Verb-Noun.ps1` / Bash: `kebab-case.sh` | `snake_case.h/.c` |
| **Type / Class / Struct** | `PascalCase` (no `I` prefix) | `PascalCase` (`HttpClient`) | `PascalCase` (ML: `RMSNorm`) | Model: `PascalCase` (singular) | - | PS: `PascalCase` | `OrgTypeName` / `org_name_t` |
| **Function / Variable** | `camelCase` (`useCamelCase`) | `snake_case` | `snake_case` | - | Token: `--lx-color-surface` | PS: `Verb-Noun`, `$camelCase` / Bash: `snake_case` | `org_mod_verb_noun` |
| **Constant / Error Code / Env** | Const: `SCREAMING_SNAKE`; Code: `'snake_case'` | Const: `SCREAMING_SNAKE`; Variant: `PascalCase`; Code: `"snake_case"` | `SCREAMING_SNAKE` (`StrEnum`: `"snake_case"`) | - | - | Env: `SCREAMING_SNAKE`; CLI: `--kebab-case` | `ORG_*` |
| **Table / Collection / Index / Event** | Event: `<domain>.<entity>.<past>` | - | - | Mongo: `COLLECTIONS`, `camelCase`, `persistenceIndexName`; SQLite: `snake_case`, `idx_*`/`uq_*` | i18n: `<domain>.<view>.<key>` | Git: `feat/scope-slug`, Conventional Commits | Log: `snake_case` |

### Binding Naming & Semantic Laws

1. **Zero `I`-Prefix Interfaces (TS):** `IUser`, `IHandler`, `IWorkspaceService` are forbidden in new code. Name the role directly (`WorkspaceRepository`, `ApiEnvelope<T>`).
2. **Exact Singular/Plural Parity:** `workspace.controller.ts` exports `WorkspaceController`; `workspace.service.ts` exports `WorkspaceService`. Never mismatch singular filenames with plural classes.
3. **Composable File vs Symbol Casing:** Composable filenames are always `kebab-case` (`use-roles.ts`, `use-windows-tunnel.ts`); exported functions are `camelCase` (`useRoles`, `useWindowsTunnel`).
4. **Wire Casing Law:** Web/HTTP/Tauri IPC (TS <-> Vue <-> NestJS/Fastify <-> Tauri) uses **`camelCase`** (Rust: `#[serde(rename_all = "camelCase", deny_unknown_fields)]`). Polyglot ML, data, Arrow, CLI, SQLite, and Python<->Rust (`LIM`) payloads use **`snake_case`**. Translate strictly at boundary adapters.
5. **Multi-Word Vue SFCs:** Outside file-based Nuxt `pages/`, every Vue SFC uses `>= 2` words in `PascalCase.vue` (`RoleListPage.vue`, `RoleEditPage.vue`; `Index.vue` and `Edit.vue` are forbidden).
6. **Positive Booleans:** Always use positive polarity with `is`/`has`/`can`/`should` (`isEnabled`, `canDelete`; `isNotDisabled` is forbidden).
7. **Abbreviation Allowlist & Banlist:**
   - **Allowed:** `id`, `url`, `uri`, `http`, `db`, `sql`, `ms`, `io`, `ui`, `api`, `dto`, `ipc`, `rtc`, `tls`, `jwt`, `mfa`, `sso`, `oidc`, `rbac`, `cli`, `fs`, `os`, `cpu`, `gpu`, `eof`, `ttl`, `min`, `max`, `avg`, `p95`, `p99`.
   - **Forbidden:** `usr`, `mgr`, `val`, `tmp`, `chk`, `proc`, `btn`, `cfg`, `ctx` (use `context`), `res`/`req` (use `request`/`response` outside 2-line HTTP callbacks), `err` (use `error`), `cb` (use `onComplete`).
8. **Zero Version, Ticket, or Sprint Suffixes:** Active source paths and symbols must never carry `-v2`, `_new`, `_final`, `r505-`, or `p01_`.
9. **Canonical Verb Vocabulary & Physical Units:**
   - Verbs: `compute*`/`normalize*`/`parse*` (pure, zero I/O), `build*`/`create*`, `find*` (returns `null`/`None`), `get*` (throws/errors if absent), `list*` (always returns a collection), `load*`/`save*`/`fetch*` (I/O), `verify*`/`assert*` (fail-closed), `apply*`/`update*`, `is*`/`has*`/`can*`.
   - Physical units are mandatory suffixes on quantities: `timeoutMs`/`timeout_ms`, `ttlSeconds`/`ttl_s`, `quotaBytes`/`quota_bytes`, `sampleRateHz`, `retryCount`, `errorRatio`.
10. **Canonical Domain English:** All internal code identifiers (`src/`, `packages/`, `crates/`, `lim_*`, schemas, error codes) use canonical domain English.

## 2. Cross-Boundary Error Envelope & Unbundled Source Discipline

| Boundary | Internal Error Source | External Contract | Secret & Stack-Trace Rule |
| --- | --- | --- | --- |
| **HTTP (NestJS / Fastify)** | Typed `DomainError` / `Result::Err` | `{ code: 'snake_case', message, requestId }` (or RFC 9457 Problem Details) + exact HTTP status | Never return raw `stack`, SQL/Mongo internals, or host paths in production |
| **Tauri 2 IPC (Rust -> Vue)** | `thiserror` enum (`err.code()`) | `#[derive(Serialize)] struct IpcError { code: &'static str, message: String }` | Never leak `rusqlite` or OS raw error strings to UI; log via `tracing` |
| **Python CLI / MCP / API** | Domain exception (`raise ... from exc`) | Structured JSON error envelope + deterministic non-zero exit code | Never print passwords, tokens, or OAuth credentials to `stderr` or logs |

- **Unbundled Source Discipline:** Maintain readable, unbundled source code under `src/`. Never manually edit compiled bundles (`dist/`, `.cjs`) or commit generated bundles as editable source.
- **Typed HTTP Client & Structured Logs:** Client apps route HTTP calls through centralized typed clients (`laxios`, governed under `domains/contracts-wire-ipc.md`) rather than scattered raw `fetch`/`axios`. Structured JSON logging and secret redaction are governed under `domains/observability-incidents.md`. Full stack/domain routing: [standards/INDEX.md](../INDEX.md).

## 3. Fail-Fast Configuration & Secret Isolation

1. **Single Fail-Fast Config Owner:** Reading `process.env.FOO`, `os.environ["FOO"]`, or `std::env::var("FOO")` directly inside business modules is forbidden. Parse and validate all environment inputs once at process startup in a single typed `config/env` schema (TypeBox, Zod, Pydantic v2, or `serde`), freeze the resulting config object, and inject it via DI. Missing or malformed required keys abort startup before binding any listening socket.
2. **Secret Isolation:** Keep `.env.example` synced with the active schema with zero live values. Never store secrets in client-bundle-prefixed variables (`VITE_*`, `PUBLIC_*`). Never pass secrets in CLI `argv`, Git-tracked files, logs, or crash dumps.

## 4. Network Resilience, Idempotency & Transactional Outbox

1. **Bounded External I/O:** Every outbound network or storage call carries explicit connect and request timeouts plus an `AbortSignal` / `CancellationToken`. Unbounded `Promise.all(10_000 items)` is forbidden; bound fan-out concurrency with a semaphore or worker pool.
2. **Retry Law:** Retry strictly transient faults (`429`, `502`/`503`/`504`, transport reset) and strictly on idempotent operations using bounded exponential backoff with full jitter (`<= 3-5` attempts). Never retry `400`, `401`, `403`, `404`, or `422`.
3. **Idempotency-Key & Transactional Outbox:** Deduplicate side-effecting mutations (payments, invites, resource creation, webhooks, emails) with client `Idempotency-Key` persistence. Whenever a mutation must both commit DB state and emit an email, webhook, or queue job, write to an **Outbox** table/collection inside the same database transaction and dispatch asynchronously via a worker.

## 5. AI-Native Determinism (Human + Agent Codebase Ergonomics)

Every Kucuks repository enforces four mechanical traits so humans and AI coding agents work with zero hallucination and zero silent regressions:

1. **Zero Hidden Magic:** Explicit imports only (`unplugin-auto-import` banned), explicit exported return types (`isolatedDeclarations` in `packages/*`), and one contract source of truth (never hand-synced duplicate DTOs).
2. **Generated Code Banner:** Every codegen output starts at line 1 with `// GENERATED BY <script> -- DO NOT EDIT MANUALLY` and exposes a single reproducible regeneration command in `package.json` or `justfile`.
3. **Exhaustive Dispatch:** Ban silent `default: return null` in TS/JS switches and wildcard `_ => {}` swallowers in Rust `match` over domain enums. Adding a new variant must break compilation everywhere via `never`, Python `typing.assert_never()`, or exhaustive Rust `match`.
4. **Load-Bearing Tag Anchors:** Protect fragile ordering, lock, or security invariants with explicit `INVARIANT:`, `SECURITY:`, `SAFETY:`, or `WHY:` tags (`core/code-comments-performance.md`) so cleanup passes never strip required guards.

## 6. Ordered CI Gate Matrix (`KUCUKS-TEST 1.0.1` Aligned)

Typechecking is always a separate gate from lint and tests:

| Stack | 1. Format & Lint | 2. Dedicated Type / Build Gate | 3. Boundary & Security Gate | 4. Behavior & Contract Tests |
| --- | --- | --- | --- | --- |
| **TS / JS / Fastify / NestJS** | `oxlint` + `prettier --check` | `tsc --noEmit` | `dependency-cruiser` / `audit:boundaries` + secret scan | Vitest / Jest unit + real integration |
| **Vue 3.5+/3.6 & SCSS** | `oxlint` + `prettier --check` | `vue-tsc --noEmit` | Layer DAG + Laflex-first + RTL/a11y | Vitest component + Playwright E2E/axe |
| **Rust** | `cargo fmt --all -- --check` + `cargo clippy --all-targets --all-features -- -D warnings` | `cargo check --workspace` | Cargo crate DAG + `cargo deny` / `cargo audit` | `cargo test --workspace` (with doctests) |
| **Python** | `uv run ruff format --check` + `uv run ruff check` | `uv run basedpyright` | `uv run lint-imports` + Ruff `S` | `uv run pytest` |
| **PowerShell / Bash** | `Invoke-ScriptAnalyzer` / `shellcheck` | PS parser / `bash -n` | Secret & command-injection audit | Pester / Bats / live smoke |

## 7. 15-Item Pre-Flight Checklist (Humans & AI Agents)

1. Archetype and architecture depth match problem scale (no over-engineering and no flat dump)?
2. New folder and file names obey canonical casing, singular/plural parity, and zero grab-bag folders?
3. Dependency flow is strictly unidirectional (`core -/-> modules`, `shared -/-> domains`, `apps/web -/-> apps/api`, `0` cycles)?
4. Active files and symbols contain zero `-v2`, sprint/ticket codes, or `I`-prefixes?
5. Physical quantities include explicit unit suffixes (`_ms`, `_bytes`, `_count`, `_pct`) and canonical verbs?
6. External boundary inputs validate from `unknown` through closed schemas (`additionalProperties: false` / `extra="forbid"` / `deny_unknown_fields`); zero `any` or silent `_`/`default` swallowers in core?
7. Config loads through one fail-fast config owner with zero scattered env lookups and zero leaked secrets?
8. Path traversal, SSRF, command injection, constant-time comparison, and serialization boundaries are hardened?
9. Outbound I/O carries timeouts, `AbortSignal`, bounded concurrency, and `Idempotency-Key` / Outbox on side effects?
10. Vue code uses `<script setup lang="ts">`, explicit imports, `shallowRef`, `useTemplateRef`, `useId`, `onWatcherCleanup`, `effectScope`, Laflex-first, and logical RTL-ready SCSS (`&-`)?
11. Fastify routes declare `$ref` + `response` schemas (2xx + 4xx) + `decorateRequest`; NestJS uses singleton providers (zero `Scope.REQUEST`), thin controllers, pure policies, and single mappers?
12. MongoDB queries use `.lean()`, explicit projection, ESR indexes, OCC (`revision`), and `Decimal128` for money; SQLite enforces mandatory PRAGMAs, `STRICT`, `BEGIN IMMEDIATE`, and atomic `RETURNING`?
13. Rust code has zero production `.unwrap()`/`.expect()`, cancel-safe `select!`, blocking I/O off Tokio workers, `catch_unwind` on `extern "C"`, and Tauri `Channel` for streams?
14. Python uses `slots=True`, `StrEnum`, `match`/`assert_never`, `TaskGroup`/`timeout()`, `safetensors`, `shell=False`; PowerShell/Bash enforces `StrictMode`/`set -euo pipefail`?
15. Inline comments carry only `WHY:`/`INVARIANT:`/`SAFETY:`/`SECURITY:`/`PERF:`/`COMPAT:` tags, zero secrets, single language per file, and all lint + typecheck + boundary + `KUCUKS-TEST 1.0.1` gates are honestly reported?
