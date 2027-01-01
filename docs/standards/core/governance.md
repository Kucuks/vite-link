---
id: "KUCUKS-GOV"
version: "2.0.0"
category: "core"
status: "active"
profiles: ["S", "M", "L"]
archetypes: ["A", "B", "C", "D", "E", "F"]
tasks: ["code", "docs", "deploy", "full"]
stacks: []
domains: []
depends_on: []
legacy_aliases: ["standards/engineering-standard.md", "standards/doc-standard.md"]
---

# Kucuks Governance, Federated Topology & Standards Constitution

Document ID: `KUCUKS-GOV` · Version: `2.0.0` · Effective date: `2026-12-31` · Status: active
Canonical source: `kucuks/standards/core/governance.md` · Immutable companion: [KUCUKS-TEST 1.0.1](../test-standardı.md)

This document defines the top-level governance model, authority hierarchy, four-layer federated ecosystem topology, portfolio archetypes, v1-to-v2 compatibility rules, and non-authorization boundaries shared across all Kucuks repositories. Adopting any Kucuks standard grants zero permission to run commands, edit code, install packages, commit, push, deploy, or restart services; active approval and pause rules always win.

## 1. Foundational Principles

1. **Deterministic Contextual Choice Over Uniform Dogma:** No single folder tree or framework is forced on every repository. Once a project's archetype (`A..F`), documentation profile (`S/M/L/+P`), and runtime stack are fixed, the corresponding architecture, naming, and verification rules are unambiguous.
2. **Preserved Kucuks Invariants:** Native test placement from `KUCUKS-TEST 1.0.1` (TypeScript singular `test/`, Rust `#[cfg(test)]` + `tests/`, Python `tests/`), sparse numbered `.read/` buckets, Laflex-first UI policy, static action-oriented API routes on first-party SaaS products, deterministic MongoDB index naming (`persistenceIndexName`), and the Two-Zone Ratchet model remain binding.
3. **Mechanical Enforcement First:** Structural rules move to the earliest automated gate: compiler -> linter -> dependency DAG check -> security and contract gate -> CI. Rules enforced only by prose decay.
4. **Recorded Exceptions (ADR):** When a verified technical constraint requires deviating from a binding rule, never bypass silently. Record an ADR under `.read/30-decisions/ADR-NNNN-<slug>.md` (or root `AGENTS.md` in Profile S) naming rationale, bounded scope, owner, and review/re-evaluation trigger.
5. **Single Canonical Source:** Upstream truth lives strictly in `kucuks/standards/`. Consumer repositories mirror unmodified LF copies selectively via `scripts/sync_standards.py` and never fork normative prose locally.

## 2. Seven-Level Authority Hierarchy

When two sources conflict, the higher level always wins. Lower-level documentation never overrides executable code or active user boundaries:

1. **Executable source code, public types, and committed machine contracts** (OpenAPI 3.1, database schemas, CLI/C-ABI specs).
2. **Current explicit user instructions and active execution or pause gates.**
3. **Root `AGENTS.md`** (agent operating contract and session entry router).
4. **Living governance, architecture, accepted ADRs (`.read/30-decisions/`), and canonical verification command catalog (`.read/50-quality/verification.md`).**
5. **Active unfinished plans (`.read/40-development/active-plan.md` or `PLAN.json`) and open verification queue (`verification-queue.md`).**
6. **Developer and product documentation (`docs/`) and root `README.md`.**
7. **Historical artifacts (`CHANGELOG.md`, Git history, off-repo archives):** provenance evidence only; never schedules work or grants execution authority.

Priority-1 rule changes (adding, removing, or relaxing a binding repository invariant) require explicit user approval and synchronized updates across every owning document in the same changeset.

## 3. Four-Layer Federated Ecosystem Topology

To prevent mega-monorepo bloat, wide CI blast radii, and blurred product ownership, Kucuks repositories are federated across four layers connected through private package registries (`LaPackage` / Cargo / PEP-503):

