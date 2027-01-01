---
id: "KUCUKS-CATALOG"
version: "2.0.0"
category: "core"
status: "active"
profiles: ["S", "M", "L"]
archetypes: ["A", "B", "C", "D", "E", "F"]
tasks: ["docs", "full"]
stacks: []
domains: []
depends_on: ["KUCUKS-DOC", "KUCUKS-LEDGER"]
legacy_aliases: ["standards/catalog-standard.md"]
---

# Kucuks Feature Catalog, Maturity Critique & AI Control Standard

Document ID: `KUCUKS-CATALOG` · Version: `2.0.0` · Effective date: `2026-12-31` · Status: active
Canonical source: `kucuks/standards/core/catalog.md` · Depends on: [KUCUKS-DOC 2.0.0](documentation.md), [KUCUKS-LEDGER 2.0.0](ledger.md)
Companions: `core/testing.md`, [Memory](memory.md)

This standard defines a single catalog for every repository feature and sub-feature, the technologies each unit relies on, a concise factual summary, an evidence-backed analytical maturity score with concrete gaps, and (for AI-operated projects only) a token-compressed AI Control Map. It shares exact `Feature ID` keys with [ledger.md](ledger.md) without duplicating test runs, bug logs, or root-cause prose. Adopting this document grants no permission to edit code, run tests, control applications, commit, or deploy; active approval and pause rules always win.

## 1. Where the Catalog Lives & Scaling Rules

Keep one canonical feature inventory per repository so capability lists never drift across `README.md`, `current-state.md`, and `feature-ledger.md`:

- **Profile M / L (up to `40` rows):** maintain `.read/20-architecture/feature-catalog.md` (`<= 220` lines) and link it from `.read/INDEX.md` and `.read/20-architecture/README.md` (`KDOC-006`).
- **Profile L (past `40` rows):** keep `.read/20-architecture/feature-catalog.md` as the module roll-up index (`<= 150` lines), and split detailed trees by domain into `.read/20-architecture/catalog/<domain>.md` (`<= 200` lines each). Link every domain file from the roll-up index and bind it in `.read/_meta/areas.json#conditionalCompanions[]` to stay within the `16 KB` (`17.6 KB` TR) startup budget.
- **Profile S (`.read/` forbidden):** never create `.read/`; summarize capabilities in `README.md`, or place `docs/feature-catalog.md` only when `docsSurface.mode !== "none"`.
- **Distinct neighboring owners:** `20-architecture/system-overview.md` describes package layers, `20-architecture/patterns.md` holds reusable implementation recipes, `40-development/known-issues.md` tracks broken behavior (`ISS-*`), `50-quality/feature-ledger.md` owns verification dates and regression timelines, and `80-reference/ai-control-map.md` holds compressed agent invocation syntax.

## 2. Research-Backed Rubric (`0-10` Across 5 Axes)

Never score from memory, filenames, or marketing copy. Before assigning or updating a score, audit the live `Owner Path`, check `50-quality/feature-ledger.md` and `40-development/known-issues.md`, and compare against current domain, security, and performance baselines when evaluating `R` or `P`. In AI-operated repositories, identify which AI control surface each feature needs during that same research pass. Record `Last Audited` and preserve every missing piece inside `Gaps & Critique`.

Score each active feature and sub-feature across five integer axes (`0`, `1`, or `2` points each; total `0-10`), written compactly as `Score (C·V·R·P·O)`:

| Axis | `0` Points | `1` Point | `2` Points |
| --- | --- | --- | --- |
| `C` Completeness & Contract | Stub, planned, or deferred | Happy path works; edge cases or sub-features incomplete | Full contract, edge cases, error paths, and sub-features shipped |
| `V` Verification Proof | `NOT_RUN`, `FAIL`, `BLOCKED`, or source-only (`feature-ledger.md`) | Unit/mock/contract `PASS` only, or `STALE`/`FLAKY` | Real integration, E2E, or live acceptance `PASS` in `feature-ledger.md` |
| `R` Resilience & Security | Open critical/security/data-loss `ISS-*`, or missing auth/validation guard | Baseline auth, validation, and error handling in place | Hardened boundaries, race/failure recovery, zero open high-severity `ISS-*` |
| `P` Performance & Craft | Known bottleneck, unmeasured hot path, or heavy structural debt | Clean `KUCUKS-ENG` code; acceptable unbenchmarked behavior | Measured against explicit target/budget with clean architecture |
| `O` Operability & AI-Control | Fragile manual setup or undocumented behavior | Runnable with logs and docs (or missing needed AI surface in an `AI-OPERABLE` project) | Reproducible deploy/rollback, observability, grounded docs, plus verified AI surface & control entry when `AI-OPERABLE` applies |

