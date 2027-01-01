---
id: "KUCUKS-LEDGER"
version: "2.0.0"
category: "core"
status: "active"
profiles: ["S", "M", "L"]
archetypes: ["A", "B", "C", "D", "E", "F"]
tasks: ["docs", "full"]
stacks: []
domains: []
depends_on: ["KUCUKS-DOC", "KUCUKS-MEMORY"]
legacy_aliases: ["standards/ledger-standard.md"]
---

# Kucuks Verification Ledger & Autonomous Sync Standard

Document ID: `KUCUKS-LEDGER` · Version: `2.0.0` · Effective date: `2026-12-31` · Status: active
Canonical source: `kucuks/standards/core/ledger.md` · Depends on: [KUCUKS-DOC 2.0.0](documentation.md), [KUCUKS-MEMORY 2.0.0](memory.md)
Companions: `core/testing.md`, `core/catalog.md`, [Governance](governance.md)

This standard defines two linked mechanisms: a compact Feature Verification Ledger (tracking what passed, when it passed, when it regressed alone or with coupled features, and when it was fixed) and an autonomous synchronization protocol connecting all Kucuks standards through `AGENTS.md`. Adopting this document grants no permission to run tests, edit code, commit, or deploy; active approval and pause rules always win.

## 1. Single-Owner Truth Matrix

Every fact in a repository has one canonical home. Never repeat the same rule, bug description, command, or test receipt in two files; point to the owner by ID (`ISS-*`, `L-*`, `P-*`, `ADR-*`, `@rev`) or relative link. When two documents disagree, executable source code and the single owner below win ([governance.md](governance.md) §2); fix or delete the stale duplicate in the same changeset.

| Information | Single Canonical Owner | Governing Standard | Never Duplicate In |
| --- | --- | --- | --- |
| Code structure, naming, inline `why` comments | Source tree (`src/`, `apps/`, `packages/`, `crates/`) | `KUCUKS-ENG` / `KUCUKS-CRAFT` | `AGENTS.md`, `lessons.md` |
| Test design, layers, assertions, fixtures, 8 statuses | Test tree (`test/`, `tests/`) + runner config | `KUCUKS-TEST 1.0.1` | `feature-ledger.md`, `known-issues.md` |
| Runnable verification commands | `.read/50-quality/verification.md` | `KUCUKS-DOC` | `AGENTS.md`, `feature-ledger.md` |
| Unexecuted, paused, or blocked check commands | `.read/40-development/verification-queue.md` | `KUCUKS-DOC` | `known-issues.md`, `feature-ledger.md` |
| Feature approval state & regression/fix timeline | `.read/50-quality/feature-ledger.md` | `KUCUKS-LEDGER` | `current-state.md`, `lessons.md`, `CHANGELOG.md` |
| Feature & sub-feature tree, tech stack, maturity score | `.read/20-architecture/feature-catalog.md` | `KUCUKS-CATALOG` | `feature-ledger.md`, `current-state.md`, `README.md` |
| Compressed AI invocation specs (`AI-OPERABLE` repos only) | `.read/80-reference/ai-control-map.md` | `KUCUKS-CATALOG` | `feature-catalog.md`, `README.md`, `docs/content/` |
| Open, unconfirmed, or out-of-scope bugs | `.read/40-development/known-issues.md` | `KUCUKS-MEMORY` | `feature-ledger.md`, `verification-queue.md` |
| Reproduced root causes & non-obvious pitfalls | `.read/50-quality/lessons.md` | `KUCUKS-MEMORY` | `AGENTS.md`, `feature-ledger.md` |
| Proven reusable code structures | `.read/20-architecture/patterns.md` | `KUCUKS-MEMORY` | `30-decisions/ADR-*`, `AGENTS.md` |
| Point-in-time architectural choices (*why* A over B) | `.read/30-decisions/ADR-NNNN-*.md` | `KUCUKS-DOC` | `patterns.md`, `lessons.md` |
| Deploy/runtime steps & failure handling | `.read/60-operations/<runbook>.md` | `KUCUKS-DEPLOY` | `lessons.md`, `AGENTS.md` |
| Recurring global invariants (`>= 2` modules) | `.read/10-governance/rules.md` | `KUCUKS-DOC` | `lessons.md`, `patterns.md` |
| Commit grouping, messages, branches, `.gitignore` | Git history + `.gitignore` | `KUCUKS-GIT` | Dated diaries inside `.read/` |
| Raw test logs, traces, JSON run receipts | `.artifacts/<run-id>/` (Tier 1) or off-repo archive (Tier 2) | `KUCUKS-TEST 1.0.1` | Any file inside `.read/` |

## 2. Feature Verification Ledger (`.read/50-quality/feature-ledger.md`)

