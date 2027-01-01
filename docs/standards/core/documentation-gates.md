---
id: "KUCUKS-DOC-GATES"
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

# Kucuks Documentation Validation Gates (`KDOC-001..023`) & Anti-Slop Rules

Document ID: `KUCUKS-DOC-GATES` · Version: `2.0.0` · Effective date: `2026-12-31` · Status: active
Canonical source: `kucuks/standards/core/documentation-gates.md` · Depends on: [KUCUKS-DOC 2.0.0](documentation.md)

This document defines the 17 deterministic documentation validation checks (`KDOC-001..017`), 6 operational error codes (`KDOC-018..023`), the Turkish-safe GFM anchor algorithm, `+P` portal route and MDC detectors, live-code grounding, and Tier-A/Tier-B anti-slop lexicons.

## 1. Seventeen Mandatory Checks x Four Profiles Matrix

`REQ` = Mandatory · `COND` = Conditional · `N/A` = Not Applicable.

| # | Check ID | Code | S | M | L | `+P` | Deterministic Contract |
| :---: | --- | :---: | :---: | :---: | :---: | :---: | --- |
| 1 | `root-md-cap` | `KDOC-001` | REQ | REQ | REQ | REQ | Enforces root MD allowlist; rejects undeclared nested `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, or `AGENTS.override.md` outside `allowedSubdirAgents[]` and `subProducts[]`. |
| 2 | `agents-budget-and-purity` | `KDOC-002` | COND | REQ | REQ | REQ | Enforces profile line/byte cap (`+10%` TR), target-language H2 headings, zero `@[...]` imports, zero HTML-comment rule blocks (outside `compat.legacyPaths`), and valid entry links. `pointerOnly: true` sub-products stay `<= 40` lines pointing to root `.read/`. |
| 3 | `manifest-and-areas-schema` | `KDOC-003` | COND | REQ | REQ | REQ | Draft 2020-12 schema check; validates `entrypoints.*`, unique `areas[].id` and `verification[].id`, `ownerPaths` matching `>= 1` live path, `docs[].path` + `heading`, `conditionalCompanions[].docs[]`, runner-specific `verification[]` targets (`bun`/`npm`: `package.json` + script; `cargo`/`go`: manifest; `just`: justfile; else `file`), rejects ReDoS-unsafe `staleTokens[].regex`, and rejects root/locale wildcard or authored-content `generatedRoutePrefixes[]`. |
| 4 | `standard-sha256-parity` | `KDOC-004` | COND | REQ | REQ | REQ | Verifies `KUCUKS-TEST 1.0.1` (and configured `verbatim-copy` mirrors) LF SHA-256 parity plus verbatim relative footers in `AGENTS.md`, `.read/INDEX.md`, and `subProducts[]`. `N/A` only when `assetRepoOnly` omits `AGENTS.md`. |
| 5 | `links-and-anchors` | `KDOC-005` | REQ | REQ | REQ | REQ | `realpath` repo confinement; Turkish-safe GFM anchors (§2); bans `file://` and local drive URIs in links; requires slash-normalized case-insensitive prefix allowlisting (`allowedLocalPathLiterals[]`) for workstation prefixes in non-fenced inline code (standard Linux FHS `/etc/`, `/var/`, `/opt/`, `/usr/`, `/root/`, `/mnt/`, `/run/`, `/srv/`, bare `` `file://` ``, and ellipsis placeholders allowed); Dual Directory-Link Law; `+P` portal route and `<publicRoot>` asset resolution (§3). |
| 6 | `zero-orphans` | `KDOC-006` | N/A | REQ | REQ | REQ | File-link BFS from `AGENTS.md`, `README.md`, `.read/INDEX.md`, `_meta/areas.json#docs`, and `conditionalCompanions[].docs` must reach `100%` of `.read/**/*.md` (excluding `_templates/**`, `corpusExclusions`, `compat.legacyPaths`). |
| 7 | `prose-anti-slop` | `KDOC-007` | REQ | REQ | REQ | REQ | Enforces §6 Tier-A (or opt-in Tier-A+B) banned lexicons, decorative emoji ban, and `<= 2` em-dashes per CommonMark paragraph or list item. |
| 8 | `live-code-grounding` | `KDOC-008` | COND | REQ | REQ | REQ | Validates backticked relative repo paths and root manifests in the internal live-truth subset (§4), plus optional `grounding.adapters[]`. |
| 9 | `routing-and-doc-size-caps` | `KDOC-009` | REQ | REQ | REQ | REQ | Enforces line/byte caps, Profile L per-area static startup budget (`16 KB` EN / `17.6 KB` TR), and `<= 256 KiB` cap per managed doc. |
| 10 | `active-plan-sprawl` | `KDOC-010` | N/A | REQ | REQ | REQ | Rejects completed/retired plans (`done\|completed\|retired`) under `40-development/` and banned legacy folders (`.read/90-history/`, `.read/archive/`, `.read/test-results/`, etc.). |
| 11 | `filename-and-portability` | `KDOC-011` | REQ | REQ | REQ | REQ | Enforces kebab-case (`ADR-NNNN-*`, `RFC-NNNN-*`, standard uppercase OSS names, `package.json#files` exceptions), Unicode NFC, UTF-8 no-BOM, LF, `.gitattributes` LF lock, conditional `.prettierignore`, and NTFS reserved names + `<= 220`-char relative path cap. |
| 12 | `security-and-prompt-injection` | `KDOC-012` | REQ | REQ | REQ | REQ | **12A:** streaming secret scan over `secretScanFiles` (unexemptable). **12B:** PII, workstation paths, invisible Unicode, bang-backtick, and prompt-injection scan over `managedDocFiles` + `.agents/skills/**` (`core/documentation-security.md`). |
| 13 | `public-private-boundary` | `KDOC-013` | N/A | N/A | N/A | **REQ** | **13A (Static):** bans `.read/` links, internal queue/sprint terms, and private URLs inside `<contentRoot>`. **13B (Compiled):** validates Schema 11 (`ladoc.docs-graph.v1`) against `fixture`/`/.read/` leaks and scans `llms.txt`/`llms-full.txt` for unresolved MDC directives (§5). |
| 14 | `scratch-and-bloat-guard` | `KDOC-014` | REQ | REQ | REQ | REQ | Rejects tracked `.artifacts/`, `.temp/`, `.codex-tmp/`, `.reports/`, `.agents/tmp/`, and `.codex/` dumps (allows only `.codex/config.example.toml` or portable zero-secret/zero-local-path `.codex/config.toml`). |
| 15 | `workspace-skills-integrity` | `KDOC-015` | COND | COND | COND | COND | Validates `.agents/skills/*/SKILL.md` and root `SKILL.md` YAML frontmatter, `name == dir`, `description <= 1024`, zero vendor home paths, flat `references/`, and zero orphan references. |
| 16 | `stale-token-and-exemption-expiry` | `KDOC-016` | COND | REQ | REQ | REQ | Rejects configured `staleTokens[]`, invalid ISO dates (`2026-02-31`), expired or `> today + 180d` `exemptions[].reviewBy` / `compat.retireBy`, and global `**` wildcards. |
| 17 | `language-and-structure` | `KDOC-017` | COND | REQ | REQ | REQ | Enforces 5-step language resolution, target-language headings/ADR/RFC frontmatter, 6-status open verification queue, and footer-stripped opposite-language stopword check. |

