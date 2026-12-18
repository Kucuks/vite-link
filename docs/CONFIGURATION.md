# Configuration reference

Vite Link is configured inside `vite.config.ts`. All paths are resolved from `root`, which defaults to the current working directory.

```ts
import { defineConfig } from 'vite'
import viteLink from 'vite-link'

export default defineConfig({
  plugins: [viteLink({ entry: 'src/main.ts' })],
})
```

## Project options

| Option          | Default                                     | Meaning                                                           |
| --------------- | ------------------------------------------- | ----------------------------------------------------------------- |
| `root`          | `process.cwd()`                             | Project root                                                      |
| `entry`         | `src/main.ts`                               | Server entry file or multi-entry map (`Record<string, string>`)   |
| `tsconfig`      | `tsconfig.build.json`, then `tsconfig.json` | TypeScript configuration (`${configDir}` and `extends` aware)     |
| `sourceRoot`    | inferred from the entry                     | Source-diagnostic boundary inside the project root                |
| `clearScreen`   | `true`                                      | Clear console between lifecycle events                            |
| `logLevel`      | `'info'`                                    | Logger verbosity (`silent`, `error`, `warn`, `info`, `debug`)     |
| `autoI18n`      | `true`                                      | Auto-copy `src/i18n` when present and not manually configured     |
| `tsconfigPaths` | `true`                                      | Resolve TypeScript path aliases via Rust `resolve.alias`/Rolldown |
| `adapters`      | `[]`                                        | Framework or runtime adapters                                     |

`sourceRoot` must stay inside the project root, including after symlink resolution.

## Build

`build.format: 'auto'` uses the package and TypeScript module settings. CommonJS is the conservative fallback.

| Option            | Default                               |
| ----------------- | ------------------------------------- |
| `outDir`          | `dist`                                |
| `emptyOutDir`     | `true`                                |
| `sourcemap`       | `true`                                |
| `minify`          | `false`                               |
| `target`          | `node22`                              |
| `format`          | `auto`                                |
| `entryFileName`   | `main.cjs` / `[name].cjs` (or `.mjs`) |
| `chunkFileNames`  | `chunks/[name]-[hash].cjs` or `.mjs`  |
| `preserveModules` | `false`                               |

Supported `minify` values are `false`, `oxc`, `esbuild`, and `terser`. Terser is optional in Vite and must be installed by the consuming project when selected.

The build output directory must resolve strictly inside the project root (not the project root itself, and not containing `sourceRoot`). Vite Link rejects parent-directory escapes and output paths that traverse a symlink outside the project before Vite can empty or write the directory.

## Development process

| Option            | Default                    | Meaning                                                                         |
| ----------------- | -------------------------- | ------------------------------------------------------------------------------- |
| `strategy`        | `restart`                  | Managed development strategy                                                    |
| `port`            | `3000`                     | Exposed to the child as `PORT` unless already set                               |
| `debounce`        | `80` ms                    | Collapses rapid asset/env restart requests (completed builds flush immediately) |
| `gracefulTimeout` | `5000` ms                  | Wait before force-killing the child                                             |
| `killSignal`      | `SIGTERM`                  | Normal fallback shutdown signal                                                 |
| `forceKillSignal` | `SIGKILL`                  | Signal after the graceful timeout                                               |
| `killTree`        | `true`                     | Clean up child process trees on unmanaged fallback kill                         |
| `watchEnv`        | `true`                     | Restart the child automatically when `.env*` changes                            |
| `entry`           | first entry key            | Entry key to run in dev mode for multi-entry projects                           |
| `nodeArgs`        | `['--enable-source-maps']` | Node arguments for the child                                                    |
| `env`             | `{}`                       | Explicit child-process environment values                                       |

`runManagedBootstrap` adds an IPC-aware shutdown handshake. Without it, the runner uses the configured signals and timeout.

## Type checking and diagnostics

Type checking defaults to asynchronous watch mode during development and blocking mode before production builds.

```ts
typecheck: { dev: 'async', build: 'before', tsconfig: 'tsconfig.build.json' }
```

Set `typecheck: false` to disable both. `dev` and `build` accept `false`, `'before'`, `'async'`, or `'parallel'` (in `build`, `'async'` and `'parallel'` run `tsc --noEmit`, diagnostics, and Vite/Rolldown concurrently).

Diagnostics are enabled by default. Production builds are strict by default and fail at the configured `failOn` threshold. Individual rule codes can be suppressed (`'off'`) or reassigned severities via `diagnostics.rules`.

```ts
diagnostics: {
  enabled: true,
  strict: true,
  scanSource: true,
  failOn: 'error',
  rules: {
    DYNAMIC_IMPORT_NON_LITERAL: 'off',
  },
}
```

Severities are `info`, `warn`, `error`, and `fatal`.

## Assets

Each mapping declares what to copy and how a change affects the child process.

```ts
assets: [
  {
    include: ['src/views/**/*', 'src/**/*.graphql'],
    exclude: ['src/**/__fixtures__/**'],
    base: 'src',
    outDir: 'dist',
    restart: true,
  },
]
```

Vite Link rejects collisions between asset mappings and emitted entry and chunk files during builds and watched updates. Build copies also protect emitted source-map files. It also rejects project-boundary escapes and unsafe symlink targets. If `src/i18n` exists and is not already configured, it is copied relative to `src` without restarting the child.

## Dependencies and monorepos

Production dependencies and peer dependencies are external by default. Common native and database packages are always external unless explicitly overridden.

```ts
external: {
  dependencies: true,
  devDependencies: false,
  peerDependencies: true,
  include: [],
  exclude: [],
  alwaysExternal: [],
  noExternal: ['package-to-bundle'],
},
monorepo: {
  dedupe: ['a-runtime-singleton'],
}
```

Patterns accept strings or regular expressions. `noExternal` and `exclude` take precedence over external lists.

## Environment variables

Vite mode and environment-file precedence remain active. Vite Link does not inline arbitrary environment variables.

```ts
env: {
  inline: ['PUBLIC_BUILD_ID'],
  keepRuntime: true,
  forbidInlineSecrets: true,
  allowInline: [],
  secretPatterns: [],
}
```

Only keys listed in `env.inline` are inlined. Their values follow Vite's mode-specific `.env` file loading, with existing process environment values taking precedence. Secret-looking names are refused when `forbidInlineSecrets` is enabled (unless explicitly exempted via `allowInline`, with optional custom `secretPatterns`); the same diagnostic also checks user-provided Vite `define` entries. Keys not selected for inlining remain runtime values; explicit `dev.env` values apply to the child process.

## Metadata commands

Vite Link does not guess how a project generates OpenAPI, GraphQL, ORM, or other metadata. Commands are explicit and project-owned.

```ts
metadata: {
  enabled: true,
  commands: ['npm run generate:openapi'],
  watch: true,
  watchPaths: ['src'],
  watchExtensions: ['.ts', '.tsx', '.mts', '.cts'],
}
```

Build commands run after output is emitted. Watched commands watch `config.sourceRoot` by default (or `watchPaths` when specified), filter by `watchExtensions`, and are serialized and debounced. Enabling metadata without a command is a diagnostic error.
