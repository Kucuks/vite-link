---
id: "KUCUKS-ARCH"
version: "2.0.0"
category: "core"
status: "active"
profiles: ["S", "M", "L"]
archetypes: ["A", "B", "C", "D", "E", "F"]
tasks: ["code", "full"]
stacks: []
domains: []
depends_on: ["KUCUKS-GOV"]
legacy_aliases: ["standards/engineering-standard.md"]
---

# Kucuks Architecture Selection Engine & Repository Boundary Laws

Document ID: `KUCUKS-ARCH` · Version: `2.0.0` · Effective date: `2026-12-31` · Status: active
Canonical source: `kucuks/standards/core/architecture-selection.md` · Depends on: [KUCUKS-GOV 2.0.0](governance.md)

The right architecture is not the most complex one; it is the structure that maximizes change velocity, boundary clarity, and runtime performance with minimal ceremony. Use the decision matrices below to select backend depth, frontend topology, monorepo extraction, realtime transport, persistence engine, and universal repository boundaries.

## 1. Backend Framework & Internal Depth Selection

```mermaid
flowchart TD
    A["New Backend or Service"] --> B{"CPU-bound / Systems / Media / Microsecond Latency?"}
    B -- "Yes" --> C["Rust (Axum / Tokio / Native Daemon)"]
    B -- "No" --> D{"ML / PyTorch / Scientific Data Pipeline?"}
    D -- "Yes" --> E["Python 3.13+ (uv + FastAPI/Worker + PyO3)"]
    D -- "No (TypeScript / Node.js 24+)" --> F{"Multi-Module SaaS / Complex DI / Auth+RBAC+Audit+Queue?"}
    F -- "Yes (3+ domains, long-lived platform)" --> G["NestJS 11 + Fastify 5 Adapter"]
    F -- "No" --> H{"High HTTP Throughput / Lightweight Service / Edge / Gateway?"}
    H -- "Yes (JSON Schema + low RAM + fast boot)" --> I["Pure Fastify 5 + TypeBox + Encapsulated Plugins"]
    H -- "No (0 external deps, 1-5 endpoints, sidecar)" --> J["Pure node:http (LaGuard model)"]
```

### Internal Architecture Depth Matrix

| Criterion | Level 1: Lean Modular | Level 2: Modular Monolith (`app/core/modules/shared`) *(Default)* | Level 3: Intra-Module Hexagonal |
| --- | --- | --- | --- |
| **Selection Trigger** | `<= 4` small domains, low rule complexity, gateway/proxy/sidecar | `3+` business domains sharing platform core (auth, RBAC, audit, queue, storage) | Financial ledger, policy engine, multi-DB/transport adapters, dense invariants |
| **Layer Flow** | `route -> service -> store` | `app -> modules -> core -> shared` (`core` never imports `modules`) | `adapters/inbound -> application (ports + use-cases) -> domain` <- `adapters/outbound` |
| **Core Invariant** | Never embed business logic inside route handlers | Cross-module calls use public services, ports, or domain events only | `domain/` contains zero framework, Mongoose, Fastify, or NestJS imports |
| **Over-Engineering Signal** | Boundaries dissolve past `15+` modules | Opening full monolith directories for a single-endpoint sidecar | Creating Port+Adapter+Entity layers for simple CRUD (`preferences`, `bookmarks`) |
| **Kucuks Examples** | `LaGuard` API, `quran-app` API | `full-starter`, `lafla`, `lala`, `laflow`, `lafon` | `laflow` ledger, `LaGuard` policy, `ladoc` repository ports |

**Selective Hexagonal Rule:** Modules inside the same Modular Monolith may run at different depths. `modules/preferences/` stays at Level 2 (`4` files) while `modules/billing/` or `modules/access-control/` inside the same API uses Level 3 (`domain/` + `application/` + `adapters/`).

### API Route Style, Validation & Python Runtime Matrix

| Decision Area | Options | Binding Selection Rule |
| --- | --- | --- |
| **HTTP Route Style** | **A) Static Action-RPC:** `POST /workspace/createWorkspace`, `GET /workspace/getWorkspace?id=...` (no `:id` path params; verb+noun required) <br>**B) Public RESTful Resource Routes:** `POST /v1/workspaces`, `GET /v1/workspaces/:id` | First-party Kucuks SaaS/Web/Tauri products (`full-starter` lineage, generated client, strict endpoint inventory) use **A (Static Action-RPC)**. Third-party public OpenAPI, webhook receivers, or standard protocols use **B (RESTful + ADR)**. |
| **TS Validation & Serialization** | **TypeBox** vs **Zod 4 (Standard Schema v1)** vs **`class-validator`** | **Pure Fastify 5:** always **TypeBox** (native JSON Schema -> AJV + `fast-json-stringify`, zero translation). **New NestJS 11 + Fastify 5:** **TypeBox** for high throughput/OpenAPI; **Zod 4** pipe for complex domain refines/transforms. **`class-validator`:** retained in Zone 2 legacy `full-starter` modules only; never start in new projects. |
| **Python Framework / Runtime** | **Pure CLI/Script** vs **FastAPI/Litestar** vs **ML Worker** vs **MCP Server** vs **PyO3 Hybrid** | Automation/CLI/MCP: `uv` + `src/` + `typer`/`argparse` + Pydantic v2 (or pure stdlib when zero-dep). Python HTTP service: **FastAPI** (or **Litestar** for high throughput). Hot loops/DSP/tokenizers/binary parsers (`LIM`): **Rust + PyO3 (`maturin`)**. |

