---
id: "KUCUKS-MEMORY"
version: "2.0.0"
category: "core"
status: "active"
profiles: ["S", "M", "L"]
archetypes: ["A", "B", "C", "D", "E", "F"]
tasks: ["docs", "full"]
stacks: []
domains: []
depends_on: ["KUCUKS-DOC"]
legacy_aliases: ["standards/memory-standard.md"]
---

# Kucuks Engineering Memory Standard

Document ID: `KUCUKS-MEMORY` · Version: `2.0.0` · Effective date: `2026-12-31` · Status: active
Canonical source: `kucuks/standards/core/memory.md` · Depends on: [KUCUKS-DOC 2.0.0](documentation.md)
Companions: `core/testing.md`, `core/code-comments-performance.md`, `core/ledger.md`, `core/catalog.md`

This standard defines how Kucuks repositories record found bugs, resolved root causes, technical pitfalls, and reusable patterns so future development compounds in quality without bloating docs or agent context. It plugs directly into sparse `.read/` buckets and checks without duplicating sibling rules. Adopting this document grants no permission to edit code, run commands, or schedule work; active approval and pause rules always win.

## 1. Admission Gate & Code-First Escalation

Most fixes belong in code and Git history, not Markdown. Before adding an entry, pass all three filters:

1. **Non-obvious:** Would a skilled engineer or coding agent hit the same trap again without seeing this note?
2. **Code alone cannot block it:** Can a strict type, schema constraint, lint rule, or regression test stop recurrence without prose?
3. **Verified and actionable:** Is the failure reproduced (or pattern proven in live code) with a concrete trigger, root cause, invariant, or reference path?

If any answer is no, skip the Markdown entry. Escalate in order, stopping at the lowest layer that holds:

1. Enforce in code first: regression test, strict type, schema constraint, or lint rule.
2. Add a 1-2 line `WHY:` comment when the trap lives at one exact call site (`core/code-comments-performance.md`).
3. Write a compact memory entry only when the trap or pattern crosses files, runtime boundaries, or future features.
4. Promote a rule to `.read/10-governance/rules.md` only after it recurs across `>= 2` modules or guards against a severe outage or security breach.

**Excluded from Engineering Memory:** dated session diaries, generic textbook advice ("validate inputs", "write tests"), one-off typo fixes, rules already enforced by linters or sibling standards, and unverified guesses framed as root causes.

## 2. Where Each Class Lives (`KUCUKS-DOC` Alignment)

Never create root Markdown files (`KNOWN_ISSUES.md`, `LESSONS.md`, `GOTCHAS.md`, `NOTES.md`) or new top-level `.read/` buckets (`KDOC-001`, `KDOC-006`). Create a memory file only when real entries exist; never commit empty placeholders. Write entries in `language.internal` (`KDOC-017`) and never expose internal defect ledgers on public `docs/content/` portals (`KDOC-013`).

| Memory Class | Profile M / L Owner | Profile S (`.read/` Forbidden) | Anti-Bloat Cap |
| --- | --- | --- | --- |
| Found & open bugs (in-scope or out-of-scope) | `.read/40-development/known-issues.md` | Issue tracker, or `docs/known-issues.md` (if `docs/` exists) | `<= 40` active rows (`<= 150` lines); delete row on closure |
| Resolved root causes & pitfalls | `.read/50-quality/lessons.md` *(or `50-quality/lessons/<domain>.md` + `README.md`)* | `<= 8` one-line invariants in `AGENTS.md`, or `docs/pitfalls.md` | `1-3` lines/entry; split by domain past `180` lines |
| Reusable high-leverage patterns | `.read/20-architecture/patterns.md` *(or `20-architecture/patterns/<domain>.md` + `README.md`)* | Live reference in `src/` + 1-line link in `README.md` or `AGENTS.md` | `1` compact block/pattern; split past `180` lines |
| Deploy & runtime failure modes | Owning `.read/60-operations/<runbook>.md` (`## Failure Handling`) | `README.md` or `docs/` runbook | Never duplicate inside `lessons.md` |
| Raw logs, traces, full audits | `.artifacts/<run-id>/` (Tier 1) or off-repo archive (Tier 2) | `.artifacts/` (Git-ignored) | Never commit raw dumps into `.read/` |

Keep neighboring `.read/` owners strictly separate:
- `40-development/verification-queue.md` tracks unexecuted or blocked checks (`KUCUKS-TEST`), while `40-development/known-issues.md` tracks confirmed open bugs and runtime gaps.
- `50-quality/feature-ledger.md` owns feature verification status and regression/fix timelines via ID pointers (`core/ledger.md`), while `20-architecture/feature-catalog.md` owns feature trees, tech stacks, and maturity scores (`core/catalog.md`).
- `30-decisions/RFC-NNNN-*.md` holds proposals and `ADR-NNNN-*.md` records *why* option A beat option B, while `20-architecture/patterns.md` holds proven *how-to* structures backed by live code.

