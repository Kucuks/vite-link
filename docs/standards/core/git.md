---
id: "KUCUKS-GIT"
version: "2.0.0"
category: "core"
status: "active"
profiles: ["S", "M", "L"]
archetypes: ["A", "B", "C", "D", "E", "F"]
tasks: ["code", "deploy", "full"]
stacks: []
domains: []
depends_on: ["KUCUKS-GOV"]
legacy_aliases: ["standards/git-standard.md"]
---

# Kucuks Git Standard

Document ID: `KUCUKS-GIT` · Version: `2.0.0` · Effective date: `2026-12-31` · Status: active
Canonical source: `kucuks/standards/core/git.md` · Depends on: [KUCUKS-GOV 2.0.0](governance.md)
Companions: `core/testing.md`, `core/engineering.md`, `core/documentation.md`, `core/deploy.md`

This standard keeps Git history readable without slowing daily work. It covers commit grouping, commit messages, branches, and push safety. Test evidence stays in [KUCUKS-TEST 1.0.1](../test-standardı.md), code structure in `core/engineering.md`, and `.gitattributes` plus secret scanning in `core/documentation-security.md`. Adopting this document grants no permission to commit, push, rebase, or rewrite history; active approval and pause rules always win.

## 1. Grouping Changes

One commit should represent one clear change that builds on its own and can be reverted cleanly. If all modified files serve one task, stage and commit them in one shot; never invent artificial splits.

Split only when unrelated work accumulates in the same working tree:

| Situation | Action | Why |
| --- | --- | --- |
| Broad refactor or formatting sweep + feature/fix | **Split** | Moving lines hides logic changes during review. Land `refactor`/`style` first, then `feat`/`fix`. |
| Unrelated areas (for example, audio fix + Nginx config) | **Split** | Reverting one in production must not undo the other. |
| Standalone or bulk dependency/CI upgrade + product code | **Split** | Large lockfile diffs bury product changes. Adding one package required by a small `feat` may stay with that `feat`. |
| Feature or fix + its tests and required docs | **Keep together** | Splitting leaves half-finished commits. |
| Breaking contract + API + generated client | **Keep together** | Intermediate commits would fail to compile. |

### Grouping a Multi-Task Working Tree

Skip blind `git add -A` when unrelated tasks sit together. Group by layer and commit bottom-up: tooling/prep (`build`/`ci`/`refactor`) -> core/contracts -> services (`api`) -> consumers (`web`/`native`) -> standalone docs/deploy (`docs`/`deploy`).

In an interactive terminal, split mixed edits inside one file with `git add -p <path>`. In non-interactive or agent runs, keep unrelated tasks out of the same edit pass and stage explicit paths (`git add <path>`).

```powershell
git status --short
git add deploy/nginx/web-nginx.conf
git commit -m 'fix(deploy): bypass Nginx auth subrequest for static audio assets'

git add apps/web/src/domains/call/audio-recovery.ts
git commit -m 'fix(audio): prevent dry signal leak during Clear v4 stall recovery'
```

## 2. Commit Messages (Conventional Commits 1.0.0)

```text
<type>[(<scope>)][!]: <short description>

[optional body -- only when "why" is non-obvious]
[optional footer -- BREAKING CHANGE, Refs, Co-authored-by]
```

| Type | Use for | SemVer |
| --- | --- | --- |
| `feat` | New user, API, or CLI capability | MINOR |
| `fix` | Bug, regression, or security fix | PATCH |
| `refactor` | Code cleanup with unchanged behavior | None |
| `perf` | Measurable speed or memory improvement | None *(or PATCH if configured)* |
| `docs` | Docs, runbooks, release notes, or comments only | None |
| `test` | Tests or fixtures only | None |
| `build` | Build pipeline, packaging, or dependency updates | None |
| `ci` | GitHub Actions, Woodpecker, or CI scripts | None |
| `style` | Formatting or lint-only sweeps | None |
| `chore` | Release bumps, repo config, or maintenance | None |
| `revert` | Reverting an earlier commit (`This reverts commit <sha>.`) | Matches reverted type |

### Practical Rules

