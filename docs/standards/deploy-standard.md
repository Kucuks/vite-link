# Kucuks Deploy, Docker & CI/CD Standard

Document ID: `KUCUKS-DEPLOY` · Version: `1.0.0` · Effective date: `2026-12-29` · Status: active  
Canonical source: `kucuks/standards/deploy-standard.md` · Companions: [Test 1.0.1](test-standardı.md), [Engineering 1.2.0](engineering-standard.md), [Documentation 1.0.0](doc-standard.md), [Git 1.0.0](git-standard.md), [Memory 1.0.0](memory-standard.md), [Ledger 1.0.0](ledger-standard.md), [Catalog 1.0.0](catalog-standard.md)

This standard sets the rules for container builds, runtime boundaries, CI/CD pipelines, and live rollouts across Kucuks hosts. Test evidence stays in `KUCUKS-TEST 1.0.1`, application code in `KUCUKS-ENG 1.2.0`, secret scanning in `KUCUKS-DOC 1.0.0`, and commits plus `.gitignore` in `KUCUKS-GIT 1.0.0`. Adopting this document grants no permission to deploy, push images, restart services, or rotate secrets; active approval and pause rules always win.

## 1. Two Tiers: Keep Small Repos Fast

Not every repository ships a live container. Pick the tier that matches what the repository delivers, and skip ceremony that buys nothing.

| Requirement | Tier 1 (Library, CLI, or Local App) | Tier 2 (Production Container & Live Service) |
| --- | --- | --- |
| CI verification | Fast lint, typecheck, and unit tests (GitHub Actions passive via `workflow_dispatch` by default; `contents: read`, SHA-pinned) | Same, plus offline container smoke test before push |
| Container hardening | Optional dev Dockerfile + `.dockerignore` | Multi-stage, digest-pinned, non-root, secret mounts, resource limits |
| Registry & release | Package publish or local build only | Explicit trigger, immutable `@sha256:` rollout, recorded digest receipt |
| Rollout & rollback | Not applicable | Pre-deploy snapshot, expand-contract migrations, post-deploy smoke |

## 2. Dockerfiles & Image Builds

- Put `# syntax=docker/dockerfile:1.7` at line 1 and pair every Dockerfile with a matching `.dockerignore` (or `<Dockerfile>.dockerignore` in monorepos). Strip `.git/`, `.local/`, `.secrets/`, `.artifacts/`, `node_modules/`, `target/`, and unrelated workspace apps from the build context.
- Pin every `FROM` base image to a version tag and an immutable `@sha256:` digest. Separate build stages from minimal runtime bases (`node:24-slim`, `python:3.12-slim`, `debian:bookworm-slim` or distroless for Rust binaries, `nginx:alpine` for static SPAs) so production images never carry compilers, dev dependencies, or build scripts.
- Pass private registry credentials (such as `LAPACKAGE_TOKEN` for `packages.kucuks.com`) strictly through BuildKit secret mounts (`--mount=type=secret`) and delete temporary auth files in an `EXIT` trap. Never place secrets in `ARG`, `ENV`, or copied `.env` files.
- Speed up builds with `--mount=type=cache` and keep installs reproducible (`bun install --frozen-lockfile --ignore-scripts`, `uv sync --frozen --no-dev`, or `cargo build --locked --release`).
- Run containers as a dedicated non-root `USER` (`node`, `nginx` on port `8080` with `pid /tmp/nginx.pid`, or a numeric UID), set explicit permissions (`chmod -R a+rX`) on copied artifacts, and use `exec`-form `CMD [...]` so `SIGTERM` reaches the process directly. Mount the root filesystem read-only with `/tmp` on `tmpfs` whenever the runtime writes only to volumes.
- Catch broken bundles and file permissions before registry push. Run syntax or config checks as the runtime user during build (`node --check`, `nginx -t`) and verify startup in an offline container (`--network=none`) before publishing Tier 2 images.

