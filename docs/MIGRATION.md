# Migration Guide

## From `@nestjs/cli` (`tsc` or `swc`)

1. Install `vite-link` alongside Vite 8 and TypeScript:
   ```bash
   npm install --save-dev vite-link vite@^8.2.2
   ```
2. Run `npx vite-link init` to scaffold `vite.config.ts` with the Nest adapter (`vite-link/nest`).
3. Wrap your `src/main.ts` bootstrap with `runManagedBootstrap(start).catch(() => {})` so managed restarts close HTTP/DB resources cleanly over IPC (while avoiding duplicate `SIGTERM` shutdowns alongside `app.enableShutdownHooks()` in production).
4. If `nest-cli.json` configures `@nestjs/swagger` or `@nestjs/graphql` compiler plugins, pass their TypeScript transformer factories to `nest({ transformers: { before: [...] } })` or run metadata generation via `metadata.commands`.
5. Replace scripts:
   - `dev`: `vite-link dev` (supports `--port`, `--inspect`, `--no-typecheck`)
   - `build`: `vite-link build --parallel` (runs diagnostics, `tsc --noEmit`, and Rolldown concurrently)

## From `vite-plugin-node` or `tsx`

- Unlike middleware-embedded HMR (`vite-plugin-node`), Vite Link isolates application state inside a managed child process with deterministic graceful shutdown (`runManagedBootstrap`).
- Unlike `tsx`, Vite Link emits production-ready CommonJS or ESM bundles with dependency externalization, full NestJS `emitDecoratorMetadata` parity (via Hybrid Rust Oxc + targeted TypeScript fallback), asset copying, and backend security diagnostics.
