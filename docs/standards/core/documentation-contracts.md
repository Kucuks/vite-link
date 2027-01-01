---
id: "KUCUKS-DOC-CONTRACTS"
version: "2.0.0"
category: "core"
status: "active"
profiles: ["S", "M", "L"]
archetypes: ["A", "B", "C", "D", "E", "F"]
tasks: ["docs", "full"]
stacks: []
domains: []
depends_on: ["KUCUKS-DOC"]
legacy_aliases: ["standards/doc-standard.md"]
---

# Kucuks Documentation Contracts: Multi-Agent, Budgets, Schemas & Archives

Document ID: `KUCUKS-DOC-CONTRACTS` · Version: `2.0.0` · Effective date: `2026-12-31` · Status: active
Canonical source: `kucuks/standards/core/documentation-contracts.md` · Depends on: [KUCUKS-DOC 2.0.0](documentation.md)

This document owns multi-agent discovery alignment, line/byte startup budgets, bilingual EN/TR structural templates, the 5-step language resolver, the 11 frozen v1 JSON schemas, and the 3-tier archive lifecycle (including the `LIM` storage exception).

## 1. Multi-Agent Compatibility Matrix

| Agent / Tool | Discovery Files | Canonical Integration | Strictly Forbidden |
| --- | --- | --- | --- |
| **Antigravity (Gemini)** | `AGENTS.md` + `.agents/skills/` + `~/.gemini/antigravity/skills` | Root `AGENTS.md` + `la-doc-architect` + `kucuks-doc context` | Parallel `GEMINI.md` rule duplicate |
| **OpenAI Codex** | `AGENTS.md` + `~/.codex/skills/` + optional portable `.codex/config.toml` | Root `AGENTS.md` + optional `Direct App & CLI Channels` + portable `.codex/config.toml` or `config.example.toml` (`0` local paths/secrets) | Undocumented `AGENTS.override.md`, machine-specific `.codex/config.toml`, tracked `.codex/` dumps |
| **Claude Code** | `CLAUDE.md` + `~/.claude/skills/` | Optional `<= 5`-line root `CLAUDE.md` pointer (`See AGENTS.md`; declared in `agentPointers`, template: `standards/templates/agents/claude-pointer.md`) | Copying rules into `CLAUDE.md`; secrets in `.claude/launch.json` |
| **Cursor** | `.cursor/rules/*.mdc` + `~/.cursor/skills/` | Optional `<= 8`-line `.cursor/rules/kucuks-pointer.mdc` (`alwaysApply: true`, template: `standards/templates/agents/cursor-pointer.mdc`) | Legacy `.cursorrules` and duplicated prose rules |
| **LaxAI** | Desktop profile launcher | Launches target agent in repo and inherits its discovery | Parallel `LaxAI`-specific rule files |

## 2. Line, Byte & Session Startup Budgets

Turkish UTF-8 multi-byte characters receive a `+10%` byte allowance on `AGENTS.md` and session startup caps:

| Document / Scope | Line Cap | Byte Cap (`en`) | Byte Cap (`tr`) |
| --- | :---: | :---: | :---: |
| **`AGENTS.md` (Profile S)** | `<= 80` | `<= 4,500 B` | `<= 4,950 B` |
| **`AGENTS.md` (Profile M)** | `<= 100` | `<= 6,500 B` | `<= 7,150 B` |
| **`AGENTS.md` (Profile L)** | `<= 120` | `<= 8,500 B` | `<= 9,350 B` |
| **`subProducts[].agentsFile` (`pointerOnly: true`)** | `<= 40` | Subject to profile cap | Subject to profile cap |
| **`README.md` (default)** | `<= 120` | - | - |
| **`README.md` (`publicPackageReadme: true`)** | `<= 500` | - | - |
| **`.read/INDEX.md`** | `<= 50` | - | - |
| **`.read/00-start/agent/README.md`** | `<= 45` | - | - |
| **`.read/00-start/agent/<area>.md`** | `<= 65` | - | - |
| **Profile L static startup budget (per area `A`)** | - | `<= 16,000 B` | `<= 17,600 B` |
| **Single tracked managed doc (Check `#9`)** | - | `<= 256 KiB` (`262,144 B`) | `<= 256 KiB` (`262,144 B`) |