```dockerfile
# syntax=docker/dockerfile:1.7

FROM oven/bun:1-slim@sha256:<digest> AS build
WORKDIR /app
COPY package.json bun.lock ./
# Omit the secret mount if this repo installs public packages only.
RUN --mount=type=cache,target=/root/.bun/install/cache \
    --mount=type=secret,id=LAPACKAGE_TOKEN,required=true \
    sh -eu -c 'trap "rm -f /root/.npmrc" 0; \
      printf "@kucuks:registry=https://packages.kucuks.com/\n//packages.kucuks.com/:_authToken=%s\n" "$(tr -d "\r\n" < /run/secrets/LAPACKAGE_TOKEN)" > /root/.npmrc; \
      bun install --frozen-lockfile --ignore-scripts'
COPY src ./src
COPY tsconfig.json ./
RUN bun run build && chmod -R a+rX /app/dist

FROM node:24-slim@sha256:<digest> AS runtime
WORKDIR /app
ENV NODE_ENV=production
# Copy pruned production node_modules as well if the app is not bundled.
COPY --from=build --chown=node:node /app/dist ./dist
USER node
RUN node --check dist/main.cjs
EXPOSE 3000
CMD ["node", "dist/main.cjs"]
```

## 3. Compose, Traefik Edge & Portainer

Production workloads run on Docker Standalone hosts (`kucuks-de` / `kucuks-server` and `kucuks-tr-01`) with host-local control planes and immutable image references.

- Pin every production `image:` to an immutable `@sha256:` digest, never `:latest` or a floating tag.
- Configure baseline runtime guards on every production service: `init: true` (reaps zombies and forwards `SIGTERM`), `restart: unless-stopped`, a real `healthcheck` (paired with `depends_on: condition: service_healthy`), `deploy.resources.limits` for CPU and RAM, `stop_grace_period`, and `json-file` log rotation (`max-size`, `max-file`). Drop Linux capabilities (`cap_drop: ["ALL"]`) and set `no-new-privileges:true` unless a service documents a required capability.
- Supply runtime secrets through mounted files (`*_FILE: /run/secrets/...` or root-owned host env files outside Git), never plain YAML strings or command-line flags.
- Isolate data networks and never publish internal ports on `0.0.0.0` (Docker iptables rules bypass UFW). Containerized databases and queues sit on an `internal: true` network with no attachment to `infra`. Native host data services (MongoDB, Redis) bind loopback and the private Docker host gateway only, reached via `extra_hosts: ["<alias>:host-gateway"]` and scoped firewall rules.
- Protect shared edge resources: mark the `infra` network and ACME storage (`traefik_traefik-letsencrypt`) as `external: true` so stack recreates never erase TLS certificates. Run the edge proxy with `--providers.docker.exposedbydefault=false`, mount `/var/run/docker.sock` read-only (`:ro`), and set `traefik.docker.network: "infra"` on any multi-network container so routing never picks an internal IP.
- Bind management surfaces (Portainer UI, proxy dashboard, metrics) to `127.0.0.1` only and reach them over SSH tunnels (`scripts/Invoke-Remote.ps1`), never public ports.
- Roll coupled roles (`api`, `web`, `worker`, `scheduler`, `permission-sync`) to the same immutable digest together. Stale worker or sync containers break schema and permission handshakes.

```yaml
services:
  api:
    image: ghcr.io/kucuks/app-api@sha256:<digest>
    init: true
    restart: unless-stopped
    read_only: true
    tmpfs: ["/tmp"]
    cap_drop: ["ALL"]
    security_opt: ["no-new-privileges:true"]
    stop_grace_period: 20s
    environment:
      DATABASE_URL_FILE: /run/secrets/db_url
    secrets: [db_url]
    healthcheck:
      test: ["CMD", "node", "-e", "fetch('http://127.0.0.1:3000/healthz').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]
      interval: 15s
      timeout: 5s
      retries: 3
      start_period: 15s
    deploy:
      resources:
        limits: { cpus: "1.0", memory: 512M }
    logging:
      driver: json-file
      options: { max-size: "10m", max-file: "3" }
    labels:
      traefik.enable: "true"
      traefik.docker.network: "infra"
    networks: [infra, internal]

secrets:
  db_url:
    file: /etc/app/secrets/db_url

networks:
  infra:
    external: true
  internal:
    internal: true
```

## 4. CI/CD Pipelines (GitHub Actions & Woodpecker CI)