| Layer | Responsibility Boundary | Member Repositories | Strictly Excluded |
| --- | --- | --- | --- |
| **Layer 0: Governance & Ops** | Shared standards (`kucuks/standards/`), server inventory, Traefik/Portainer/deploy scripts, PKI signing, private package registry, corporate site | `kucuks`, `kucuks-signing`, `lapackage` | Application or runtime SDK code (`laxios`, NestJS/Fastify plugins, UI components) |
| **Layer 1: Horizontal Developer Platform** | Domain-agnostic building blocks shared by multiple products: (1) `laflex` pure Vue UI design system, themes, and blocks; (2) horizontal SDK packages (`laxios`, `laxios-codegen`, `nestjs-openapi-plugin`, `fastify-kit`, `mongo-kit`, `sqlite-kit`, `contracts-core`, `desktop-bridge-core`, thin Rust/Python core kits); (3) focused developer tools | `laflex`, `lafcore` (`lafkit`), `vite-link`, `laformatter`, `ladoc`, `kucuks-doc`, `LaSkills` | Heavy OS/GPU/C-FFI/CAD engines and single-product business rules |
| **Layer 2: Heavy Specialist Engines** | Specialist engines carrying heavy toolchains, native/FFI bindings, or large runtimes that publish typed SDKs | `LaRTC`, `lacast`, `LaGuard`, `LIM`, `LaTridy`, `LaCrypt`, `LaCompress`, `LaMesh`, `LaAudio`, `LaCut`, `LaScope`, `LaEdge` | End-user business workflows belonging to other products |
| **Layer 3: End-User Products** | SaaS platforms, desktop, mobile, and CLI applications consuming versioned Layer 1 and Layer 2 packages | `full-starter` (golden template), `lafla`, `lala`, `laflow`, `lafon`, `lafin`, `quran-app`, `LaShifter`, `LaVPN`, `LaFigaro`, `LaxAI` | Copy-pasted infrastructure forks (`utils/laxios`, duplicated `api-generator.ts`) |

## 4. Portfolio Archetype Taxonomy (`A..F`)

Every repository declares one primary archetype so standards queries select only matching core, stack, and domain modules:

| Archetype | Definition | Representative Repositories | Primary Runtime Stack |
| --- | --- | --- | --- |
| **A: Enterprise Multi-Product SaaS + Desktop Monorepo** | Multi-tenant or multi-product platform combining API, Web, Tauri Desktop, and shared contracts | `full-starter`, `lafla`, `lala`, `laflow`, `lafon` | Bun 1.4+, Node 24+, TS 6, NestJS 11 + Fastify 5, MongoDB 8, Redis, Vue 3.5+/3.6, Pinia 4, Laflex, Vite 8, Tauri 2 |
| **B: Focused Service / Hybrid API + Client** | Single-domain API, security service, or offline-first product with optional Rust accelerator or mobile/desktop shell | `LaGuard`, `quran-app`, `lafin` | TS 6, Fastify 5 or `node:http` or lean NestJS, MongoDB or SQLite, Vue 3.5+/3.6, Rust Ed. 2024 |
| **C: Native-First / Desktop / Systems Software** | High-performance Rust or C-ABI engine with thin UI or CLI shell | `lacast`, `LaShifter`, `LaVPN`, `LaCrypt`, `LaCompress`, `LaPackage` v2 | Rust Edition 2024 (`resolver = "3"`), Tauri 2, SQLite (`rusqlite`), C-ABI, Vue 3.5+/3.6 |
| **D: Library / Design System / SDK Monorepo** | Multi-package UI, content, media, or formatting SDKs published for internal or external consumers | `laflex`, `ladoc`, `LaRTC`, `laformatter` | TS 6, JS ESM, Vite 8 (Rolldown), Vue 3.5+/3.6, SCSS, `node:sqlite`, Vitest 4, Playwright, Oxlint |
| **E: Single-Package Library / CLI / Ops Tool** | Single publishable package, IDE plugin, MCP bridge, or infrastructure automation repo | `vite-link`, `lafavicon`, `kucuks-signing`, `LaFigaro`, `LaxAI`, `kucuks` | TS 6 + `tsup`, Node 24+ native TS, Python 3.11+ (`uv` or stdlib), PowerShell, Bash |
| **F: Polyglot AI / Data / Scientific Platform** | Python-centric ML/data/eval pillars paired with Rust/PyO3, C-ABI kernels, and TS runtimes | `LIM` | Python 3.11-3.14 (`uv`, `ruff`, `basedpyright`, `import-linter`), Rust/PyO3, C/C++, PyArrow, TS |