Profile L startup formula: `bytes(AGENTS.md) + bytes(.read/INDEX.md) + sum(bytes(slice(d)) for d in A.docs) <= sessionStartupMaxBytes`. When conditional companions push total above `20,000 B` (`en`) or `22,000 B` (`tr`), emit `WARN`.

## 3. Bilingual Required Document Structures (EN & TR)

| Document | Required Sections / Columns (`targetLang === "en"`) | Required Sections / Columns (`targetLang === "tr"`) |
| --- | --- | --- |
| **`AGENTS.md`** | `## Session Entry`, [`## Direct App & CLI Channels` opt.], `## Do-Not-Load Blocklist`, `## Global Invariants`, `## Verification & Authority Boundaries`, `## Documentation Ownership` | `## Oturum Girişi`, [`## Doğrudan Uygulama ve CLI Kanalları` opt.], `## Yüklenmeyecek Dosyalar`, `## Küresel Değişmezler`, `## Doğrulama ve Yetki Sınırları`, `## Dokümantasyon Sahipliği` |
| **`README.md`** *(case/space normalized; `assetRepoOnly` requires only `Repository Map` + `Security & License`)* | `## Prerequisites` (`Requirements`\|`Compatibility`), `## Quickstart` (`Quick Start`\|`Development`\|`Installation`), `## Repository Map` (`Repository layout`\|`Workspace Layout`\|`Folder Structure`), `## Common Commands` (`Commands`\|`Quick Commands`\|`Usage`), `## Documentation Map` (`Documentation`\|`Verification & Documentation`\|`Documentation Entry Points`), `## Security & License` (`Security` + `License`/`Distribution`) | `## Önkoşullar` (`Gereksinimler`\|`Uyumluluk`), `## Hızlı Başlangıç` (`Kurulum`), `## Depo Haritası` (`Klasör Yapısı`\|`Çalışma Alanı`), `## Ortak Komutlar` (`Komutlar`\|`Hızlı Komutlar`), `## Dokümantasyon Haritası` (`Belgeler`\|`Dokümantasyon`), `## Güvenlik ve Lisans` (`Güvenlik` + `Lisans`) |
| **ADR (`30-decisions/ADR-*`)** | Line 1 YAML frontmatter `{ id: "ADR-NNNN", status: "proposed"\|"accepted"\|"deprecated"\|"superseded"\|"rejected", date: "YYYY-MM-DD", owner, supersededBy? (required when superseded) }` + `## Context`, `## Decision`, `## Alternatives Considered`, `## Consequences` | Same YAML frontmatter + `## Bağlam`, `## Karar`, `## Değerlendirilen Alternatifler`, `## Sonuçlar` |
| **RFC (`30-decisions/RFC-*`)** | Line 1 YAML frontmatter `{ id: "RFC-NNNN", status: "draft"\|"in-review"\|"accepted"\|"rejected"\|"withdrawn", date: "YYYY-MM-DD", owner }` + `## Problem`, `## Proposal`, `## Risks & Rollback` | Same YAML frontmatter + `## Sorun`, `## Öneri`, `## Riskler ve Geri Alma` |
| **Runbook (`60-operations/*`)** | `## Prerequisites`, `## Procedure`, `## Verification`, `## Failure Handling`, `## Rollback` | `## Önkoşullar`, `## İşlem Adımları`, `## Doğrulama`, `## Hata Yönetimi`, `## Geri Alma` |
| **`verification-queue.md`** | `ID \| Scope \| Command \| Status \| Cause / Prerequisite \| Owner \| Reopen Condition` (`Status`: `NOT_RUN\|BLOCKED\|FAIL\|STALE\|FLAKY\|SKIPPED`; delete row on `PASS`) | `ID \| Kapsam \| Komut \| Durum \| Neden / Önkoşul \| Sahip \| Yeniden Açma Koşulu` (`Durum`: same 6 statuses) |