- Keep GitHub Actions passive by default: trigger workflows with `on: workflow_dispatch` only, with no automatic `push`, `pull_request`, or `schedule` triggers unless a repository explicitly opts in. Run routine checks locally or on self-hosted Woodpecker CI, and invoke GitHub Actions manually when needed.
- Pin third-party GitHub Actions to full 40-character commit SHAs with a trailing version comment (`# v4.2.2`). Pin Woodpecker plugin images to exact versions or `@sha256:` digests and pass credentials strictly via `from_secret`.
- Set top-level `permissions: contents: read` on every GitHub Actions workflow. Grant write permissions (`packages: write`, `id-token: write`, `attestations: write`) only on the specific job that publishes.
- If a repository ever opts into pull-request triggers, never run untrusted PR head code under `pull_request_target`, and pass untrusted event fields (titles, branch names, comments) through `env:` instead of interpolating `${{ ... }}` directly inside `run:` blocks.
- Add `timeout-minutes` and `concurrency` to every workflow. Set `cancel-in-progress: true` on verify workflows so superseded runs stop fast, and `cancel-in-progress: false` on release or deploy workflows so live rollouts never abort mid-flight.
- Separate verification from delivery. Production builds and deploys run only from explicit manual triggers (`workflow_dispatch` or Woodpecker `manual`), approved version tags, or protected environments, and assert `ACTUAL_SHA == EXPECTED_SHA` before building.
- Harden self-hosted runners (such as `kucuks-tr-01`): run under a dedicated non-root user with rootless Docker or BuildKit, scope credentials to GitHub Environments, and reject untrusted fork pull requests.
- On Tier 2 releases, pass the offline container smoke test before pushing to `ghcr.io`, record published digests, and attach SBOM or signed provenance metadata for externally exposed services.

```yaml
on:
  workflow_dispatch: # passive by default; keep push/pull_request/schedule disabled unless explicitly opted in

permissions:
  contents: read

concurrency:
  group: ci-${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true # use false on release/deploy workflows

jobs:
  verify:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@<40-char-sha> # v4
      - uses: oven-sh/setup-bun@<40-char-sha> # v2
      - run: bun install --frozen-lockfile --ignore-scripts
      - run: bun run check
```

## 5. Live Rollout, Data Safety & Rollback

1. Pre-deploy snapshot: resolve the exact host (`kucuks-server` or `kucuks-tr-01`) and Portainer stack first. Record current `@sha256:` digests for every role, the active Compose SHA-256, and live health before editing anything. For stateful or realtime services (RTC, WebSockets), confirm active drain state before cold restarts.
2. Expand-contract migrations: ship schema changes additively first, backfill and switch reads/writes, then drop legacy fields in a later release. Run schema migrations as a deliberate pre-cutover step (or a locked idempotent job), never as an uncoordinated side effect across multiple starting containers.
3. Backup before risky writes: before destructive or schema changes, take a consistent backup (`mongodump --oplog`, SQLite `VACUUM INTO`, or filesystem snapshot) and test restore on an isolated target. Never point two database processes at one data directory.
4. Post-deploy verification: wait for healthy containers, verify served web asset hashes match the released bundle, and run an authenticated smoke check with an isolated QA account without mutating real user or admin state. Record results under `KUCUKS-TEST 1.0.1` tiers.
5. Rollback reality: stateless image rollbacks revert to the recorded prior digests and Compose file in one step. Once a release accepts live writes, restoring an older backup drops newer writes; roll back the code onto a backward-compatible schema and reconcile writes explicitly. Never remove an active or ambiguous stack or an external TLS volume.

## 6. Adoption

Apply this standard to new pipelines, containers, and rollouts; migrate legacy stacks incrementally during scheduled work. Save an unmodified LF copy at `.read/10-governance/standards/deploy-standard.md` (Profile M/L; see `KUCUKS-LEDGER 1.0.0` §5 for Profile S, `.prettierignore`, and `language.extra`), link it from `.read/INDEX.md`, and reference the local copy in root `AGENTS.md`:

```markdown
Shared deploy, Docker, and CI/CD policy: [KUCUKS-DEPLOY 1.0.0](.read/10-governance/standards/deploy-standard.md) (upstream: `kucuks/standards/deploy-standard.md`). Adopting this document is not proof of current runtime or pipeline compliance and grants no permission to deploy, push images, restart services, or rotate secrets; active approval, permission, and pause rules take precedence.
```