Create `.read/50-quality/feature-ledger.md` in Profile M and L repositories once features need durable test-approval history. Skip it in Profile S (`.read/` is forbidden by `KUCUKS-DOC`; use `docs/verification-ledger.md` only if a Profile S repo has `docs/` and needs a public table). Keep `.read/00-start/current-state.md` as a 3-5 bullet summary linking here rather than duplicating per-feature rows. If an existing repo already maintains `test/registry/` (such as `lafla`), never open a competing duplicate; project a concise index or migrate on a scheduled task.

Keep the file bounded in two compact sections:

1. **Verified Feature Matrix:** one row per feature, updated **in place** (never append rows for repeated passing runs). Use `KUCUKS-TEST 1.0.1` status codes strictly (`PASS`, `FAIL`, `BLOCKED`, `NOT_RUN`, `SKIPPED`, `N/A`, `STALE`, `FLAKY`) and its `Layer / Surface / Env` scope triplet. Record a clean commit short SHA (`@4d9e20b`) or, before commit, `dirty@<base-sha>` paired with the run receipt ID. List `Coupled Features` so code edits mark only the touched feature and its coupled neighbors `STALE`.
2. **State-Change Timeline:** record only mutually exclusive state transitions (`APPROVED` on first approval or recovery from `NOT_RUN`/`STALE`; `REGRESSED` when a single feature breaks; `CONFLICT` when coupled features break together; `FIXED` when a prior `REGRESSED`/`CONFLICT` is resolved and re-verified `PASS`, requiring no second `APPROVED` row). Never log routine unchanged passing runs. Cap at the last `30` events (`<= 200` lines total). Past `80` features, split by domain into `.read/50-quality/ledger/<domain>.md` + `README.md` linked from `.read/INDEX.md` and `areas.json#conditionalCompanions[]` (`KDOC-006`). Rotate older rows to Tier 2 archive (`kucuks-doc archive-move`).

```markdown
# Feature Verification Ledger

## Verified Feature Matrix

| Feature | Area | Status | Verified Scope (Layer / Surface / Env) | Last Verified | Coupled Features | Refs |
| --- | --- | --- | --- | --- | --- | --- |
| `auth.refresh` | `api` | `PASS` | `integration / API / real Mongo + mail double` | `2026-12-29 @4d9e20b` | `auth.session, billing.quota` | `L-014` |
| `rtc.recovery` | `native` | `FAIL` | `e2e / browser / fake-device loopback` | `2026-12-20 @19ab04c` | `audio.worklet` | `ISS-20261228-01` |

## State-Change Timeline (Last 30 Events)

| Date | Event | Feature(s) | Rev | Ref |
| --- | --- | --- | --- | --- |
| 2026-12-20 | `APPROVED` | `rtc.recovery` | `@19ab04c` | `receipt:20261220-rtc` |
| 2026-12-28 | `REGRESSED` | `rtc.recovery` | `@8f3c11a` | `ISS-20261228-01` |
| 2026-12-29 | `CONFLICT` | `auth.refresh + billing.quota` | `@3b1c90f` | `ISS-20261229-01` |
| 2026-12-29 | `FIXED` | `auth.refresh + billing.quota` | `@4d9e20b` | `L-014, receipt:20261229-auth` |
```

**ID-Only Link Law:** Never copy bug symptoms, root causes, runnable commands, or raw test logs into `feature-ledger.md`. Reference open defects by `ISS-*`, solved root causes by `L-*`, proven patterns by `P-*`, and archived evidence by opaque receipt ID (`receipt:<task-id>`).

## 3. Autonomous Synchronization Protocol (6 Transitions)

Keep all `.read/` owners synchronized in the same changeset as code or test work by executing only the matching transition:

