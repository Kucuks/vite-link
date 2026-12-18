<h1 align="center">Vite Link</h1>

<p align="center">
  <strong>Predictable Vite/Rolldown builds and managed development lifecycles for Node.js backends.</strong>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/vite-link"><img alt="npm version" src="https://img.shields.io/npm/v/vite-link?color=646cff"></a>
  <a href="https://www.npmjs.com/package/vite-link"><img alt="npm downloads" src="https://img.shields.io/npm/dw/vite-link?color=646cff"></a>
  <a href="https://github.com/Kucuks/vite-link/actions/workflows/ci.yml"><img alt="CI status" src="https://github.com/Kucuks/vite-link/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="Node.js support" src="https://img.shields.io/badge/Node.js-%3E%3D22.12.0-339933?logo=nodedotjs&logoColor=white">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-blue.svg"></a>
</p>

<p align="center">
  <a href="#why-vite-link">Why Vite Link?</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#configuration">Configuration</a> ·
  <a href="#commands">Commands</a> ·
  <a href="#troubleshooting">Troubleshooting</a>
</p>

Vite is already an excellent build tool. A backend, however, also needs predictable Node output, dependency externalization, type checking, assets, diagnostics, and a child process that restarts without leaking application state. Vite Link brings those pieces together while keeping its core framework-neutral.

Nest is the first bundled adapter, exposed as `vite-link/nest`; it is not a core dependency or the boundary of the project.

> **Scope:** Vite Link improves the development and build pipeline. It is not an HTTP server, production process supervisor, cluster manager, or application-capacity benchmark.

## Highlights

|     | Capability            | Vite Link behavior                                                                                |
| --- | --------------------- | ------------------------------------------------------------------------------------------------- |
| ⚡  | Rust-first builds     | Vite 8/Rolldown SSR builds with Rust `resolve.alias`, static externals, and Hybrid Oxc decorators |
| 🔁  | Development lifecycle | Build, start, `.env*` hot restart, gracefully stop, and restart a managed Node child process      |
| 🧩  | Framework adapters    | Optional transforms, custom TS transformers (`@nestjs/swagger`), and diagnostics outside core     |
| 🩺  | Early feedback        | Single-pass Oxc diagnostics (`text`/`json`/`sarif`), `doctor`, and parallel/watch type checking   |
| 📦  | Backend pipelines     | Multi-entry builds, incremental asset copy/watch, metadata commands, and smart externalization    |
| 🔒  | Safety                | Bounded concurrency, restart backpressure, `outDir` root guard, path checks, and symlink defenses |

## Why Vite Link?

Direct Vite usage remains available. Vite Link adds the backend-specific orchestration that would otherwise live in project-owned scripts and plugins.

| Requirement                | Direct Vite                | Vite Link                                              |
| -------------------------- | -------------------------- | ------------------------------------------------------ |
| Node SSR bundle            | Built in                   | Built in with backend-oriented output defaults         |
| Type checking              | Separate command or plugin | Optional blocking or asynchronous pipeline             |
| Dependency externalization | Project configuration      | Dependency-aware defaults with selective bundling      |
| Backend assets             | Project configuration      | Copy/watch mappings with collision and boundary checks |
| Child-process restart      | Project script             | Managed graceful restart with backpressure             |
| Framework transforms       | Project/plugin specific    | Explicit adapter contract; Nest bundled separately     |
| Backend diagnostics        | Project specific           | Core and adapter-owned configuration/source rules      |

Use Vite Link when a Node backend needs a repeatable build-and-restart boundary. Use Vite directly when a bundle is all you need. Keep production supervision with your deployment platform, container runtime, systemd, or another dedicated process manager.

## Compatibility

| Dependency | Supported    | Release evidence                                                        |
| ---------- | ------------ | ----------------------------------------------------------------------- |
| Node.js    | `>=22.12.0`  | CI runs Node 22 LTS, 24 LTS, and 26 LTS across Linux/macOS/Windows      |
| Vite       | `>=8.0.0 <9` | Packed consumers cover `8.0.0` and `8.2.2`                              |
| TypeScript | `>=5.6.0 <8` | Packed consumers cover `5.6.3`–`6.0.3`; Oxc-first pipeline unlocks TS 7 |
| Modules    | CommonJS/ESM | Both package entry points and built application output are verified     |

Core config resolution, source diagnostics, and the default Hybrid Rust Oxc Nest transform run without requiring the TypeScript programmatic compiler API on standard decorated modules, keeping TypeScript 5.6–7.x compatible while falling back to TypeScript or Oxc primitive-alias rewriting for local type/enum aliases.

## Quick start

For a new project, install Vite Link with its tested peer versions:

```bash
npm install --save-dev vite-link vite@^8.2.2 typescript@^6.0.3
```

