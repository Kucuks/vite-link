---
id: "KUCUKS-CRAFT"
version: "2.0.0"
category: "core"
status: "active"
profiles: ["S", "M", "L"]
archetypes: ["A", "B", "C", "D", "E", "F"]
tasks: ["code", "full"]
stacks: []
domains: []
depends_on: ["KUCUKS-ENG"]
legacy_aliases: ["standards/engineering-standard.md"]
---

# Kucuks Performance Budgets & Code Commenting Discipline

Document ID: `KUCUKS-CRAFT` · Version: `2.0.0` · Effective date: `2026-12-31` · Status: active
Canonical source: `kucuks/standards/core/code-comments-performance.md` · Depends on: [KUCUKS-ENG 2.0.0](engineering.md)

This document owns baseline runtime performance budgets, the measurement-first discipline, code commenting rules, structured comment tags, PR/review comment standards, and anti-rot enforcement. Per-runtime profiling tools and per-language doc-comment examples live in each owning file under `standards/stacks/`.

## 1. Measurement Law & Starting SLO Budgets

**Measurement Law (`KUCUKS-TEST 1.0.1`):** The numbers below are starting design targets only. Any target not actually measured in a repository must be reported as **`TARGET_NOT_MEASURED`** and never presented as verified performance. Valid benchmark evidence records dataset size, load profile, hardware, warmup count (`>= 2`), measured runs (`>= 10`), and **`p50` / `p95` / `p99`** percentiles (never mean-only).

| Layer / Operation | Starting Target Budget | Regression Red Alarm |
| --- | --- | --- |
| **Node.js / Fastify Event-Loop Delay** | `p99 < 15 ms` | `> 50 ms` (mandatory synchronous block audit) |
| **API Indexed Single Read (Mongo/SQLite)** | `p95 < 30 ms` (local/LAN) | `> 100 ms` or `COLLSCAN` |
| **API Write + Short Transaction** | `p95 < 80 ms` | `> 250 ms`, lock contention, or retry storms |
| **Vue Web Initial Entry JS (gzip)** | `< 180 KiB` (app shell) | `> 350 KiB` (mandatory route/vendor code-split) |
| **Vue Interaction / Scroll Frame Budget** | `<= 16.6 ms` (60 Hz) / `<= 8.3 ms` (120 Hz) | Long Task `> 50 ms` |
| **SQLite Single Write Transaction** | `p95 < 10 ms` (batched `500-2,000` rows/tx) | `> 50 ms` or WAL file `> 128 MiB` |
| **MongoDB Index Selectivity & Doc Size** | `keysExamined / nReturned <= 2`, doc `< 1 MiB` | `COLLSCAN` or unbounded embedded arrays |

## 2. Commenting Philosophy, Language Priority & Zero-Secret Law

Well-structured code communicates **what** it does through types and names. Comments exist strictly to carry what the compiler and identifiers cannot: **why**, **invariants**, **safety proofs**, and **public contracts**.

### Comment & Documentation Language Priority Law

1. **Repository Default Wins:** If a repository already establishes a consistent comment or documentation language (declared in `AGENTS.md` or `.read/manifest.json`), keep that language. Never mass-translate consistent legacy comments solely for style.
2. **Kucuks Center Fallback:** When unset, source code comments and public doc-comments (`src/`, `crates/`, `packages/`, `lim_*`, `.sql`, `.scss`, `.ps1`, `.sh`, `.h`) use **Canonical Technical English**, and modular Kucuks standards use Canonical Technical English (with project-local `.read/` internal docs following `language.internal`). Code identifiers always use Canonical Domain English.
3. **Zero Mixing Within One File:** Regardless of active repository preference, never mix Turkish and English comments inside the same source file.

### Zero-Secret & Anti-Slop Comment Discipline (`la-writing HARD`)

1. **Zero Secret / PII Leakage:** Never place live tokens, internal IPs, production emails, passwords, personal workstation paths, or customer payloads in comments or doc examples. Use RFC 2606 synthetic values (`example.com`, `ws_demo_01`) only.
2. **Zero AI Slop:** Ban filler adjectives, auxiliary bloat (`ensures that`, `leverages`, `utilizes`, `provides functionality for`), invented benchmarks, and fake conversational chatter (`real talk`, `let's be honest`).
3. **Concision & No ASCII Banners:** Keep inline comments to `1-2` concrete lines. Decorative ASCII banner bars (`// ============`, `# ------------`) and multi-paragraph essays inside source files are forbidden.
4. **Protected Directives:** Never silently remove or weaken `SAFETY:`, `INVARIANT:`, `SPDX-License-Identifier`, `noqa`, `eslint-disable`, `oxlint-disable`, `@ts-expect-error`, `clippy::`, or `kucuks-doc:allow-synthetic` during refactors or cleanup passes.

