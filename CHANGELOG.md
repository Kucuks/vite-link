# Changelog

All notable changes to `vite-link` are documented in this file.

## 0.2.0

### Performance (Rust-First Pipeline)

- **Hybrid Rust Oxc + targeted TypeScript fallback** in `vite-link/nest`: standard decorated Nest modules compile in parallel Rust via Vite 8/Rolldown Oxc with shared runtime helpers, while local `type`/`enum`/`namespace` alias files use a Rolldown substring hook filter and SHA-1 memory/disk cached TypeScript fallback (plus Oxc-AST primitive alias rewriting for TypeScript 7 compatibility). Entry-only `reflect-metadata` injection uses an entry-scoped Rolldown hook filter to avoid N-API crossings on non-entry files.
- **Zero N-API module resolution & externalization**: single-target `tsconfig.paths` compile into Vite/Rolldown native Rust `resolve.alias`, paired with `rolldownOptions.tsconfig` and static Rust `RegExp[]` external lists; fixed the cached alias resolution slowdown regression.
- **Fixed warm incremental asset copy**: corrected `shouldCopyAsset` mtime comparison (`<` instead of `<=`), added `fast-glob({ stats: true })`, synchronous directory-boundary caching, fresh-directory `lstat` skip, adaptive concurrency, and POSIX `COPYFILE_FICLONE`.
- **Single-pass Rust Oxc diagnostics**: replaced eager `typescript` AST parsing and `fast-glob` source discovery with native `readdir` walking and `rolldown/utils` `parseSync`, and eliminated the duplicate `projectUsesShutdownHooks` disk scan.
- **Lazy heavy imports + CLI V8 compile cache**: deferred `typescript`, `fast-glob`, and `chokidar` loading and enabled `module.enableCompileCache` in the `vite-link` CLI.
- **Parallel production build mode** (`typecheck.build: 'parallel'` / `vite-link build --parallel`) running diagnostics, `tsc --noEmit`, and Vite/Rolldown concurrently.

### Reliability & Security

- Blocked `build.outDir: '.'` and `build.outDir` containing `sourceRoot` from wiping project files.
- Fixed `startDevSession()` watcher race condition by attaching `BUNDLE_END` listeners before awaiting diagnostics.
- Hardened `runManagedBootstrap`: enforces `VITE_LINK_MANAGED=1` IPC isolation, prevents duplicate `SIGTERM` handlers alongside `app.enableShutdownHooks()`, supports `closeAllConnections` on dev restart, cleans up listeners, and reports startup errors reliably.
- Validated asset target realpath containment before calling `ensureDir` (fixes symlink TOCTOU directory creation) and hardened cross-platform `isOutside` boundary checks.
- Fixed `tsconfigPaths: false`, `?raw`/`?url` query preservation in `alias.ts`, `external.include` merging with `package.json` dependencies, `NATIVE_DEP_NOT_EXTERNAL` with `noExternal`, Windows `metadata` shell execution, and generic type-only false positives in `NEST_TYPE_ONLY_INJECTION_RISK`.

### Features & Compatibility

- Broadened `engines.node` to `>=22.12.0` (Node 22/24/26+ LTS) and `peerDependencies.typescript` to `>=5.6.0 <8`, and updated default `build.target` to `node22`.
- Added programmatic public exports (`build`, `startDevSession`, `runDiagnostics`, `formatDiagnostics`, `reportDiagnostics`, `shouldFailDiagnostics`, `runMetadataGenerators`, `resolveViteLinkConfig`, `init`, `doctor`).
- Added CLI commands `vite-link init` and `vite-link doctor`, flags `--port`, `--entry`, `--inspect`, `--inspect-brk`, `--no-typecheck`, `--no-clear`, `--format`, `--out-dir`, `--sourcemap`, `--minify`, `--parallel`, `--fail-on`, `--verbose`, `--silent`, plus JSON & SARIF v2.1.0 diagnostic output, per-rule `diagnostics.rules` overrides, `.env*` hot restart with config-change warnings, multi-entry builds, `${configDir}` monorepo `tsconfig` support, Nest `transformers` support, and `--builder swc` comparison benchmarking.