**Operational Exit Codes:** `KDOC-018` (`ADAPTER_OR_GATE_BLOCKED`, exit `3`), `KDOC-019` (`ARCHIVE_SECRET_ABORT`, exit `1`), `KDOC-020` (`ARCHIVE_HASH_MISMATCH`, exit `2`), `KDOC-021` (`ARCHIVE_DIRTY_OR_LOCKED`, exit `3`), `KDOC-022` (`BINARY_TRUST_FAILURE`, exit `2`), `KDOC-023` (`CUSTOM_GATE_FAILED`, exit `1`).

## 2. Turkish-Safe `github-slugger` GFM Anchor Algorithm (Check `#5`)

1. Split inline code spans first (preserving `<...>`, `*`, `~`, `_` inside code); outside code spans, strip `[label](url)` -> `label`, raw HTML tags, and `*`/`~` emphasis, then unwrap backticks.
2. Apply Unicode `NFC`, map `İ` (`U+0130`) -> `i`, run locale-independent `.toLowerCase()`, and map `i\u0307` -> `i`.
3. Trim whitespace, drop every character outside Unicode letters, numbers, space, tab, `_`, and `-` (`unicodedata.category(ch)[0] in ("L", "N")`), and replace each single space/tab with `-` without collapsing consecutive hyphens.
4. Deduplicate repeated anchors on the same page using `-1`, `-2` suffixes.
5. Decode link `#fragment` via `decodeURIComponent` (emit `KDOC-005` on malformed `%` escape), then apply `NFC` -> `İ -> i` -> `.toLowerCase()` -> `i\u0307 -> i`.