## 2. Frontend (Vue 3.5+ / Vue 3.6-Ready) Topology & State Selection

```mermaid
flowchart TD
    A["Vue 3.5+/3.6 App or Package"] --> B{"Published Component Library or Design System?"}
    B -- "Yes" --> C["Profile D: Library Architecture (laflex)"]
    B -- "No" --> D{"<= 8 Screens & Single Product / Thin Tauri Shell?"}
    D -- "Yes" --> E["Profile 1: Micro App (app + platform + features + shared)"]
    D -- "No" --> F{"Multi-Product Shell / Backoffice / Platform Bridges / 15+ Domains?"}
    F -- "Yes" --> G["Profile 3: Enterprise Multi-Product Shell (full-starter / lafla)"]
    F -- "No (8-25 screens, single product)" --> H["Profile 2: Feature-First App (LaShifter / quran-app)"]
```

- **Feature-Sliced Design (FSD) Ruling:** Replace full 6-layer FSD ceremony with Kucuks **Profile 3** (`app -> products | backoffice -> domains -> platform | generated | shared`). It preserves strict unidirectional dependency flow while fitting multi-product and Tauri desktop bridges cleanly.

| State Category | Mandatory Mechanism | Strictly Forbidden |
| --- | --- | --- |
| **Single-component local UI state** (modal open, tab, form input) | Local `ref()` / `defineModel()` | Putting ephemeral modal or form state in a global Pinia store |
| **Subtree shared context** (table, form group, editor context) | Typed `InjectionKey<T>` with `provide()` + fail-fast `inject()` | Global Pinia store or 4-layer prop drilling |
| **Large read-only lists, log streams, 3D/media/canvas objects** | `shallowRef()` or `markRaw()` | Deep `reactive()` wrapping `1,000+` row arrays or GPU/canvas handles |
| **App-wide client state** (active session, selected workspace, theme, desktop host) | Pinia Setup Store (`defineStore('id', () => ...)`) + `storeToRefs()` in components | Options Pinia store or destructuring a store without `storeToRefs()` |
| **Server data** (async cache, refresh, optimistic mutation, pagination) | Pinia Colada / TanStack Query (Vue) on medium/large apps, or typed domain composable (`AbortSignal` + `onWatcherCleanup`) | Raw `onMounted(() => fetch(...))` per component with race conditions |

## 3. Monorepo Package Extraction Matrix

| Condition | Decision | Canonical Target |
| --- | --- | --- |
| Consumed by only `1` application (`apps/api` or `apps/web`) | **Do not extract.** Keep inside that app's `modules/` or `domains/` | `apps/<app>/src/...` |
| Shared by `2+` apps (API + Web + Native) OR requires independent npm/Cargo publish | Extract to `packages/*` (TS) or `crates/*` (Rust) | `packages/<role>/` or `crates/<role>/` |
| Pure contracts vs runtime adapter split needed (browsers cannot import Node modules) | Split into `2` packages: `<name>-contracts` (`0` runtime deps) + `<name>-node` / `<name>-browser` | `packages/contracts/` + `packages/native-adapter/` |
| Cross-app import (`apps/web` importing `apps/api/src/...`) | **Strictly forbidden.** Share types via contracts or generated code only | `packages/contracts/` or `apps/web/src/generated/` |

## 4. Concurrency, Realtime Transport & IPC Selection