## 4. Five-Step Target-Language Resolution Algorithm (Check `#17`)

Each file in `managedDocFiles` resolves its target language deterministically in five steps:

1. File sits inside a declared `subProducts[]` root -> **`subProduct.language`**.
2. File is root `README.md` -> **`language.readme ?? language.internal`**.
3. File sits under `<docsSurface.contentRoot>/**`:
   - If `language.public` is unset or empty -> **`language.internal`**;
   - If path starts with `<contentRoot>/<locale>/` and `<locale>` is in `language.public[]` -> **`<locale>`**;
   - If `language.public.length === 1` -> **`language.public[0]`**;
   - If `language.public.length > 1` with no `<locale>/` prefix (bilingual directory) -> skip opposite-language stopword check.
4. File sits under `.agents/skills/**` or root `SKILL.md` -> skip opposite-language stopword check (portable skills carry bilingual triggers).
5. All remaining `managedDocFiles` (`.read/**`, root `AGENTS.md`, `extraManagedDocGlobs[]`) -> first matching `language.extra[]` rule (`"en"` / `"tr"` enforced; `"bilingual"` skips stopword check), fallback **`language.internal`**.

**Classifier & Footer Stripping:** Strip code blocks, inline code, links, blockquotes, verbatim standard mirrors, and canonical Turkish `KUCUKS-TEST` / `KUCUKS-DOC` / `KUCUKS-ENG` footers first. Any prose paragraph of `>= 25` words with opposite-language stopword ratio `>= 0.70` AND `>= 6` opposite-language stopwords fails `KDOC-017`. Entrypoints (`AGENTS.md`, `README.md`, `.read/INDEX.md`, `00-start/`, `50-quality/verification.md`) stay strictly monolingual in their target language.

## 5. Machine Contracts: 11 Frozen v1 Schemas + v2 Registry Schema

All schemas use JSON Schema Draft 2020-12 under [standards/schemas/](../schemas/doc-manifest.v1.schema.json), accept `"$schema"`, enforce `additionalProperties: false`, back `format` rules with regex `pattern`, and pair every `if` block with explicit `required`:

| # | Schema File | `schema` Constant | Purpose |
| :---: | --- | --- | --- |
| 1 | [doc-manifest.v1.schema.json](../schemas/doc-manifest.v1.schema.json) | `kucuks.doc.manifest.v1` | `.read/manifest.json` (M/L) or `.kucuks-doc.json` (S) |
| 2 | [doc-areas.v1.schema.json](../schemas/doc-areas.v1.schema.json) | `kucuks.doc.areas.v1` | `.read/_meta/areas.json`: `ownerPaths`, `docs[]`, `conditionalCompanions[]`, `verification[]` |
| 3 | [doc-archive-receipt.v1.schema.json](../schemas/doc-archive-receipt.v1.schema.json) | `kucuks.doc.archive-receipt.v1` | `<archive>/development/YYYY-MM-DD/<task-id>/manifest.json` SHA-256 receipt |
| 4 | [doc-archive-map.v1.schema.json](../schemas/doc-archive-map.v1.schema.json) | `kucuks.doc.archive-map.v1` | `.read/_meta/archive-map.json` tracked archive index |
| 5 | [doc-report.v1.schema.json](../schemas/doc-report.v1.schema.json) | `kucuks.doc.report.v1` | `kucuks-doc check --format json` output |
| 6 | [doc-context.v1.schema.json](../schemas/doc-context.v1.schema.json) | `kucuks.doc.context.v1` | `kucuks-doc context --format json` budgeted startup bundle |
| 7 | [doc-local-config.v1.schema.json](../schemas/doc-local-config.v1.schema.json) | `kucuks.doc.local-config.v1` | Git-ignored `.local/doc-kit.json` machine config |
| 8 | [doc-adapter-request.v1.schema.json](../schemas/doc-adapter-request.v1.schema.json) | `kucuks.doc.adapter.request.v1` | `kucuks.doc.adapter.v1` stdin payload |
| 9 | [doc-adapter-response.v1.schema.json](../schemas/doc-adapter-response.v1.schema.json) | `kucuks.doc.adapter.response.v1` | `kucuks.doc.adapter.v1` stdout response |
| 10 | [doc-archive-move-result.v1.schema.json](../schemas/doc-archive-move-result.v1.schema.json) | `kucuks.doc.archive-move-result.v1` | `kucuks-doc archive-move --format json` result |
| 11 | [ladoc-docs-graph.v1.schema.json](../schemas/ladoc-docs-graph.v1.schema.json) | `ladoc.docs-graph.v1` | Compiled `+P` portal graph (Check `#13B`) |
| 12 | [standards-registry.v2.schema.json](../schemas/standards-registry.v2.schema.json) | `kucuks.standards.registry.v2` | Machine-generated `standards/registry.json` modular catalog |

