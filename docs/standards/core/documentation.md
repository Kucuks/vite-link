---
id: "KUCUKS-DOC"
version: "2.0.0"
category: "core"
status: "active"
profiles: ["S", "M", "L"]
archetypes: ["A", "B", "C", "D", "E", "F"]
tasks: ["docs", "full"]
stacks: []
domains: []
depends_on: ["KUCUKS-GOV"]
legacy_aliases: ["standards/doc-standard.md"]
---

# Kucuks Documentation Topology, Profiles & Lifecycle Standard

Document ID: `KUCUKS-DOC` · Version: `2.0.0` · Effective date: `2026-12-31` · Status: active
Canonical source: `kucuks/standards/core/documentation.md` · Depends on: [KUCUKS-GOV 2.0.0](governance.md)
Companions: `core/documentation-contracts.md`, `core/documentation-gates.md`, `core/documentation-security.md` · Templates: `standards/templates/README.md`

This document defines the predictable, low-overhead, privacy-safe documentation topology shared across Kucuks repositories. **Internal engineering truth (`.read/`)** holds architecture, decisions, active plans, verification catalogs, and operational procedures for developers and AI agents. **Developer/product docs (`docs/`)** hold consumer guides or `ladoc` portal content. **`managedDocFiles`** are Markdown/MDX files governed by link, structure, language, and anti-slop gates; **`secretScanFiles`** cover all Git-tracked non-binary files.

## 1. Profile Selection Engine (`S` / `M` / `L` / `+P`)

When a repository exceeds any quantitative threshold of a profile, promote it to the next tier:

| Profile | Quantitative Criteria | Config File | Allowed Root Markdown Files | `.read/`? | `00-start/agent/`? |
| --- | --- | --- | --- | :---: | :---: |
| **S (Lean)** | `<= 2` apps/packages, single responsibility, `< 10` internal docs, no multi-sprint plans | Optional root `.kucuks-doc.json` | `README.md`, `AGENTS.md` (optional only when `assetRepoOnly: true`), optional `CHANGELOG.md`, `CONTRIBUTING.md`, `SECURITY.md`, `LICENSE`, `LICENSE.md`, `NOTICE.md`, `THIRD-PARTY-NOTICES.md`, `SKILL.md` (skill repo), `THREAT-MODEL.md` (Profile S security repos only), declared `<= 5`-line `CLAUDE.md` pointer | **Forbidden** | No |
| **M (Focused App / SDK / Ops / Hub)** | `1` primary product, SDK, polyglot app, infra hub, or skill factory; `3-25` internal docs needing area routing without full multi-sheet agent split | `.read/manifest.json` (mandatory) | Same as Profile S minus `SKILL.md` and root `THREAT-MODEL.md` (threat models live in `.read/10-governance/threat-model.md`) | **Yes** (sparse numbered buckets) | Optional |
| **L (Platform / Monorepo / Multi-Pillar)** | `>= 2` deployable apps, `>= 5` workspace packages/pillars, `>= 2` hosted products, or `> 25` internal docs requiring task-routed agent sheets | `.read/manifest.json` (mandatory) | Same as Profile M plus declared `subProducts[].agentsFile` | **Yes** (full sparse buckets + `doNotLoad`) | **Yes** |
| **Overlay `+P` (Public Portal)** | Add-on over `M` or `L` strictly when `docsSurface.mode === "public-ladoc-portal"` (`contentRoot: "docs/content"`) | Same as base profile | Same as base profile | Same as base | Same as base |

**Special Manifest Flags (`doc-manifest.v1`):**
- `assetRepoOnly: true` (Profile S only, such as font/asset repos): `AGENTS.md` is optional; `README.md` requires only `Repository Map` and `Security & License` headings.
- `publicPackageReadme: true` (published npm/OSS package repos): allows `readmeMaxLines <= 500`, single-icon cells in feature tables, and exempts consumer path examples (`src/main.ts`) from Check `#8`.

## 2. File Scope Sets, Multi-Product Repos & `docsSurface`