| Requirement | Selected Mechanism | Rationale & Kucuks Examples |
| --- | --- | --- |
| Standard request/response (CRUD, actions) | HTTP/2 + Fastify 5 (JSON / TypeBox) | Cacheable, auditable, standard auth and rate limiting |
| One-way server-to-client stream (logs, AI tokens, alerts) | **SSE (Server-Sent Events)** or NDJSON stream | Proxy-friendly streaming without WebSocket state overhead |
| Bidirectional low-latency rooms, chat, collaboration | **WebSocket / Socket.IO** (`packages/realtime-contracts`) | `full-starter`, `lafla`, `lala`, `lafon` realtime rooms |
| Live audio, video, screen sharing | **WebRTC / Mediasoup** (`LaRTC`, `lacast`) | RTP/SRTP/E2EE media plane isolated from control signaling |
| Reliable background jobs, retries, scheduling | **Redis Queue + Outbox** (server) or **SQLite Durable Queue** (local/desktop `LaShifter`) | Decoupled from HTTP request lifecycle with idempotency |
| Desktop WebView <-> Local OS/Rust | **Tauri 2 IPC Commands + `tauri::ipc::Channel`** (`packages/desktop-bridge`) | Least-privilege `capabilities/`, strict `serde(deny_unknown_fields)` |
| High-speed cross-language acceleration (Python/Node <-> Rust) | **PyO3** (`LIM`) / **NAPI-RS** (`< 1 ms` hot calls) or **Child Process JSON-RPC** (when crash isolation is mandatory) | Choose by memory boundary and fault-isolation requirement |

## 5. Persistence Engine Selection (MongoDB 8+ vs SQLite 3.51+)

```mermaid
flowchart TD
    A["Data Persistence Need"] --> B{"Local Device / Tauri Desktop / CLI / Embedded Queue / Content Cache?"}
    B -- "Yes" --> C["SQLite 3.51+ (WAL + STRICT + Single-Writer)"]
    B -- "No (Server-Side)" --> D{"Multi-Node Horizontal Scale / Multi-Pod Concurrent Writes / Flexible Documents?"}
    D -- "Yes" --> E["MongoDB 8+ (Replica Set + ESR Indexes + Redis)"]
    D -- "No (Single server, read-heavy, <= 500 writes/s)" --> F["SQLite 3.51+ (WAL + Single-Writer Channel + VACUUM INTO / Litestream)"]
```

- **Hard Red Lines:** Never require network MongoDB for a desktop local queue or cache. Never let multiple server pods write to the same SQLite file over NFS/SMB network storage.

## 6. Universal Repository Root & Structural Boundary Laws

```text
<repo-root>/
├── AGENTS.md                   # Root AI & engineering contract (KUCUKS-DOC profile allowlist)
├── README.md                   # Human entrypoint & quickstart
├── .read/                      # Internal engineering truth (Profile M/L sparse buckets)
├── docs/                       # 4-mode docsSurface (none | internal-ops | repo-developer | public-ladoc-portal)
├── apps/                       # Runnable products: api/, web/, native/, cli/, worker/
├── packages/                   # Shared TS packages: contracts/, api-contracts/, realtime-contracts/,
│                               # desktop-bridge/, native-adapter/, renderer-build/, testkit/
├── crates/                     # [Multi-crate Rust repos] Pure Rust workspace libraries
├── test/                       # Repo-level cross-owner/script tests (KUCUKS-TEST 1.0.1)
├── scripts/                    # Repository automation scripts
├── deploy/ (or infra/)         # Container, Compose, systemd, deployment definitions
├── .editorconfig, .gitattributes, .gitignore, .oxlintrc.json, tsconfig.base.json
└── package.json / Cargo.toml / pyproject.toml
```

### Canonical Unification & Boundary Invariants

1. **Desktop & Crate Unification:** Desktop Tauri shells always live under `apps/native/` (`apps/native/src-tauri/`); host adapters live under `packages/native-adapter/`. Rust workspace libraries always live under `crates/<crate-name>/` and TS packages under `packages/<pkg-name>/`. Never open `apps/tauri/` or `packages/tauri-desktop-adapter/`.
2. **Import Direction & Uniqueness:** Intra-module (`<= 1` level) uses `./`; cross-module/cross-layer imports always use the configured alias (`@/core/...`, `@org/contracts`). Never mix `../../core/...` and `src/core/...` in the same file. Circular dependencies must equal `0`.
3. **Barrel (`index.ts`) Discipline:** Public package/module boundaries export named symbols only (`export { Foo, type Bar } from './foo'`). Deep internal barrels and wildcard `export *` are forbidden.
4. **Grab-Bag Folder & Build-Leak Ban:** Never create `utils/`, `helpers/`, `common/`, `misc/`, or `types/` directories. Never emit compiled `.js`, `.d.ts`, or `.d.ts.map` files inside `src/` (build output lives strictly under `dist/`).
5. **File & Function Size Ceilings:** Production source files target `<= 300` lines with a hard ceiling of **`500` lines**. Functions target `<= 40` lines with at most **3 nesting levels** (enforce guard clauses and early returns).
6. **Mechanical Boundary Enforcement:** Rust uses Cargo crate DAG; Python uses `import-linter`; TS/Vue/NestJS uses `oxlint` (`import/no-cycle`) plus `.dependency-cruiser.cjs` (template: `../templates/configs/dependency-cruiser.cjs`) or `audit:boundaries`.