## 5. Single-Owner Standards Separation

Each topic has exactly one canonical standard owner. Cross-reference by ID or relative link; never duplicate normative prose across standards:

- **Testing (`KUCUKS-TEST 1.0.1`):** Test taxonomy, placement, run receipts, and 8-status evidence rules stay exclusively in immutable [test-standardı.md](../test-standardı.md) (bridged by `core/testing.md`).
- **Engineering Core & Craft (`KUCUKS-ARCH`, `KUCUKS-ENG`, `KUCUKS-CRAFT`):** Architecture choice, directory/import boundaries, polyglot naming, config/resilience, performance budgets, and `why` commenting discipline live in `core/architecture-selection.md`, `core/engineering.md`, and `core/code-comments-performance.md`.
- **Documentation (`KUCUKS-DOC`, `KUCUKS-DOC-CONTRACTS`, `KUCUKS-DOC-GATES`, `KUCUKS-DOC-SEC`):** Profiles `S/M/L/+P`, `.read/` topology, schemas, 17 `KDOC-*` checks, `AGENT-01..07`, and 3-tier archive rules live in `core/documentation.md`, `core/documentation-contracts.md`, `core/documentation-gates.md`, and `core/documentation-security.md`.
- **Operational Core (`KUCUKS-GIT`, `KUCUKS-DEPLOY`, `KUCUKS-MEMORY`, `KUCUKS-LEDGER`, `KUCUKS-CATALOG`):** Git history, containers/CI/CD, engineering memory, verification ledgers, and feature maturity catalogs live in `core/git.md`, `core/deploy.md`, `core/memory.md`, `core/ledger.md`, and `core/catalog.md`.
- **Runtime Stacks & Cross-Cutting Domains:** Navigate all `14` core, `8` stack, and `7` domain modules through [standards/INDEX.md](../INDEX.md) (for example, `standards/stacks/ts-node-bun.md` and `standards/domains/security-appsec.md`). Point-in-time portfolio migration backlogs remain outside normative standards in `kucuks/docs/plans/engineering-standard-plan.md`.

## 6. Two-Zone Ratchet Governance

| Zone | Scope | Compliance Bar |
| --- | --- | --- |
| **Zone 1: New & Active Frontier (Strict)** | All new repositories, new modules/packages, and newly created files | `100%` compliance with v2 modular standards |
| **Zone 2: Legacy / Running Codebases (Monotonic Ratchet)** | Existing large production repos carrying historical structure or loose lint rules | No big-bang rewrites; lock current debt to a baseline that may only decrease over time |

## 7. v1-to-v2 Compatibility, SemVer & Consumer Sync Contract

1. **Versioning (`2.0.0` Modular Split):** All modular standards under `standards/{core,stacks,domains}/` carry version `2.0.0`. `KUCUKS-TEST` remains frozen at `1.0.1` inside immutable `standards/test-standardı.md` (`SHA-256: 94d08ead9057790909921becbdffd5b5845894b60f6d4cdde2d96b5d6a736fff`). All `11` v1 JSON schemas under `standards/schemas/*.v1.schema.json` remain byte-identical.
2. **Dual-Transition Window:** Existing `doc-manifest.v1` consumers stay on `docStandardMode` / `engStandardMode: "reference-only"` (or their frozen v1 snapshot) during the 90-day / 2-MINOR transition window until migrating selectively via `scripts/sync_standards.py`.
3. **Legacy Root Stubs:** The seven legacy root files (`engineering-standard.md`, `doc-standard.md`, `git-standard.md`, `deploy-standard.md`, `memory-standard.md`, `ledger-standard.md`, `catalog-standard.md`) remain as `<= 15`-line pointer stubs so upstream bookmarks stay valid. `scripts/sync_standards.py` never mirrors root pointer stubs into consumer repositories.
4. **Consumer Mirror Contract:** `sync_standards.py sync` copies only selected `core/`, `stacks/`, `domains/`, immutable `test-standardı.md`, `schemas/` (when `KUCUKS-DOC` is included), and optional `templates/`, then generates a consumer-scoped `INDEX.md` containing strictly the mirrored files (`0` broken relative links) plus `.standards-sync.json` with SHA-256 digests.