## 3. Seven-Layer Comment Decision Matrix

| Situation | Decision | Rationale |
| --- | --- | --- |
| **1. Narrating the code** (`// Increment counter by 1`) | **DO NOT WRITE / DELETE** | Zero signal; first noise to rot. |
| **2. Explaining a tangled expression** | **REFACTOR INSTEAD** | Extract a clear predicate (`isWithinGraceWindow`) or pure helper. |
| **3. Commented-out dead code** | **DELETE IMMEDIATELY** | Git history owns deleted code. |
| **4. Author, date, or ticket diary** (`// Fixed by Ali 2026-05`) | **DO NOT WRITE / DELETE** | `git blame` and commit log own history. |
| **5. Non-obvious business rule, upstream quirk, lock/order requirement** | **MANDATORY (`WHY:` / `INVARIANT:`)** | Prevents regressions during future refactors. |
| **6. `unsafe`, type assertion (`as`), security guard, measured perf trade-off** | **MANDATORY (`SAFETY:` / `SECURITY:` / `PERF:`)** | Makes deliberate risk auditable. |
| **7. Public API, package export, composable, schema constraint** | **MANDATORY (TSDoc / Rustdoc / Google Docstring / SQL / SassDoc)** | Powers IDE contracts, API docs, and executable doctests. |

## 4. Standard Structured Comment Tag Protocol

| Tag | Required Meaning |
| --- | --- |
| `WHY:` | Non-intuitive design choice, protocol constraint, or external system quirk. |
| `INVARIANT:` | State, ordering, or locking invariant that refactors must never break. |
| `SAFETY:` | Proof of soundness for Rust `unsafe` blocks, FFI boundaries, or unavoidable type assertions. |
| `SECURITY:` | Authorization boundary, constant-time comparison, injection guard, or secret redaction rationale. |
| `PERF:` | Measured performance rationale behind non-obvious code (`shallowRef`, `prepare_cached`, zero-copy). |
| `COMPAT:` | Temporary workaround for a specific OS, browser, Tauri, or upstream bug (**must include removal trigger**). |
| `FIXME(ISS-*):` | Known temporary defect linked to an open row in `.read/40-development/known-issues.md` (`KUCUKS-MEMORY`). |
| `TODO(owner\|#ref\|until):` | Bare `// TODO: fix` is forbidden. Owner, reference, and concrete closing condition are mandatory. |

## 5. Anti-Rot, PR Reviews & Three-Line ADR Escalation Rule

1. **Anti-Rot Review Rule:** When a code edit invalidates an existing `WHY:` or `INVARIANT:` comment, leaving the stale comment behind is a **P1 review defect**.
2. **PR Descriptions & Code Review Comments (`la-writing HARD`):**
   - Limit PR descriptions to at most three concrete blocks: `Change & Cause`, `Risk & Trade-Off`, and `Proof` (reporting `KUCUKS-TEST 1.0.1` execution tiers honestly).
   - Start review comments directly with verdict and location (`Blocking (src/orders.ts:44):` or `Nit:`), state the failure scenario in one sentence, and give the concrete fix. Drop complimentary filler openings.
3. **Three-Line ADR Escalation Rule:** Whenever an architectural rationale exceeds `3-5` lines of trade-offs, do not embed an essay in code. Open an ADR at `.read/30-decisions/ADR-NNNN-<slug>.md` (template: `../templates/read/core-docs.md`) and link one line in code: `// WHY: See .read/30-decisions/ADR-0014-single-writer-sqlite.md`.

## 6. Cross-Cutting API & Comment Anti-Patterns

Reject these patterns in all new code and touched files:
- Raw `fetch`/`axios` calls scattered inside UI components instead of centralized typed clients.
- Returning raw `error.stack`, database internals, or host file paths in external responses.
- `WHAT`-restating comments, commented-out dead code, decorative ASCII banners, unowned `// TODO`, or secrets/personal paths inside comments.