### Maturity Stages & Honesty Ceilings

Compute `Effective Score = min(C + V + R + P + O, ceiling)` and pair it with its stage (`L0..L5`). Whenever a ceiling lowers the raw sum, mark the score with `*` and keep the raw vector visible (for example, `4/10* (2·0·2·1·1)`) so static code strength stays transparent while production readiness stays honest:

| Stage | Score Range | Meaning | Hard Ceiling Trigger |
| :---: | :---: | --- | --- |
| `L0` | `0` | Planned / Deferred / Stub | No active working implementation |
| `L1` | `1-2` | Prototype | Proof-of-concept or mock-only path |
| `L2` | `3-4` | Alpha / Partial | Hard cap (`<= 4/10`) if `feature-ledger.md` is `NOT_RUN`/`BLOCKED`/`FAIL` (`V = 0`) OR any open critical/security `ISS-*` exists (`R = 0`) |
| `L3` | `5-6` | Beta / Functional | Hard cap (`<= 6/10`) if `feature-ledger.md` is `STALE` or `FLAKY` (`V <= 1`) |
| `L4` | `7-8` | Production-Ready | Hard cap (`<= 8/10`) unless `C = 2`, `V = 2`, `R = 2`, and `0` open `ISS-*` |
| `L5` | `9-10` | Benchmark-Grade | Requires `C = 2`, `V = 2`, `R = 2`, and `0` open `ISS-*` |

**Parent Roll-Up Law:** A parent feature or module score is the 1-decimal mean of its active sub-features (`DEFERRED` items stay `L0` with an `ADR-*` or rationale and are excluded from active averages), and its stage cannot exceed the lowest stage among its required sub-features.

## 3. Compact Catalog Template (`.read/20-architecture/feature-catalog.md`)

Declare shared runtimes once in `Platform Baseline` and declare the repository's AI scope explicitly (`AI-OPERABLE: full | partial | none`). Omit the `AI Surface` column when `AI-OPERABLE: none`. Support up to three hierarchy levels via dot IDs matching `50-quality/feature-ledger.md` (`domain` -> `feature` -> `sub-feature`). Every active row cites a live `Owner Path` (`KDOC-008`) and maps missing pieces in `Gaps & Critique` to deducted axes (`-C1`, `-V1`, `-R1`, `-P1`, `-O1`; cite broken defects only by `ISS-*` ID, or `No open gaps` at `10/10`):

```markdown
# Feature & Capability Catalog

Platform Baseline: `Bun 1.4, TypeScript 6.0, NestJS 11, Vue 3.6, MongoDB 8, Redis 8` · AI-OPERABLE: `full` · Last Audited: `2026-12-31`

## Module Roll-Up

| Domain | Specific Stack | Active / Deferred | Score | Stage | Audited | Detail |
| --- | --- | :---: | :---: | :---: | :---: | --- |
| `auth` | `Argon2id, TOTP, jose, DPoP` | `3 / 0` | `8.0/10` | `L4` | `2026-12-31` | [auth](catalog/auth.md) |
| `canvas` | `Rust WASM, WebGL2, Tauri IPC` | `2 / 0` | `5.5/10` | `L3` | `2026-12-31` | [canvas](catalog/canvas.md) |

## Feature & Sub-Feature Tree (`auth`)

| ID | Feature / Sub-Feature | Specific Tech | Summary | AI Surface | Owner Path | Score (`C·V·R·P·O`) | Stage | Gaps & Critique |
| --- | --- | --- | --- | --- | --- | --- | :---: | --- |
| `auth` | Authentication & Session Core | `Argon2id, jose, DPoP` | Tenant-scoped login, rotation, revocation | `API>CLI` | `apps/api/src/modules/auth/` | `8.0/10` | `L4` | Weakest required child `auth.dpop` at `L4`; missing batch revoke, p95 bench, replay alert |
| `auth.login` | +- Password & MFA Login | `Argon2id, TOTP` | Verifies credentials, rate-limits, issues tokens | `API` | `apps/api/src/modules/auth/login.service.ts` | `9/10 (2·2·2·1·2)` | `L5` | `-P1`: burst login latency p95 not benchmarked |
| `auth.refresh` | +- Rotating Refresh Flow | `Redis, JWT` | Rotates refresh tokens with replay detection | `API>CLI` | `apps/api/src/modules/auth/refresh.service.ts` | `8/10 (2·2·2·1·1)` | `L4` | `-P1`: peak rotation load unmeasured; `-O1`: revoke metric missing |
| `auth.dpop` | +- DPoP Proof Binding | `jose, NestJS Guards` | Binds access tokens to client key thumbprints | `API` | `apps/api/src/modules/auth/dpop.guard.ts` | `7/10 (1·2·2·1·1)` | `L4` | `-C1`: missing key-rotation grace window; `-P1`: CPU cost unmeasured; `-O1`: replay alert missing |
```