- **Scope:** Lowercase `kebab-case`, naming one subsystem (`api`, `web`, `native`, `laflex`, `laops`, `release`). Up to two tightly coupled scopes (`fix(web,native):`) are fine; three or more usually mean the commit should be split. Never put sprint or ticket codes (`p15`, `w1`, `#404`) or filenames (`role.ts`) in the scope. Omit scope for repo-wide changes (`chore: sync editorconfig indent rule`).
- **Releases:** Use `chore(release): release <name> <version>` for version bumps (never custom `release:` or `feat: release ...`) and `docs(release):` for deployment or digest records.
- **Subject:** Imperative mood (`add`, `fix`, `remove`, `harden`), lowercase start (except proper nouns such as `Nginx`, `SQLite`, `Tauri`), no trailing period. Aim around 72 characters so logs stay scannable; avoid 100+ character multi-topic sentences.
- **Language:** Follow the repository's existing commit language; Kucuks defaults to **English** when unset. Keep one language per repository.
- **Body and footers:** Skip bodies on routine commits. Add a body only to record non-obvious *why* or trade-offs; never paste file lists. For breaking changes add `!` and a `BREAKING CHANGE:` migration note. Credit co-authors with `Co-authored-by: Name <email>`. On PowerShell 5.1, wrap messages containing `$` in single quotes (`'...'`) or pass `-F <file>`.

## 3. Keeping Messages Free of AI Slop

| Weak | Problem | Clear |
| --- | --- | --- |
| `` `feat(auth): enhance authentication paradigm` `` | Empty buzzwords | `feat(auth): require DPoP proof on token refresh` |
| `fix: bug fix` / `wip` / `update files` | Zero search signal | `fix(sqlite): wait 5s on busy lock before failing` |
| `fix(media,native,deploy): harden Clear v4 audio and bypass Nginx auth` | Two unrelated changes | Split into `fix(audio): ...` and `fix(deploy): ...` |
| `refactor(p15): clean up code and misc improvements` | Sprint code + vague wording | `refactor(native): serialize power sync onto Tauri main thread` |

Review AI-drafted commit messages before committing: delete filler adjectives, drop invented rationales absent from the diff, and remove unnecessary bodies.

## 4. Branches, History & Safety

- **Trunk & branches:** Default branch is `main` (`git config --global init.defaultBranch main`); never keep both `main` and `master`. Direct commits to `main` are allowed on solo/trunk repos. When opening a branch, name it `<type>/<short-kebab-slug>` (or `<tool>/<slug>` for agent branches), merge linearly (Rebase / Fast-forward for clean commits, Squash & Merge for noisy WIP), and delete merged branches. Tag releases with SemVer (`v0.2.0`).
- **Pre-commit check:** Inspect `git status --short` and `git diff --staged --stat` to catch stray logs, temp files, or secrets (`.env`, `.local/`, `.secrets/`, `.artifacts/`, `*.pem`, `*.key`; full secret rules live in `core/documentation-security.md`).
- **Hard red lines:** Never bypass hooks with `--no-verify` (`-n`). Never run `git push --force`, `git reset --hard`, `git checkout -- .`, or `git clean -fd` without explicit approval (use `--force-with-lease` when an approved force-update is needed). If a secret leaks into history, rotate it immediately rather than hiding it with a delete commit.
- **Workspace root discipline:** Keep `G:\Projects\` strictly for Git-tracked repositories with a configured `origin` remote; never store stray caches, raw archives (`*.rar`/`*.zip`), or unversioned folders there (see `KUCUKS-DATA` §1.1).
- **Optional hardening:** SSH commit signing (`gpg.format = ssh`, Ed25519) is recommended for public or production release repos. Line endings (`.gitattributes`) and Windows case-only `git mv` rules stay in `core/documentation-security.md`.

## 5. `.gitignore` Baseline

Keep every repository's `.gitignore` focused on project outputs, local secrets, and agent scratch directories. Put personal editor or OS ignores (`*.swp`, `.DS_Store`, `Thumbs.db`) in global `~/.config/git/ignore`.

- Always ignore local secret files (`.env`, `.env.*`, `.local/`, `.secrets/`, `*.pem`, `*.key`), and always keep template files tracked (`!.env.example`).
- Never ignore primary lockfiles (`bun.lock`, `Cargo.lock`, `uv.lock`) on apps or workspaces.
- Adding a rule to `.gitignore` does not untrack already committed files; run `git rm --cached <path>` to untrack without deleting locally.

```gitignore
# Local secrets and machine state (keep templates)
.env
.env.*
!.env.example
/.local/
/.secrets/
/.artifacts/
*.pem
*.key

# Dependencies, build outputs, caches, and agent scratch dirs
**/node_modules/
**/dist/
**/target/
.venv/
__pycache__/
**/.cache/
coverage/
test-results/
*.tsbuildinfo
*.log
.codex-tmp/
.playwright-cli/
.tmp/
*.sqlite*-wal
*.sqlite*-shm
```

## 6. Adoption

Apply this standard to new commits only; never rewrite old history for style. Mirror via `scripts/sync_standards.py sync` into `.read/10-governance/standards/core/git.md` (Profiles M/L; see `core/ledger.md` §5 for Profile S and `.prettierignore`) and reference the local mirror from `AGENTS.md`.