| Lifecycle Trigger | Exact Files to Update (Same Changeset) | Forbidden Duplication |
| --- | --- | --- |
| 1. Feature added or changed (not yet run) | Set feature and `Coupled Features` to `NOT_RUN` or `STALE` in `feature-ledger.md`; if execution is paused or blocked, add the check row to `verification-queue.md`. | Never mark `PASS` or `APPROVED` from source edits alone (`KUCUKS-TEST` §8). |
| 2. Feature verified (`PASS` from `NOT_RUN`/`STALE`) | Update feature row in place in `feature-ledger.md` (`PASS`, `Scope`, `Date @rev`); append 1 `APPROVED` row; delete cleared check row from `verification-queue.md`. | Never append timeline rows for unchanged green re-runs; never paste logs into `.read/`. |
| 3. Bug or cross-feature break found | Add 1 `OPEN` row (`ISS-YYYYMMDD-NN`) to `known-issues.md` (Zero-Touch if out of scope); set affected feature(s) to `FAIL` or `FLAKY` in `feature-ledger.md` and append 1 `REGRESSED` or `CONFLICT` row pointing to `ISS-*`. | Never copy symptom text into `feature-ledger.md`; never write guesses in `lessons.md`. |
| 4. Bug fixed & regression verified (`PASS`) | Delete `ISS-*` row from `known-issues.md`; if it passes [memory.md](memory.md) §1, add `1-3` line `L-NNN` entry to `lessons.md` with regression test path; update `feature-ledger.md` row to `PASS` and append 1 `FIXED` row pointing to `@rev` and `L-NNN`/receipt. | Never keep fixed rows in `known-issues.md`; never add a duplicate `APPROVED` row or copy root-cause prose into `feature-ledger.md`. |
| 5. Reusable structure stabilized | Add 1 `P-NNN` block in `patterns.md` anchored to live `src/` + test paths; link `ADR-NNNN` when an architectural choice was made. | Never copy patterns into `AGENTS.md`, `lessons.md`, or `feature-ledger.md`. |
| 6. Feature scope, stack, gap, AI surface, or maturity shifts | Update the matching row (and parent roll-up) in place in `feature-catalog.md`; if `AI-OPERABLE` applies and invocation changed, update `80-reference/ai-control-map.md`. | Never copy test timestamps, broken-bug symptoms (`ISS-*`), or human prose tutorials into `feature-catalog.md` or `ai-control-map.md`. |

Autonomous sync updates documentation truth only. It never authorizes running paused commands, editing out-of-scope modules, committing, or deploying. Dirty working trees without executed verification record `NOT_RUN` or `STALE`, never `PASS`.

## 4. Autonomous `AGENTS.md` Routing Contract

Root `AGENTS.md` is the master entry router for Antigravity, Codex, Claude Code, and Cursor, staying strictly inside `KUCUKS-DOC` budgets (`<= 80/100/120` lines). Place this compact block under `## Documentation Ownership` in Profile M/L repositories:

```markdown
### Autonomous Documentation Sync
- **Before non-trivial edits:** Open `.read/INDEX.md` (or run `kucuks-doc context <path>`), then read only touched entries in `20-architecture/feature-catalog.md`, `50-quality/feature-ledger.md`, `40-development/known-issues.md`, `50-quality/lessons.md`, and `20-architecture/patterns.md`.
- **During work:** Record out-of-scope failures as 1 `OPEN` row in `40-development/known-issues.md` without editing unrelated files.
- **Before closing a changeset:** Execute `KUCUKS-LEDGER 2.0.0` §3 transitions in the same changeset. Update each fact in its single owner only, cross-link by ID (`ISS-*`, `L-*`, `P-*`, `ADR-*`), remove closed rows from `known-issues.md` and `verification-queue.md`, and never repeat rules or logs across files.
```

In Profile S repos (no `.read/`), omit `.read/` paths and keep only baseline `KUCUKS-TEST`, `KUCUKS-GIT`, and `KUCUKS-DOC` rules in `AGENTS.md`. In Profile L repos, bind `feature-catalog.md`, `feature-ledger.md`, `lessons/<domain>.md`, `patterns/<domain>.md`, and `80-reference/ai-control-map.md` (when `AI-OPERABLE`) under `.read/_meta/areas.json#conditionalCompanions[]` to stay within the `16 KB` (`17.6 KB` TR) startup budget.

## 5. Adoption & Selective v2 Local Mirroring

Apply incrementally as features are verified, broken, or fixed; never backfill historical runs for ceremony.

Mirror selected Kucuks Standards v2 modules selectively using `python -B <kucuks>/scripts/sync_standards.py sync`:

- **Profile M / L:** run `sync_standards.py sync --repo <repo> --profile <M|L> --stacks <...> --domains <...> --apply` to mirror unmodified UTF-8 LF copies plus a consumer-scoped `INDEX.md`, `.standards-sync.json`, schemas (when `KUCUKS-DOC` is included), and immutable `test-standardı.md` into `.read/10-governance/standards/`. Protect `.read/10-governance/standards/**` in `.prettierignore` (`KUCUKS-DOC-SEC` §5). In `language.internal: "tr"` repos, add `{ "glob": ".read/10-governance/standards/**/*.md", "lang": "bilingual" }` to `.read/manifest.json#language.extra[]`.
- **Profile S (`.read/` forbidden):** never create `.read/`; sync into `docs/standards/` only when `docsSurface.mode !== "none"`, or link canonically from `AGENTS.md` within its `<= 80`-line budget.
- **Single upstream source:** treat mirrored copies as read-only; never fork rules locally. Preserve the verbatim `KUCUKS-TEST 1.0.1` footer (`KDOC-004`) and link the consumer-scoped `.read/10-governance/standards/INDEX.md` in root `AGENTS.md`.