## 4. AI-Operable Projects & Compressed AI Control Map

Applies strictly to repositories declaring `AI-OPERABLE: full` or `AI-OPERABLE: partial`. Repositories where AI does not operate product features declare `AI-OPERABLE: none` and skip this section with zero penalty on axis `O`. Under `AI-OPERABLE: partial`, mark human-only rows `N/A (human-only)` and document only AI-operated capabilities.

### Research-Time AI Channel Selection

Assign the highest-determinism, lowest-token channel matching the feature's runtime position and log any missing AI channel in `Gaps & Critique`:

| Priority | Surface | Target Position / Role | Required AI Ergonomics |
| :---: | --- | --- | --- |
| `1` | `CLI` | Ops, build, batch, headless actions, local tooling | `--json` stdout, deterministic exit codes, `--dry-run`, no blocking TTY prompts |
| `2` | `API` / `MCP` / `IPC` | Backend routes, Tauri Rust commands, MCP servers, `laxios` | Typed schema (`OpenAPI`/JSON Schema), idempotency key, scoped auth, structured error codes |
| `3` | `APP` (App-Use) | Web or desktop forms, panels, lists, modals | Stable `data-testid` / ARIA roles / accessible names, `data-state` readback, keyboard shortcuts |
| `4` | `CU` (Computer-Use) | Canvas, WebGL/3D viewport, drag/draw, native OS dialogs | Virtual keyboard/mouse (`kbd`, `mouse.drag/click/wheel`), OS accessibility tree (`UIA`/`AX`), normalized viewport bbox anchor, deterministic zoom/reset hotkey, state or visual delta readback |

### Compressed Agent-Only Control Map (`.read/80-reference/ai-control-map.md`)

Keep human prose out of this file. Write `1-2` ultra-dense lines per capability using exact `Feature ID` keys. Cap a single file at `180` lines; past `40` capabilities, split by domain into `.read/80-reference/ai/<domain>.md` + `README.md`, bind each domain in `.read/_meta/areas.json#conditionalCompanions[]`, and link from `.read/INDEX.md` and root `AGENTS.md` (`## Direct App & CLI Channels`):

```text
# AI Control Map (Agent-Only · Compressed)
Legend: ch=ranked(CLI>API>MCP>IPC>APP>CU) | do=invoke | in=args/pre | ok=readback | gate=RO|MUT|DRYRUN|APPROVAL

auth.refresh | ch:API>CLI | do:POST /v1/auth/refresh | in:hdr:DPoP,cookie:rt | ok:200+json.accessToken | gate:MUT
ops.backup   | ch:CLI | do:app-cli db backup --json [--dry-run] | in:flag:target,env:DB_URI_FILE | ok:exit=0+json.sha256 | gate:DRYRUN,APPROVAL
ui.filter    | ch:APP | do:ui.click[testid=filter-status]>ui.type[role=combobox] | in:val:enum(open,closed) | ok:dom[data-active-filter=val] | gate:RO
canvas.draw  | ch:IPC>CU[mouse,kbd] | do:ipc:scene.addPath OR cu:kbd(P)>mouse.drag(canvas.bbox:x1,y1->x2,y2) | in:norm_xy(0..1),pre:Ctrl+0(zoom=100%) | ok:ipc:scene.hash!=prev | gate:MUT
```

Every line must declare a `gate:` tag (`RO` read-only, `MUT` mutating, `DRYRUN` dry-run first, `APPROVAL` explicit user approval before destructive, external, or financial execution). Never embed live secrets, cookies, or personal workstation paths (`KDOC-012`), and never publish on public `docs/content/` (`KDOC-013`).

## 5. Synchronization & Adoption

- **Update in place on real shifts only:** Refresh `feature-catalog.md` (and `ai-control-map.md` when `AI-OPERABLE`) in the same changeset when a feature is added, removed, deferred, closes a gap, changes stack/AI invocation, or crosses a verification/issue ceiling ([ledger.md](ledger.md) §3).
- **Atomic & factual entries:** Keep summaries under `15` words and `Gaps & Critique` under `30` words mapped to deducted axes (`-C1`, `-V2`, `-R1`, `-P1`, `-O1`) or `ISS-*` IDs (`KDOC-007`). Never invent scores for uninspected code (mark `L0` or omit until researched).
- **Mirroring:** Sync via `scripts/sync_standards.py sync` into `.read/10-governance/standards/core/catalog.md` and reference the local mirror in `AGENTS.md`.