## 3. `+P` Portal Route & Static Asset Resolution (Check `#5`)

When `docsSurface.mode === "public-ladoc-portal"`, root-relative links starting with `/` inside `<contentRoot>` strip trailing `/` (root `/` -> `<contentRoot>/index.{md,mdx}`) and must resolve via at least one of four layers:

1. `<contentRoot><route>.{md,mdx}` or `<contentRoot><route>/index.{md,mdx}` (verifying `#anchor` when present).
2. Static portal asset `<publicRoot><route>` (`publicRoot` defaults to `<dirname(contentRoot)>/public`, such as `docs/public/openapi.json`).
3. Exact match inside `docsSurface.generatedRoutesFile` (Schema 11 JSON nodes with `publication === "public"` and `provenance === "generated"`, OR newline-delimited UTF-8 LF routes starting with `/`).
4. Prefix match inside `docsSurface.generatedRoutePrefixes[]` (Check `#3` blocks root/locale wildcards and directories containing authored `.md`/`.mdx` files).

## 4. Internal Live-Truth Path Grounding (Check `#8`)

Check `#8` runs strictly on the internal live-truth subset of `managedDocFiles`: `AGENTS.md`, `.read/**` (excluding `40-development/**`, `30-decisions/RFC-*`, non-`accepted` ADRs, `10-governance/standards/**`, and `corpusExclusions`), `internal-ops` `docs/`, `extraManagedDocGlobs[]`, and root `README.md` when `publicPackageReadme !== true`. `CHANGELOG.md`, verbatim standard mirrors, consumer `repo-developer`/`public-ladoc-portal` `docs/`, and `publicPackageReadme: true` `README.md` are excluded.

- Backticked relative paths containing `/` or `\` (excluding drive prefixes `[A-Za-z]:[/\\]`) normalize `\` -> `/`; when the first segment matches an existing top-level repo folder, verify on-disk existence.
- Bare root manifests (`package.json`, `Cargo.toml`, `pyproject.toml`, `go.mod`) are checked only if that manifest exists at the target repo root.
- Skip placeholders (`<...>`, `{...}`, `*`, `...`, `example`, `ornek-`), `.gitignore`-matched runtime paths, `doNotLoad[]`, and fenced code blocks (except inside `50-quality/verification.md`).

## 5. `+P` Compiled Portal Artifacts & MDC Detector (Check `#13B`)

- When `docsSurface.compiledArtifacts.docsGraphPath` exists on disk, validate it against Schema 11 ([ladoc-docs-graph.v1.schema.json](../schemas/ladoc-docs-graph.v1.schema.json)); any node with `publication === "public"` and `provenance === "fixture"`, or a `route` starting with `/.read/`, fails `KDOC-013`.
- Scan `llms.txt` and `llms-full.txt` under `docsSurface.compiledArtifacts.llmsTxtDir` outside code fences and inline code with two ECMAScript regexes (any hit fails `KDOC-013`):
  - Block MDC directives (column 0 and indented nested blocks): `/^[ \t]*:{2,}[a-zA-Z][\w-]*/gm`
  - Inline MDC components (zero false positives on URLs, `key:value`, `foo:bar[0]`, `std::vector{1}`, and `::block`): `/(?<![:\w/]):[a-zA-Z][\w-]*(?:\[[^\]\n]*\](?:\{[^}\n]*\})?|\{[^}\n]*\})/g`

