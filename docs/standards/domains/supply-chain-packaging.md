---
id: "KUCUKS-SUPPLY"
version: "2.0.0"
category: "domain"
status: "active"
profiles: ["S", "M", "L"]
archetypes: ["A", "B", "C", "D", "E", "F"]
tasks: ["code", "deploy", "full"]
stacks: []
domains: ["supply-chain-packaging"]
depends_on: ["KUCUKS-GOV", "KUCUKS-DEPLOY"]
legacy_aliases: ["standards/engineering-standard.md"]
---

# Kucuks Domain Standard: Supply Chain Security, Licensing & `LaPackage`

Document ID: `KUCUKS-SUPPLY` · Version: `2.0.0` · Effective date: `2026-12-31` · Status: active
Canonical source: `kucuks/standards/domains/supply-chain-packaging.md` · Depends on: [KUCUKS-GOV 2.0.0](../core/governance.md), [KUCUKS-DEPLOY 2.0.0](../core/deploy.md)
Benchmark Alignment (`2026-Q4`): `SLSA v1.2`, `CycloneDX 1.6 (SBOM + ML-BOM)`, `SPDX 3.0`, `OSV`

Container Dockerfile digest pinning, BuildKit secret mounts, and non-root runtime hardening live exclusively in [core/deploy.md](../core/deploy.md) §2; this document governs package publishing, private registry architecture, license walls, SBOM/ML-BOM generation, and dependency-confusion controls.

## 1. Package Publishing & Dependency Hygiene

1. **Published JS/TS Packages (`packages/*`):**
   - Require `"type": "module"`, an explicit `"exports"` map (blocking deep internal imports), `"sideEffects": false` (or `["**/*.css", "**/*.scss"]` when shipping styles), explicit `"engines"`, `isolatedDeclarations: true`, and zero `Bun.*` runtime dependencies.
2. **Lockfiles & Minimal Features:** Commit primary lockfiles (`bun.lock`, `Cargo.lock`, `uv.lock`) on all apps and workspaces. Never pull a third-party micro-package for `<= 10` lines of straightforward code. In Rust, disable `default-features = false` on large crates (`rusqlite`, `tokio`, `reqwest`) and enable strictly required features.
3. **Script Execution Safety:** Install dependencies with lifecycle scripts disabled (`bun install --frozen-lockfile --ignore-scripts`) inside CI and container builds unless a specific native build step is explicitly allowlisted.

## 2. `LaPackage` Multi-Protocol Private Registry & Confusion Firewall

All internal Kucuks packages distribute through **`LaPackage`** (`packages.kucuks.com`) supporting five unified protocols under one auth, audit, and retention plane:

| Protocol | Target Ecosystem | Canonical Scope / Namespace |
| --- | --- | --- |
| **npm** | TS / JS / Vue / Laflex / `laxios` | `@kucuks/*`, `@laf/*`, `@laflex/*` |
| **Cargo Sparse Index** | Rust workspace crates (`lacast`, `LaCrypt`, `LaCompress`, `LIM`) | `kucuks-*`, `la-*`, `lim-*` |
| **PEP-503 Simple API** | Python wheels & sdists (`lim-sdk-py`, `laf-core`) | `kucuks-*`, `lim-*` |
| **OCI Registry** | Hardened containers, WASM modules, signed bundles | `oci.kucuks.com/<repo>@sha256:...` |
| **Generic Artifacts** | Signed desktop binaries, `.lcv5` packs, checksums, SBOMs | Immutable content-addressed blobs |

- **Fail-Closed Dependency-Confusion Firewall:** Private scopes (`@kucuks/*`, `@laf/*`, `@laflex/*`, `lim-*`, `la-*`) resolve strictly from `LaPackage` and MUST NEVER fall back to public npmjs, crates.io, or PyPI if an artifact or version is missing.
- **Immutable Published Versions:** Once a release version is published to `LaPackage`, it is immutable; fixes ship strictly as a new SemVer version (never silent overwrite).

## 3. `ADR-0003` Zero-Copyleft License Wall (SPDX Enforcement)

1. **Permitted License Allowlist:** Commercial products, native Rust crates, and client SDKs allow strictly permissive SPDX licenses: `MIT`, `Apache-2.0`, `BSD-2-Clause`, `BSD-3-Clause`, `ISC`, `Zlib`, `CC0-1.0`, `Unicode-3.0` (plus `MPL-2.0` file-level weak copyleft only when unmodified and explicitly recorded in `THIRD-PARTY-NOTICES.md`).
2. **Hard Copyleft Ban:** **`GPL-*`, `LGPL-*`, `AGPL-*`, `SSPL-*`, and unlicensed dependencies are strictly forbidden** inside root Rust workspaces (`native/*`, `crates/*`), `packages/*`, and distributed client apps.
3. **Automated Gate:** Enforce via `cargo deny check licenses` (Rust), license-check gates (TS/Python), and automated `THIRD-PARTY-NOTICES.md` generation on external distributions.

## 4. `CycloneDX 1.6` SBOM / ML-BOM, `SLSA v1.2` Provenance & `OSV` Scanning

1. **SBOM & ML-BOM Generation:** Every Tier 2 container, published SDK, desktop installer, and trained `LIM` model release generates a **`CycloneDX 1.6`** JSON SBOM (and **ML-BOM** recording model architecture, base weights, dataset lineage, and license gates for ML artifacts).
2. **`SLSA v1.2` Provenance Attestations:** Production builds generate signed SLSA v1.2 provenance linking exact Git commit SHA (`ACTUAL_SHA == EXPECTED_SHA`), builder identity, build parameters, and output artifact SHA-256 digests (see [core/deploy.md](../core/deploy.md) §4).
3. **Vulnerability & Slopsquatting Defense (`OSV`):**
   - Scan lockfiles against **`OSV`** / `cargo audit` / `pip-audit` before releases; block Critical/High CVEs with available fixes unless an expiring ADR exception is approved.
   - **Anti-Slopsquatting Rule:** Verify every newly introduced package name (especially AI-suggested dependencies) against real registry metadata, maintainers, download history, and checksums before adding to manifests.