| Scope Set | Exact Covered Files | Exclusions | Enforced Checks |
| --- | --- | --- | --- |
| **`managedDocFiles`** | Allowed root MDs + `.read/**/*.{md,mdx}` + `<docsSurface.contentRoot>/**/*.{md,mdx}` (`mode !== "none"`) + `.agents/skills/**/*.md` + declared `subProducts[]` (`agentsFile`, `readRoot`, `docsRoot`) + optional `extraManagedDocGlobs[]` | `corpusExclusions[]`, `inertUpstreamCorpora[].glob` | Checks `#5`, `#7`, `#8` (internal live-truth subset), `#9`, `#11`, `#12B`, `#17` (`#6` covers `.read/**/*.md` + non-pointer `subProducts[].readRoot/**/*.md` minus `_templates/**` & `corpusExclusions[]`) |
| **`secretScanFiles`** | ALL Git-tracked non-binary files (`git ls-files -z`, `.gitignore`-aware fallback without `.git`), including extensionless files (`Dockerfile*`, `id_*`, `htpasswd`, `Makefile`, `Justfile`, `Caddyfile`, `.npmrc*`, `.env*`); `10 MiB` cap during `check`, unlimited during `archive-move` | Binary files (null-byte check in first `8 KiB`), lock-pinned `inertUpstreamCorpora[].glob`, SHA-256-pinned `securitySyntheticFixtures[]` (items 4-6 JSON fixtures only; items 1-3 never exempt) | Check `#12A` (High-Confidence Secret Scan; never bypassable via `corpusExclusions[]`, `exemptions[]`, or `#9` size cap) |

- **`subProducts[]` Contract:** Multi-product repos declare each sub-product with `id`, `root`, `agentsFile`, `language`, `profile`, `testStandardMode` (`inherit-root | verbatim-copy | reference-only`), optional `pointerOnly` (default `false`), `readRoot`, `areasFile`, `docsRoot`, `testStandardPath`, and `testStandardSha256`. When `pointerOnly: true`, `agentsFile` stays `<= 40` lines pointing into root `.read/` and is exempt from full 5-heading and local `README.md` checks while remaining validated by Checks `#4`, `#5`, `#7`, `#12`, and `#17`.
- **`compat.legacyPaths` Transition:** Temporary tolerance strictly for historical paths with mandatory `compat.retireBy <= today + 180 days`. Grants temporary relief only on Checks `#2` (HTML-comment rule blocks), `#6` (legacy bucket orphans), and `#11` (legacy filenames); never exempts Checks `#4`, `#5`, `#12`, `#14`, or `#16`.

### Four-Mode `docs/` Surface (`docsSurface.mode`)

| `docsSurface.mode` | Purpose & Content Root | Additional Active Checks |
| --- | --- | --- |
| `"none"` | No `docs/` surface (`contentRoot` and nested `docsSurface` keys forbidden) | None |
| `"internal-ops"` | Private operational runbooks and preserved machine receipts (`contentRoot: "docs"`) | Secret, PII, link, local-URI, and Check `#8` live-code grounding |
| `"repo-developer"` | Static in-repo architecture, API, CLI, or user guides (`contentRoot: "docs"`) | Secret, PII, link, and local-URI checks |
| `"public-ladoc-portal"` (`+P`) | External developer portal published via `ladoc` (`contentRoot: "docs/content"`; repo-level `docs/README.md` stays outside `contentRoot`) | Check `#5` portal route/static asset resolution + Check `#13A` (static) + Check `#13B` (compiled `docsSurface.compiledArtifacts`) |

## 3. Canonical Sparse-Bucket `.read/` Topology (Profiles M & L)

Never create empty buckets; open only numbered buckets that hold active documents:

```text
<repo-root>/
├── AGENTS.md                           # Mandatory (except assetRepoOnly): agent operating contract
├── README.md                           # Mandatory: developer quickstart and repo map
├── .gitattributes                      # Mandatory: LF lock (+ *.ps1 CRLF when tracked)
├── .prettierignore                     # Conditional: mandatory when root formatter + verbatim-copy exist
├── .kucuks-doc.json                    # Profile S only (when overriding defaults)
├── .read/                              # Profiles M & L only (FORBIDDEN in Profile S)
│   ├── manifest.json                   # Mandatory (Schema 1: doc-manifest.v1)
│   ├── INDEX.md                        # Mandatory (<= 50 lines): human + agent master map
│   ├── _meta/
│   │   ├── areas.json                  # Mandatory (Schema 2: doc-areas.v1): ownership & routing
│   │   └── archive-map.json            # Optional (Schema 4: doc-archive-map.v1)
│   ├── _templates/                     # Optional: ADR/RFC/runbook templates (exempt from #6)
│   ├── 00-start/
│   │   ├── current-state.md            # Mandatory: updated-in-place factual snapshot
│   │   └── agent/                      # Mandatory Profile L, optional Profile M
│   │       ├── README.md               # <= 45 lines: agent sheet index
│   │       ├── reading.md              # Heading-bounded selective reading discipline
│   │       └── <area>.md               # <= 65 lines: focused per-area sheet
│   ├── 10-governance/
│   │   ├── rules.md                    # Mandatory: repo invariants and Priority-1 governance
│   │   ├── threat-model.md             # Optional: canonical M/L security threat model
│   │   ├── writing-delta.md            # Optional: short repo-specific style delta
│   │   └── standards/                  # Mirrored Kucuks standards via sync_standards.py
│   │       └── test-standardı.md       # Mandatory (M/L): immutable LF KUCUKS-TEST 1.0.1 copy
│   ├── 20-architecture/                # Multi-file bucket requires README.md index
│   ├── 30-decisions/                   # Multi-file bucket requires README.md ADR/RFC ledger
│   ├── 40-development/
│   │   ├── verification-queue.md       # Mandatory (M/L): open verification rows only
│   │   ├── active-plan.md              # Optional: unfinished active plan only
│   │   └── spec-*.md / plan-*.md       # Optional: active specs and implementation plans
│   ├── 50-quality/
│   │   └── verification.md             # Mandatory (M/L): single owner of runnable commands
│   ├── 60-operations/                  # Multi-file bucket requires README.md index (runbooks)
│   ├── 70-release/                     # Release checklists and release-note workflows
│   └── 80-reference/                   # Multi-file bucket requires README.md index (glossaries, ai-control-map)
├── docs/                               # Only when docsSurface.mode !== "none"
└── .artifacts/                         # Git-ignored Tier 1 transient run outputs
```

### Bucket Boundaries, Dual Directory-Link Law & Banned Legacy Trees

- **Single-Owner Rule:** Never copy runnable verification commands, architectural constraints, or rules across files; secondary files link strictly to the single owner.
- **Multi-File Bucket Index:** Whenever `20-architecture/`, `30-decisions/`, `60-operations/`, or `80-reference/` holds `>= 2` documents, maintain a concise `README.md` index (ADR/RFC status ledger in `30-decisions/`).
- **Dual Directory-Link Law (Check `#5`):**
  1. **Inside `.read/`** (and non-pointer `subProducts[].readRoot`): any directory link must resolve explicitly to `<dir>/README.md`.
  2. **Outside `.read/`** (root `README.md`, `extraManagedDocGlobs[]`, non-portal `docs/`): directory links resolve to an existing directory inside the repo verified by `realpath`.
- **Banned Legacy Trees (Check `#10`):** Standardized repos forbid `.read/90-history/`, `.read/archive/`, `.read/test-results/`, `.read/change-log/{active,batches,receipts}/`, root `FINAL-DEVELOPMENT-REPORT.md`, and nested `**/development/.read/`.

## 4. Canonical Standard Footers (Consumer Routing Contract)

Active repositories place verbatim standard references at the end of root `AGENTS.md` (and `.read/INDEX.md` in Profiles M/L) using valid relative paths (`path.posix.relative`):

- **`KUCUKS-TEST 1.0.1` (`verbatim-copy` / `inherit-root`, mandatory M/L, Check `#4`):**
  ```markdown
  Ortak test politikası: [Kucuks Test Standardı 1.0.1](<relative-path/test-standardı.md>). Benimsenen teknik sürüm `KUCUKS-TEST 1.0.1`; belge kabulü mevcut test uyumunun veya runtime başarısının kanıtı değildir. Güncel kullanıcı duraklatmaları geçerlidir. Bu referans komut çalıştırma veya erişim izni vermez; mevcut izin/onay/duraklatma kuralları önceliklidir.
  ```