## 3. Compact Record Formats

### Found & Open Bugs (`.read/40-development/known-issues.md`)

Active inbox only. Allowed statuses are strictly `OPEN`, `TRIAGED`, `BLOCKED`, and `MONITORING` (never `done`, `completed`, or `retired`, matching `KDOC-010`). Unconfirmed suspicions stay here as `OPEN` with exact observed symptoms; never place unverified guesses in `lessons.md`.

```markdown
# Known Issues

| ID | Area | Status | Symptom & Exact Evidence | Trigger / Target | Close Condition |
| --- | --- | --- | --- | --- | --- |
| ISS-20261229-01 | `api` | `OPEN` | `401` on refresh after clock skew `> 5s` (`exit=1` in auth test) | `apps/api/src/auth/refresh.ts:84` | Refresh test passes with `+-10s` skew |
```

**Out-of-Scope Capture Rule (Zero-Touch):** When you spot a failing sibling test, warning, or defect outside your current task, do not silently edit unrelated files and do not drop exact numbers (`exit_code`, `file:line`, error text). Append one compact row in `known-issues.md` and finish your active task. An entry preserves truth so bugs cannot vanish; it never schedules unsolicited work or authorizes retries.

### Resolved Root Causes & Pitfalls (`.read/50-quality/lessons.md`)

Record only reproduced bugs or verified platform and library traps (`1-3` crisp lines, zero narrative prose):

```markdown
### [L-001] Traefik 502 on Multi-Network Compose Services (`deploy`)
- Trigger: Container attaches to both `infra` and `internal` networks without a network label.
- Root cause: Traefik resolves the container's `internal` bridge IP and cannot route traffic to it.
- Guard: Set `traefik.docker.network: "infra"` in `deployments/app/compose.yml` (`test/compose.test.ts`).
```

### Reusable High-Leverage Patterns (`.read/20-architecture/patterns.md`)

Anchor every proven pattern to an existing live source file so humans and agents copy the proven implementation:

```markdown
### [P-001] Typed API Client Boundary (`api`, `web`)
- Use when: Exposing any HTTP endpoint consumed by web or desktop clients.
- Pattern: Declare OpenAPI DTOs once in `apps/api/src/modules/` and expose typed wrappers in `packages/api-client/src/endpoints.ts`; never call raw `fetch` inside UI components.
- Reference: `packages/api-client/src/endpoints.ts`, `apps/api/test/contract.test.ts`.
```

## 4. Workflow, Progressive Loading & Pruning

- **Three lightweight touchpoints:** Follow `core/ledger.md` §3 transitions. Before non-trivial changes, load only memory files mapped to the target area. During work, log out-of-scope defects into `known-issues.md` without drifting off task. After fixing a subtle bug or stabilizing a reusable pattern, close the row and distill `1-3` lines into `lessons.md` or `patterns.md` in the same changeset.
- **Keep `AGENTS.md` lean (`KDOC-002`):** Never append ad-hoc bug notes or lesson lists into root `AGENTS.md`. Link root memory files from `.read/INDEX.md` (`KDOC-006`). When a ledger splits past `180` lines into `lessons/<domain>.md` or `patterns/<domain>.md`, link each domain file from its directory `README.md` and bind it in `.read/_meta/areas.json#conditionalCompanions[]` to stay within the `16 KB` (`17.6 KB` TR) startup budget:

```json
"conditionalCompanions": [
  {
    "whenGlob": "apps/api/**",
    "reason": "Backend pitfalls and reusable API patterns",
    "docs": [
      ".read/50-quality/lessons/api.md",
      ".read/20-architecture/patterns/api.md"
    ]
  }
]
```

- **Delete on closure:** The moment an issue in `known-issues.md` is fixed and verified, delete its row. Promote non-obvious root causes into `lessons.md` with their regression test path; trivial fixes remain in Git history alone.
- **Keep high-volume telemetry out of Git:** Append automated experiment readings, soak metrics, or batch test logs to Git-ignored JSONL ledgers outside Git (`.artifacts/` or a host-local telemetry root). Project only capped active `OPEN` or `MONITORING` items into Markdown.
- **Decay detection (`KDOC-008`) & 90-day pruning:** `50-quality/` and `20-architecture/` sit inside Check `#8` live-code grounding, flagging moved or deleted source/test references automatically. During refactors and 90-day hygiene cycles, prune obsolete entries and archive raw dumps via `kucuks-doc archive-move`.
- **Privacy & secret hygiene (`KDOC-012`):** Never place tokens, cookies, stack-trace secrets, real user payloads, PII, or personal workstation paths inside issue or lesson notes.

## 5. Adoption

Apply incrementally as bugs are solved and patterns stabilize; never backfill closed historical tickets for ceremony. Mirror via `scripts/sync_standards.py sync` into `.read/10-governance/standards/core/memory.md` and reference the local mirror in `AGENTS.md`.