Or scaffold a starter `vite.config.ts` and verify your environment right away:

```bash
npx vite-link init
npx vite-link doctor
```

An existing project can keep any Vite and TypeScript versions from the [supported ranges](#compatibility).

### Nest

In an existing Nest application, create `vite.config.ts`:

```ts
import { defineConfig } from 'vite'
import nest from 'vite-link/nest'

export default defineConfig({
  plugins: [
    nest({
      entry: 'src/main.ts',
      build: { outDir: 'dist', format: 'cjs' },
      typecheck: { dev: 'async', build: 'before' },
      diagnostics: true,
    }),
  ],
})
```

Let Vite Link close the application before a restart. In `src/main.ts`:

```ts
import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { runManagedBootstrap } from 'vite-link/runtime'
import { AppModule } from './app.module'

async function start() {
  const app = await NestFactory.create(AppModule)
  app.enableShutdownHooks()
  await app.listen(Number(process.env.PORT ?? 3000))
  return app
}

void runManagedBootstrap(start)
```

Add scripts to `package.json`:

```json
{
  "scripts": {
    "dev": "vite-link dev",
    "build": "vite-link build",
    "diagnostics": "vite-link diagnostics",
    "start": "node --enable-source-maps dist/main.cjs"
  }
}
```

Start development:

```bash
npm run dev
```

The first successful build starts the application. Initial build errors leave the watcher active, later build errors keep the last successful child running, and a successful rebuild gracefully replaces the child.

The Nest adapter uses a **Hybrid Rust Oxc** pipeline by default (`compiler: 'hybrid' | 'ts' | 'oxc'`): standard decorated modules compile in parallel Rust with shared runtime helpers, while local `type`/`enum`/`namespace` alias files use a targeted SHA-1 cached TypeScript fallback (or Oxc-AST local alias rewriting for TypeScript 7). Custom TypeScript transformers such as `@nestjs/swagger/plugin` or `@nestjs/graphql/plugin` are supported via `nest({ transformers: { before: [...] } })`. A complete consumer project is available in [`examples/basic-nest`](examples/basic-nest).

### Framework-neutral Node.js

The default export is the core plugin. Create `vite.config.ts`:

```ts
import { defineConfig } from 'vite'
import viteLink from 'vite-link'

export default defineConfig({
  plugins: [
    viteLink({
      entry: 'src/main.ts',
      build: { outDir: 'dist', format: 'esm' },
      typecheck: { dev: 'async', build: 'before' },
    }),
  ],
})
```

Return any object with a `close` method from the managed bootstrap factory:

```ts
import { createServer } from 'node:http'
import { runManagedBootstrap } from 'vite-link/runtime'

async function start() {
  const server = createServer((_request, response) => {
    response.end('Hello from Vite Link')
  })

  await new Promise<void>((resolve) => {
    server.listen(Number(process.env.PORT ?? 3000), resolve)
  })

  return {
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()))
      }),
  }
}

void runManagedBootstrap(start)
```

Use `vite-link dev` during development and start the production build with `node --enable-source-maps dist/main.mjs`.

## How it works

Vite Link intentionally uses a build-and-restart process boundary instead of provider-level hot swapping:

```text
source change
    ↓
Vite/Rolldown build
    ├─ error   → keep the last successful child running
    └─ success → emit dist entry
                    ↓
             graceful child close
                    ↓
               Node restart
```

The managed runtime prefers an IPC shutdown handshake. Applications that do not use `runManagedBootstrap` receive the configured signal, followed by the force signal only after `gracefulTimeout`.

## Commands

| Command                 | What it does                                                            | Use it when                                           |
| ----------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------- |
| `vite-link dev`         | Watches builds, `.env*`, assets, and metadata; owns child restarts      | Running the backend locally (`--port`, `--inspect`)   |
| `vite-link build`       | Runs diagnostics, type checking, build validation, assets, and metadata | Producing release output (`--parallel`, `--format`)   |
| `vite-link diagnostics` | Reports configuration and source-level risks (`text`, `json`, `sarif`)  | Auditing or CI code scanning                          |
| `vite-link metadata`    | Runs only explicitly configured metadata commands                       | Regenerating OpenAPI, GraphQL, ORM, or similar output |
| `vite-link init`        | Scaffolds a starter `vite.config.ts` for Nest or plain Node             | Adding Vite Link to a project                         |
| `vite-link doctor`      | Inspects Node/Vite/TypeScript versions, entry, tsconfig, and health     | Troubleshooting environment setup                     |

All commands accept `--root`, `--config`, `--mode`, `--strict`, `--verbose`, `--silent`, and `--no-clear`.

Common command-specific flags:

- `vite-link dev`: `-p, --port <port>`, `--entry <name>`, `--inspect [host:port]`, `--inspect-brk [host:port]`, `--no-typecheck`
- `vite-link build`: `--parallel`, `--format <cjs|esm|auto>`, `--out-dir <path>`, `--sourcemap [mode]`, `--minify [engine]`, `--no-typecheck`
- `vite-link diagnostics`: `--format <text|json|sarif>`, `--fail-on <info|warn|error|fatal>`
- `vite-link doctor`: `--format <text|json>`, `--fail-on <info|warn|error|fatal>`

Direct `vite build` also works and runs the Vite plugins and asset close hook. Prefer `vite-link build` when you want the complete managed diagnostics, type-check, metadata, validation, and asset pipeline.

## Configuration

Configuration stays in `vite.config.ts`; Vite Link does not introduce a second configuration format.

```ts
viteLink({
  entry: { main: 'src/main.ts', worker: 'src/worker.ts' }, // or a single string: 'src/main.ts'
  tsconfig: 'tsconfig.build.json',
  build: { format: 'cjs', outDir: 'dist', sourcemap: true, target: 'node22' },
  dev: { entry: 'main', debounce: 80, gracefulTimeout: 5_000, watchEnv: true, killTree: true },
  typecheck: { dev: 'async', build: 'parallel' },
  diagnostics: { enabled: true, rules: { DYNAMIC_IMPORT_NON_LITERAL: 'off' } },
  assets: [{ include: 'src/views/**/*', base: 'src', restart: false }],
  external: { noExternal: ['a-package-that-must-be-bundled'] },
  metadata: { commands: ['npm run generate:openapi'], watch: true },
})
```

See the [configuration reference](docs/CONFIGURATION.md) for every option and default. The build output directory must stay strictly inside the project root (neither `.` nor containing `sourceRoot`); parent escapes and symlink escapes are rejected before Vite can empty or write it.

## Public entry points

| Import              | Purpose                                                              |
| ------------------- | -------------------------------------------------------------------- |
| `vite-link`         | Core plugin, runtime helpers, configuration types, and adapter types |
| `vite-link/plugin`  | Explicit core-plugin entry point                                     |
| `vite-link/nest`    | Nest adapter and its TypeScript transform                            |
| `vite-link/runtime` | Managed bootstrap and ESM path helpers                               |

The supported public surface is limited to these entry points. Framework packages are never imported by the core.

### Common exports

| Export                                               | Entry point                      | Purpose                                                            |
| ---------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------ |
| `viteLink(options)`                                  | `vite-link`, `vite-link/plugin`  | Create the framework-neutral Vite plugin set                       |
| `defineViteLinkConfig(options)`                      | `vite-link`, `vite-link/plugin`  | Type a reusable Vite Link options object                           |
| `build(options)` / `startDevSession(options)`        | `vite-link`                      | Programmatically run production builds or managed dev sessions     |
| `init(options)` / `doctor(options)`                  | `vite-link`                      | Programmatically scaffold config or run environment health checks  |
| `resolveViteLinkConfig(options)`                     | `vite-link`                      | Resolve normalized Vite Link configuration                         |
| `runDiagnostics(...)` / `formatDiagnostics(...)`     | `vite-link`                      | Programmatically run and format (`text`/`json`/`sarif`) checks     |
| `reportDiagnostics(...)` / `shouldFailDiagnostics`   | `vite-link`                      | Print diagnostic reports and evaluate severity thresholds          |
| `runMetadataGenerators(config)`                      | `vite-link`                      | Execute configured metadata generator commands                     |
| `nest(options)`                                      | `vite-link/nest`                 | Create the core plugin with Hybrid Rust Oxc Nest transforms        |
| `defineNestViteLinkConfig(options)`                  | `vite-link/nest`                 | Apply Nest defaults without constructing plugins immediately       |
| `runManagedBootstrap(factory, options?)`             | `vite-link`, `vite-link/runtime` | Advertise IPC readiness and close application resources on restart |
| `disposeApp(app, options?)`                          | `vite-link`, `vite-link/runtime` | Close a managed object (and optionally active connections)         |
| `filename(import.meta.url)` / `dir(import.meta.url)` | `vite-link`, `vite-link/runtime` | Resolve ESM file and directory paths                               |

## Guides and examples

| Resource                                         | Covers                                                                |
| ------------------------------------------------ | --------------------------------------------------------------------- |
| [Basic Nest example](examples/basic-nest)        | Runnable Nest consumer configuration and bootstrap                    |
| [Basic Node example](examples/basic-node)        | Framework-neutral multi-entry (API + worker) Node.js example          |
| [Configuration reference](docs/CONFIGURATION.md) | Options, defaults, assets, diagnostics, metadata, and externalization |
| [Architecture](docs/ARCHITECTURE.md)             | Build lifecycle, restart model, ownership, and safety boundaries      |
| [Writing adapters](docs/ADAPTERS.md)             | Adapter contract, boundaries, diagnostics, and testing expectations   |
| [Migration guide](docs/MIGRATION.md)             | Migrating from `@nestjs/cli`, `vite-plugin-node`, and `tsx`           |
| [Changelog](CHANGELOG.md)                        | Notable performance, reliability, and feature updates                 |
| [Security policy](SECURITY.md)                   | Private vulnerability reporting and supported versions                |
| [Contributing guide](CONTRIBUTING.md)            | Repository setup, checks, and pull-request expectations               |

## Troubleshooting

<details>
<summary><strong>How does Vite Link handle TypeScript 7?</strong></summary>

Vite Link reads `tsconfig` files via a pure JSONC parser (`${configDir}` aware), runs source diagnostics with Rust Oxc (`rolldown/utils` `parseSync`), and compiles standard NestJS decorated modules in parallel Rust Oxc. Local primitive type-alias metadata automatically uses TypeScript's programmatic API when present (TS 5.6–6.x) or Oxc-AST local alias rewriting on TypeScript 7, so TypeScript 7's native Go `tsc` works directly for fast type checking.

</details>

<details>
<summary><strong>Why is <code>dist/main.cjs</code> or <code>dist/main.mjs</code> missing?</strong></summary>

The emitted extension follows `build.format`. CommonJS produces `main.cjs`; ESM produces `main.mjs`; `auto` uses the nearest `package.json` and TypeScript module settings. Keep the `start` script aligned with the chosen format, or set the format explicitly.

</details>

<details>
<summary><strong>Why does the port stay busy after a rebuild?</strong></summary>

Wrap startup with `runManagedBootstrap`, return an object whose `close` method releases the server and other resources, and enable framework shutdown hooks when applicable. Without the runtime handshake, Vite Link can signal the process but cannot perform application-specific cleanup for it.

</details>

<details>
<summary><strong>Why does a native or database dependency fail after bundling?</strong></summary>

Native modules and runtime-sensitive packages should normally remain external. Common packages are externalized by default; add project-specific packages to `external.alwaysExternal`, or remove an accidental `noExternal` rule that selected them for bundling.

</details>

<details>
<summary><strong>Should I use <code>vite build</code> or <code>vite-link build</code>?</strong></summary>

Use `vite build` when plugin transforms and asset copying are enough. Use `vite-link build` for the complete backend release pipeline: diagnostics, type checking, build validation, metadata generation, and assets.

</details>

## Reliability and scope

- File and diagnostic work uses bounded concurrency.
- Rapid rebuilds collapse into deterministic restart requests.
- Build errors do not replace a known-good child process.
- Asset sources, output targets, symlinks, and collisions are validated before writes or deletes.
- Secret-looking environment names are blocked from build-time inlining by default.
- Production dependencies remain external unless configuration explicitly selects them for bundling.
- Packed-package smoke tests exercise real Nest builds, both package module formats, process startup, and HTTP responses.

These guarantees describe Vite Link as a development and build tool. Runtime capacity, traffic handling, deployment topology, and production availability remain properties of the application and its platform.

### Vite Link and vanilla Nest comparison

The repository includes a reproducible comparison that builds and runs matched generated Nest workloads through Vite Link and the vanilla Nest CLI. The application behavior and generated feature modules are equivalent; only the tool-specific bootstrap and configuration differ:

```bash
npm run perf:compare:nest -- --output performance-nest-comparison.json
npm run perf:compare:nest -- --builder swc --parallel-build --output performance-nest-swc.json
```

The generated report records tool versions, workload, platform, repetitions, variability, output sizes, and readiness timings. Development readiness includes asynchronous type checking for Vite Link and blocking compiler checking for Nest watch, so it is not an equal type-check latency comparison. HTTP samples check runtime parity only. Compare results from the same workload and environment; build, restart, and application readiness are separate measurements.

## Contributing, security, and license

Run `npm ci` and `npm run check` before opening a pull request. See the [contributing guide](CONTRIBUTING.md) for the complete workflow.

Report suspected vulnerabilities privately according to the [security policy](SECURITY.md).

Vite Link is available under the [MIT License](LICENSE).

Ortak test politikası: [Kucuks Test Standardı 1.0.1](docs/test-standardı.md). Benimsenen teknik sürüm `KUCUKS-TEST 1.0.1`; belge kabulü mevcut test uyumunun veya runtime başarısının kanıtı değildir. Güncel kullanıcı duraklatmaları geçerlidir. Bu referans komut çalıştırma veya erişim izni vermez; mevcut izin/onay/duraklatma kuralları önceliklidir. Mevcut koşucu Vitest; `npm run test:coverage`, `test/` ve `vitest.config.ts` kullanılır. Paket/Nest tüketici sınırı için mevcut packed smoke komutları korunur.
