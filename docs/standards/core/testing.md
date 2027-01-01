---
id: "KUCUKS-TEST-BRIDGE"
version: "2.0.0"
category: "core"
status: "active"
profiles: ["S", "M", "L"]
archetypes: ["A", "B", "C", "D", "E", "F"]
tasks: ["code", "docs", "deploy", "full"]
stacks: []
domains: []
depends_on: ["KUCUKS-GOV"]
legacy_aliases: ["standards/test-standardı.md"]
---

# Kucuks Testing Standard v2 Routing Bridge

Document ID: `KUCUKS-TEST-BRIDGE` · Version: `2.0.0` · Effective date: `2026-12-31` · Status: active
Normative locked specification: [Kucuks Test Standardı 1.0.1](../test-standardı.md) (`KUCUKS-TEST 1.0.1`, immutable SHA-256 `94d08ead9057790909921becbdffd5b5845894b60f6d4cdde2d96b5d6a736fff`)

This compact bridge routes agents and tools in Kucuks Standards v2 to the frozen, byte-locked normative specification [Kucuks Test Standardı 1.0.1](../test-standardı.md). Never modify `standards/test-standardı.md`; `scripts/sync_standards.py` enforces its exact SHA-256 lock on every registry check and consumer sync.

## 1. Preserved Placement & Separation Rules

- **TypeScript / JavaScript:** Singular `test/` tree (`test/unit/`, `test/integration/`, `test/contract/`, `test/security/`, `test/fixtures/`); never place test files inside `src/`.
- **Rust:** Inline unit tests in `#[cfg(test)]` modules plus integration suites in `tests/`.
- **Python:** Dedicated `tests/` tree (`tests/conftest.py`, `tests/test_*.py`).
- **Separate Gates:** Lint, typecheck (`tsc --noEmit`, `vue-tsc --noEmit`, `basedpyright`, `cargo check`), architectural boundary checks, and behavioral test execution are distinct gates; never collapse them into a single undifferentiated pass claim.

## 2. Eight Canonical Status Codes & `V0..V4` Claim Ceilings

Every test report, verification queue row, and feature ledger entry uses strictly these eight canonical tokens from `KUCUKS-TEST 1.0.1`:

| Token | Meaning | Allowed In Claimed `PASS`? |
| --- | --- | :---: |
| `PASS` | Executed on current revision and all assertions succeeded | Yes (within executed tier) |
| `FAIL` | Executed and failed | No |
| `BLOCKED` | External dependency, permission, or runtime precondition prevented execution | No |
| `NOT_RUN` | Intentionally unexecuted or paused | No |
| `SKIPPED` | Explicitly bypassed with documented rationale | No |
| `N/A` | Surface or layer does not exist in target system | Yes (with rationale) |
| `STALE` | Verified on an earlier revision before touched or coupled files changed | No |
| `FLAKY` | Nondeterministic pass/fail across identical inputs; root cause unresolved | No |

- **Claim Ceiling Honesty (`V0..V4`):** `source-written`, `executed`, and `release-qualified` are strictly distinct states. Passing isolated unit/mock checks (`V1`) never certifies integration, real-DB, browser, or live-host behavior (`V2..V4`). Record explicit `no_claim` boundaries and log every unexecuted or paused check in `.read/40-development/verification-queue.md`.

## 3. Verbatim Footer & Mirroring Contract

- Profile M and L repositories mirror an unmodified UTF-8 LF copy of `standards/test-standardı.md` via `scripts/sync_standards.py sync` (default `.read/10-governance/standards/test-standardı.md`), protect it in `.prettierignore`, and retain the verbatim `KUCUKS-TEST 1.0.1` footer in `AGENTS.md` and `.read/INDEX.md`.
- For full test taxonomy, double/fixture isolation rules, run receipt formats (`test/registry/`, `test/results/`, `validation/latest/`), and flaky quarantine rules, read [Kucuks Test Standardı 1.0.1](../test-standardı.md) directly.