## 6. Anti-Slop Lexicons & Rhythm Caps (Check `#7`)

Technical prose is direct, concrete, and evidence-backed. Fenced code, inline code, math blocks, verbatim standard copies, and `corpusExclusions[]` are exempt from prose lexicons.

- **Tier-A Mandatory Ban (`antiSlopTier: "tier-a"`, default):**
  - **English filler:** `` `delve` ``, `` `delves` ``, `` `delving` ``, `` `tapestry` ``, `` `vibrant` ``, `` `testament` ``, `` `pivotal` ``, `` `paramount` ``, `` `groundbreaking` ``, `` `game-changer` ``, `` `game-changing` ``, `` `revolutionary` ``, `` `cutting-edge` ``, `` `world-class` ``, `` `seamless` ``, `` `seamlessly` ``, `` `holistic` ``, `` `synergy` ``, `` `synergistic` ``, `` `unleash` ``, `` `empower` ``, `` `empowers` ``, `` `empowering` ``, `` `ever-evolving` ``, `` `fast-paced` ``, `` `bespoke` ``, `` `unparalleled` ``, `` `unprecedented` ``, `` `supercharge` ``, `` `spearhead` ``, `` `beacon` ``, `` `cornerstone` ``, `` `boasts` ``, `` `it is worth noting` ``, `` `it's worth noting` ``, `` `needless to say` ``, `` `as we have seen` ``.
  - **Turkish filler:** `` `kusursuz` ``, `` `devrim niteliğinde` ``, `` `çığır açan` ``, `` `oyun değiştirici` ``, `` `bütüncül` ``, `` `sinerji` ``, `` `eşsiz` ``, `` `benzersiz` ``, `` `son teknoloji` ``, `` `dünya standartlarında` ``, `` `pırıl pırıl` ``, `` `mükemmel bir şekilde` ``, `` `şüphesiz` ``, `` `kuşkusuz` ``, `` `günümüz dünyasında` ``, `` `hızla gelişen` ``, `` `belirtmek gerekir ki` ``, `` `özetlemek gerekirse` ``, `` `ön plana çıkmaktadır` ``, `` `hayati önem taşımaktadır` ``, `` `temel taşı` ``.
  - **Opening/closing filler:** `` `Welcome to` ``, `` `In today's` ``, `` `In this document, we` ``, `` `In conclusion,` ``, `` `To summarize,` ``, `` `Ultimately,` ``, `` `All in all,` ``, `` `Moving forward,` ``.
  - **Decorative emojis:** `[\u{1F300}-\u{1FAFF}\u2600-\u27BF]` (except single-icon table cells when `publicPackageReadme: true`).
  - **Em-dash cap:** `> 2` em-dashes (`U+2014`) in any single CommonMark paragraph or individual list item fail `KDOC-007` (Markdown table cells `| — |` are excluded).
- **Tier-B Optional Strict Mode (`antiSlopTier: "tier-a-and-b"`):** `` `harness` ``, `` `harnesses` ``, `` `harnessing` ``, `` `underscore` ``, `` `underscores` ``, `` `underscoring` ``, `` `streamline` ``, `` `streamlines` ``, `` `streamlining` ``, `` `elevate` ``, `` `elevates` ``, `` `elevating` ``, `` `foster` ``, `` `meticulous` ``, `` `intricate` ``, `` `embark` ``, `` `landscape` ``, `` `realm` ``, `` `in order to` ``, `` `serves as a` ``, `` `stands as a` ``, `` `sonuç olarak` ``.