## 6. Three-Tier Archive Lifecycle & `LIM` Storage Exception

| Tier | Location | Data Class | Tracked in Git? | Clone Dependency? | Method / Rule |
| --- | --- | --- | :---: | :---: | --- |
| **Tier 1: Transient** | Git-ignored `.artifacts/<run-id>/` | Debug logs, temporary run outputs | Never | Never | Rotated locally |
| **Tier 2: Local Dev Archive (Non-LIM)** | `../archive/<lowercase-slug>/development/<YYYY-MM-DD>/<task-id>/` | Closed audits, retired plans, pre-cleanup snapshots | Never | Never (`optional: true`) | `kucuks-doc archive-move` / `archive-restore` (Schemas 3 & 4); never mutate `historical: true` records |
| **Tier 2-LIM: Local LIM Archive** | `G:\LIM\archive\development\<YYYY-MM-DD>\<task-id>\` (or `F:\LIM\archive\...`; never `G:\Projects\archive\`) | Closed LIM docs/plans requiring local retention | Never | Never | `LIM` omits `manifest.archive` and passes `--dest G:\LIM\archive` (`archiveMapUpdated: false`) |
| **Tier 3: Cloud Cold Vault** | `lim_ultra_30tb:LIM-Cold-Vault/` (30 TB Google AI Ultra) | Multi-GB raw PDFs, datasets, cold model archives | Never | Never | `rclone` STREAM (`>= 20 TB` quota lock + MD5/size check); zero local mirror, zero OneDrive, zero personal PC data |

### Atomic Archive & `> 256 KiB` Remediation Invariants

- **`archive-move` Sequence:** (1) Confine every `--source` via `realpath`; (2) run unlimited-size `64 KiB`/`4 KiB` streaming secret scan on all non-binary files (abort with `KDOC-019` on any hit); (3) require clean `git status --porcelain -z` and `250 ms` `(mtime, size)` stability; (4) acquire `<archive-root>/.archive-move.lock`; (5) copy into `<task-id>.tmp/` -> verify dual SHA-256 -> write Schema 3 `manifest.json` -> atomic directory rename -> idempotent `archive-map.json` update -> remove sources (`git rm`/`unlink`) and prune empty dirs -> release lock. Never rewrite Git history without separate approval.
- **`archive-restore` Sequence:** Acquire lock, reject traversal/symlink escapes on both archive and destination paths, verify SHA-256, refuse overwriting modified targets without `--force`, and prune the matching `archive-map.json` entry.
- **`> 256 KiB` Document Split:** Split large living architecture/reference docs by domain under a bucket `README.md`; extract closed history from bloated plans into `.artifacts/` and archive to Tier 2; archive retired audits directly to Tier 2.
