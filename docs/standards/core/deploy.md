---
id: "KUCUKS-DEPLOY"
version: "2.0.0"
category: "core"
status: "active"
profiles: ["S", "M", "L"]
archetypes: ["A", "B", "C", "D", "E", "F"]
tasks: ["deploy", "full"]
stacks: []
domains: []
depends_on: ["KUCUKS-GOV", "KUCUKS-GIT"]
legacy_aliases: ["standards/deploy-standard.md"]
---

# Kucuks Deploy, Docker & CI/CD Standard

Document ID: `KUCUKS-DEPLOY` · Version: `2.0.0` · Effective date: `2026-12-31` · Status: active
Canonical source: `kucuks/standards/core/deploy.md` · Depends on: [KUCUKS-GOV 2.0.0](governance.md), [KUCUKS-GIT 2.0.0](git.md)
Companions: `core/testing.md`, `core/engineering.md`, `core/documentation-security.md`

This standard defines container builds, runtime boundaries, CI/CD pipelines, and live rollouts across Kucuks hosts. Test evidence stays in [KUCUKS-TEST 1.0.1](../test-standardı.md), application code in `core/engineering.md`, secret scanning in `core/documentation-security.md`, and commits plus `.gitignore` in [git.md](git.md). Adopting this document grants no permission to deploy, push images, restart services, or rotate secrets; active approval and pause rules always win.

## 1. Two Tiers: Keep Small Repos Fast

Select the tier that matches what the repository delivers and skip ceremony that buys nothing:

| Requirement | Tier 1 (Library, CLI, or Local App) | Tier 2 (Production Container & Live Service) |
| --- | --- | --- |
| CI verification | Fast lint, typecheck, and unit tests (GitHub Actions passive via `workflow_dispatch` by default; `contents: read`, SHA-pinned) | Same, plus offline container smoke test before push |
| Container hardening | Optional dev Dockerfile + `.dockerignore` | Multi-stage, digest-pinned, non-root, secret mounts, resource limits |
| Registry & release | Package publish or local build only | Explicit trigger, immutable `@sha256:` rollout, recorded digest receipt |
| Rollout & rollback | Not applicable | Pre-deploy snapshot, expand-contract migrations, post-deploy smoke |

## 2. Dockerfiles & Image Builds