- **`KUCUKS-TEST 1.0.1` (`reference-only`, Profile S default):**
  ```markdown
  Ortak test politikası: `KUCUKS-TEST 1.0.1` (kanonik kaynak: `kucuks/standards/test-standardı.md`). Benimsenen teknik sürüm `KUCUKS-TEST 1.0.1`; belge kabulü mevcut test uyumunun veya runtime başarısının kanıtı değildir. Güncel kullanıcı duraklatmaları geçerlidir. Bu referans komut çalıştırma veya erişim izni vermez; mevcut izin/onay/duraklatma kuralları önceliklidir.
  ```
- **Modular v2 Mirror Reference (Profiles M/L using `scripts/sync_standards.py`):**
  ```markdown
  Shared Kucuks Standards v2 (read-only local mirror of `kucuks/standards/`): [Local Standards Index](.read/10-governance/standards/INDEX.md). Adopting these documents is not proof of current compliance and grants no permission to run commands, edit code, commit, push, or deploy; active approval, permission, and pause rules take precedence.
  ```

## 5. Five-Step Repository Setup Protocol

Copy-paste starter files for all steps live in `standards/templates/` (`templates/agents/profile-ml-en.md`, `templates/read/manifest.json`, `templates/configs/gitattributes`; full list in `standards/templates/README.md`):

1. **Select Profile & Surface:** Classify `S`, `M`, `L` (+ optional `+P`), lock `language.internal` (`en` or `tr`), and lock `docsSurface.mode`.
2. **Create Core Files:**
   - **Profile S:** `README.md`, `AGENTS.md` (unless `assetRepoOnly`), `.gitattributes`, optional `.kucuks-doc.json`.
   - **Profile M:** `README.md`, `AGENTS.md`, `.gitattributes`, conditional `.prettierignore`, `.read/{manifest.json,INDEX.md,_meta/areas.json,00-start/current-state.md,10-governance/rules.md,40-development/verification-queue.md,50-quality/verification.md}` plus mirrored standards via `scripts/sync_standards.py`.
   - **Profile L:** All Profile M files plus `.read/00-start/agent/{README.md,reading.md,<area>.md}`.
3. **Wire Footers & Area Map:** Add verbatim `KUCUKS-TEST 1.0.1` and v2 standard links to `AGENTS.md` / `.read/INDEX.md`; populate `.read/_meta/areas.json` ensuring every `ownerPaths` glob matches `>= 1` live path.
4. **Lock Line Endings, Formatters & Privacy:** Apply `.gitattributes` LF lock (+ `*.ps1` CRLF), renormalize existing CRLF files (`git add --renormalize`), protect verbatim mirrors in `.prettierignore`, strip personal workstation paths and tracked `.artifacts/`, and move closed `> 256 KiB` plans to Tier 2 archive.
5. **Verify Mechanically:** Run `kucuks-doc check --strict` (when installed) and `scripts/sync_standards.py sync --check` to confirm zero schema, link, budget, or SHA-256 parity drift.

## 6. Exemption Governance, 90-Day Hygiene & SemVer Evolution

- **Time-Bounded Scoped Exemptions (`exemptions[]` & `compat.retireBy`):** Every exemption targets a specific rule (`KDOC-001..017`, never `KDOC-012A`), names a narrow path scope (global `**` wildcard banned), records rationale and owner, and expires at `reviewBy <= today + 180 days` (valid ISO calendar date). Expired or over-horizon entries fail Check `#16` (`KDOC-016`).
- **90-Day Hygiene Cycle:** Quarterly, close or re-approve expiring exemptions, move completed plans to Tier 2 archive, and refresh `current-state.md` and `verification-queue.md`.
- **SemVer Transition Window:** Major schema or standard transitions (`v1 -> v2`) maintain at least a `90`-day or `2-MINOR` dual-schema window before retiring v1 contracts.
