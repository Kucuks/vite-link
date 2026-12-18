# Architecture

Vite Link is a framework-neutral core with optional runtime adapters.

```txt
vite-link core
  ├─ config and tsconfig resolution
  ├─ Vite/Rolldown SSR build
  ├─ diagnostics pipeline
  ├─ type-check pipeline
  ├─ asset and metadata pipelines
  └─ managed child-process lifecycle
       └─ adapters
            └─ Nest: decorator transform + diagnostics + defaults
```

## Build pipeline

```txt
load Vite config once
  ↓
extract toolkit and adapter options
  ↓
resolve project config
  ↓
core + adapter diagnostics
  ↓
optional tsc --noEmit
  ↓
Vite SSR build
  ↓
validate emitted entry ∥ bounded asset copy
  ↓
explicit metadata commands
```

When `typecheck.build` is `'parallel'` or `'async'` (or `vite-link build --parallel`), diagnostics, `tsc --noEmit`, and the Vite/Rolldown build execute concurrently and fail fast before metadata generation if any check fails.

Direct Vite usage receives adapter plugins alongside the core plugin. In managed CLI mode those plugins are stripped from the loaded user config and reconstructed once in the inline build config, preventing duplicate transforms, diagnostics, and asset lifecycle hooks.

## Development pipeline

```txt
source change
  ↓
Rolldown build watcher
  ↓
dist/main.cjs or dist/main.mjs
  ↓
debounced child restart
```

The first successful build starts the application. An initial build error leaves the watcher running so development can recover after the source is fixed. Later successful builds schedule a restart; build errors leave the last successful child running. Restart requests are collapsed. Teardown cancels queued work, prevents a restart already in progress from spawning again, drains that restart, and closes watchers and the child. Partially started development resources are also closed when watcher setup fails.

`startDevSession().ready` retains its existing contract: the first successful build spawned a child process. It does not prove that the application is listening. `startDevSession().applicationReady` resolves only after the child reports successful startup through `runManagedBootstrap`; it rejects if that child exits or the session closes first. Applications that do not use the helper can continue using `ready` and should not await `applicationReady`.

## Process lifecycle

The child receives `VITE_LINK_MANAGED=1` to distinguish Vite Link's managed development process from unrelated IPC parents. Applications may use `runManagedBootstrap` in that mode. After the bootstrap factory resolves, the helper reports application readiness through IPC and advertises managed-shutdown support. The factory should resolve after the server has begun listening or the worker has completed initialization, and return an object with `close()` for graceful teardown. The parent then requests application-level close and waits for process exit. Applications without the helper receive the configured signal. In both cases the runner uses the force signal only after `gracefulTimeout`.

## Adapter contract

An adapter owns a stable name and may provide:

- Vite plugins constructed from toolkit options;
- resolved-config diagnostics;
- per-source diagnostics sharing a lazily created TypeScript parse. Text-only checks do not construct an AST; adapters can access `sourceFile` as before.

The core has no Nest imports, package defaults, decorator rules, or Nest-specific messages. The Nest adapter is a separate export.

## Nest Hybrid Oxc / TypeScript transform

In Vite/Rolldown builds, the Nest adapter defaults to `compiler: 'hybrid'`: Vite 8's native Rust Oxc compiles legacy decorators and decorator metadata across all standard decorated modules with shared runtime helpers, while a Rolldown Rust-side substring hook filter routes only files declaring local `type`, `enum`, or `namespace` aliases through a lazy-loaded, SHA-1 content-cached TypeScript fallback (or Oxc-AST primitive-alias rewriting when TypeScript's programmatic API is absent in TypeScript 7). A dedicated entry-only hook ensures `import 'reflect-metadata'` appears before all other imports without running `ts.transpileModule` on plain entries. Custom TypeScript AST transformers (`@nestjs/swagger/plugin`, `@nestjs/graphql/plugin`) and standalone non-Vite consumers (such as `Bun.build`) automatically run the full TypeScript transform path.

## Assets and backpressure

Initial copy and watch-event work use fixed concurrency. Watchers receive static directory roots because Chokidar 4 does not interpret glob paths. Each file's events remain ordered, while a global queue bounds simultaneous copies. Source realpaths, target realpaths, target symlinks, mapping collisions, and project-root boundaries are validated before writes or deletes.

## Configuration ownership

The toolkit owns entry, output format/names, SSR target, externalization, and Rolldown output fields. Other Vite options survive merging. Adapter factories execute once per build path. Vite mode is retained for environment-file loading and adapter setup.

## Evidence boundary

Unit and integration tests cover the framework-neutral adapter path, direct Vite Nest transform, real build/watch/start/restart flow, process drain/fallback, asset safety, tsconfig inheritance, and metadata teardown. The tarball smoke uses a real Nest application. Local performance results characterize the development tool only and do not establish application request capacity or production scalability.