- Put `# syntax=docker/dockerfile:1.7` at line 1 and pair every Dockerfile with `.dockerignore` (or `<Dockerfile>.dockerignore` in monorepos). Strip `.git/`, `.local/`, `.secrets/`, `.artifacts/`, `node_modules/`, `target/`, and unrelated workspace apps from build context.
- Pin every `FROM` base image to a version tag AND an immutable `@sha256:` digest. Separate build stages from minimal runtime bases (`node:24-slim`, `python:3.12-slim`, `debian:bookworm-slim` or distroless for Rust binaries, `nginx:alpine` for static SPAs) so production images never carry compilers, dev dependencies, or build scripts.
- Pass private registry credentials (such as `LAPACKAGE_TOKEN` for `packages.kucuks.com`) strictly through BuildKit secret mounts (`--mount=type=secret`) and delete temporary auth files in an `EXIT` trap. Never place secrets in `ARG`, `ENV`, or copied `.env` files.
- Speed builds with `--mount=type=cache` and lock installs (`bun install --frozen-lockfile --ignore-scripts`, `uv sync --frozen --no-dev`, or `cargo build --locked --release`).
- Run containers as a dedicated non-root `USER` (`node`, `nginx` on port `8080` with `pid /tmp/nginx.pid`, or numeric UID), set explicit artifact permissions (`chmod -R a+rX`), and use `exec`-form `CMD [...]` so `SIGTERM` reaches the process directly. Mount root filesystem read-only with `/tmp` on `tmpfs` whenever writes go strictly to volumes.
- Catch broken bundles and permissions before registry push: run syntax/config checks as the runtime user during build (`node --check`, `nginx -t`) and verify startup in an offline container (`--network=none`) before publishing Tier 2 images.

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
COPY --from=build --chown=node:node /app/dist ./dist
USER node
RUN node --check dist/main.cjs
EXPOSE 3000
CMD ["node", "dist/main.cjs"]
```

## 3. Compose, Traefik Edge & Portainer

Production workloads run on Docker Standalone hosts (`kucuks-de` / `kucuks-server` and `kucuks-tr-01`) with host-local control planes and immutable image digests:

- Pin every production `image:` to an immutable `@sha256:` digest, never `:latest` or a floating tag.
- Configure baseline runtime guards on every production service: `init: true`, `restart: unless-stopped`, a real `healthcheck` (paired with `depends_on: condition: service_healthy`), `deploy.resources.limits` for CPU and RAM, `stop_grace_period`, and `json-file` log rotation (`max-size`, `max-file`). Drop Linux capabilities (`cap_drop: ["ALL"]`) and set `no-new-privileges:true` unless a documented capability is required.
- Supply runtime secrets through mounted files (`*_FILE: /run/secrets/...` or root-owned host env files outside Git), never plain YAML strings or CLI arguments.
- Isolate data networks and never publish internal ports on `0.0.0.0` (Docker iptables rules bypass UFW). Containerized databases and queues sit on an `internal: true` network detached from `infra`. Native host data services (MongoDB, Redis) bind loopback and private Docker host gateway only, reached via `extra_hosts: ["<alias>:host-gateway"]` and scoped firewall rules.
- Protect shared edge resources: mark `infra` network and ACME storage (`traefik_traefik-letsencrypt`) `external: true` so stack recreates never erase TLS certificates. Run edge proxy with `--providers.docker.exposedbydefault=false`, mount `/var/run/docker.sock` read-only (`:ro`), and set `traefik.docker.network: "infra"` on multi-network containers so routing never selects an internal bridge IP.
- Bind management surfaces (Portainer UI, proxy dashboard, metrics) strictly to `127.0.0.1` and reach them over SSH tunnels (`scripts/Invoke-Remote.ps1`), never public ports.
- Roll coupled roles (`api`, `web`, `worker`, `scheduler`, `permission-sync`) to the exact same immutable digest together so worker and permission handshakes never drift.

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
      test: ["CMD", "node", "-e", "fetch('http://127.0.0.1:3000/health/ready').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]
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

- Keep GitHub Actions passive by default: trigger workflows strictly via `on: workflow_dispatch`, with zero automatic `push`, `pull_request`, or `schedule` triggers unless a repository explicitly approves them. Run routine checks locally or on self-hosted Woodpecker CI.
- Pin third-party GitHub Actions to full 40-character commit SHAs with a trailing version comment (`# v4.2.2`). Pin Woodpecker plugin images to exact versions or `@sha256:` digests and pass credentials strictly via `from_secret`.
- Set top-level `permissions: contents: read` on every GitHub Actions workflow. Grant write scopes (`packages: write`, `id-token: write`, `attestations: write`) solely on the specific publishing job.
- If a repository ever opts into PR triggers, never execute untrusted PR head code under `pull_request_target`, and pass untrusted event fields through `env:` instead of direct `${{ ... }}` interpolation inside `run:`.
- Declare `timeout-minutes` and `concurrency` on every workflow (`cancel-in-progress: true` on verify jobs; `cancel-in-progress: false` on release/deploy jobs).
- Separate verification from delivery. Production builds and deploys run only from explicit manual triggers (`workflow_dispatch` or Woodpecker `manual`), approved version tags, or protected environments, asserting `ACTUAL_SHA == EXPECTED_SHA` before building.
- Harden self-hosted runners (`kucuks-tr-01`): run as a dedicated non-root user with rootless Docker/BuildKit, scope credentials to GitHub Environments, and reject untrusted fork PRs.
- On Tier 2 releases, pass the offline container smoke test before pushing to `ghcr.io`, record published digests, and attach CycloneDX SBOM and SLSA provenance attestations.

```yaml
on:
  workflow_dispatch: # passive by default; keep push/pull_request/schedule disabled unless explicitly opted in

permissions:
  contents: read

concurrency:
  group: ci-${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true # set false on release/deploy workflows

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

1. **Pre-deploy snapshot:** Resolve the exact host (`kucuks-server` or `kucuks-tr-01`) and Portainer stack first. Record current `@sha256:` digests for every role, active Compose SHA-256, and live health before editing. Confirm drain state before cold-restarting realtime/WebSocket services.
2. **Expand-contract migrations:** Ship schema changes additively first, backfill and switch reads/writes, then drop legacy fields in a later release. Execute migrations as a deliberate pre-cutover step or locked idempotent job, never an uncoordinated container startup race.
3. **Backup before risky writes:** Take a consistent backup (`mongodump --oplog`, SQLite `VACUUM INTO`, or filesystem snapshot) and verify restore on an isolated target. Never point two database processes at one data directory.
4. **Post-deploy verification:** Wait for healthy containers, verify served asset hashes match the released bundle, and run an authenticated smoke check with an isolated QA account without mutating real user or admin state. Record results under `KUCUKS-TEST 1.0.1` tiers.
5. **Rollback reality:** Stateless image rollbacks revert to recorded prior digests and Compose in one step. Once a release accepts live writes, restoring an older backup drops newer writes; roll back code onto a backward-compatible schema and reconcile explicitly. Never remove an active stack or external TLS volume.

## 6. Adoption

Apply to new pipelines, containers, and rollouts; migrate legacy stacks incrementally. Mirror via `scripts/sync_standards.py sync` into `.read/10-governance/standards/core/deploy.md` and reference the local mirror in `AGENTS.md`.
