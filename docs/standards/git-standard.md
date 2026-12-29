# Kucuks Git Standard

Document ID: `KUCUKS-GIT` · Version: `1.0.0` · Effective date: `2026-12-29` · Status: active  
Canonical source: `kucuks/standards/git-standard.md` · Companions: [Test 1.0.1](test-standardı.md), [Engineering 1.2.0](engineering-standard.md), [Documentation 1.0.0](doc-standard.md), [Deploy 1.0.0](deploy-standard.md), [Memory 1.0.0](memory-standard.md), [Ledger 1.0.0](ledger-standard.md), [Catalog 1.0.0](catalog-standard.md)

This standard keeps Git history readable without slowing daily work. It covers commit grouping, commit messages, branches, and push safety. Test evidence stays in `KUCUKS-TEST 1.0.1`, code structure in `KUCUKS-ENG 1.2.0`, and `.gitattributes` plus secret scanning in `KUCUKS-DOC 1.0.0`. Adopting this document grants no permission to commit, push, rebase, or rewrite history; active approval and pause rules always win.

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

Skip blind `git add -A` when unrelated tasks sit together. Group by layer and commit bottom-up: tooling/prep (`build`/`ci`/`refactor`) → core/contracts → services (`api`) → consumers (`web`/`native`) → standalone docs/deploy (`docs`/`deploy`).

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

[optional body — only when "why" is non-obvious]
[optional footer — BREAKING CHANGE, Refs, Co-authored-by]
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
- **Subject:** Imperative mood (`add`, `fix`, `remove`, `harden`), lowercase start (except proper nouns such as `Nginx`, `SQLite`, `Tauri`), no trailing period. Aim around 72 characters so logs stay scannable; do not waste time trimming a clear 80-character subject, just avoid 100+ character multi-topic sentences.
- **Language:** Follow the repository's existing commit language; Kucuks defaults to **English** when unset. Keep one language per repository.
- **Body and footers:** Skip bodies on routine commits (most commits need only one line). Add a body only to record non-obvious *why* or trade-offs; never paste file lists. For breaking changes add `!` and a `BREAKING CHANGE:` migration note. Credit co-authors with `Co-authored-by: Name <email>`. On PowerShell 5.1, wrap messages containing `$` in single quotes (`'...'`) or pass `-F <file>`.

## 3. Keeping Messages Free of AI Slop

| Weak | Problem | Clear |
| --- | --- | --- |
| `feat(auth): seamlessly enhance robust authentication paradigm` | Empty buzzwords | `feat(auth): require DPoP proof on token refresh` |
| `fix: bug fix` / `wip` / `update files` | Zero search signal | `fix(sqlite): wait 5s on busy lock before failing` |
| `fix(media,native,deploy): harden Clear v4 audio and bypass Nginx auth` | Two unrelated changes | Split into `fix(audio): ...` and `fix(deploy): ...` |
| `refactor(p15): clean up code and misc improvements` | Sprint code + vague wording | `refactor(native): serialize power sync onto Tauri main thread` |

Review AI-drafted commit messages before committing: delete filler adjectives, drop invented rationales absent from the diff, and remove unnecessary bodies.

## 4. Branches, History, and Safety

- **Trunk & branches:** Default branch is `main` (`git config --global init.defaultBranch main`); never keep both `main` and `master`. Direct commits to `main` are allowed on solo/trunk repos. When you open a branch, name it `<type>/<short-kebab-slug>` (or `<tool>/<slug>` for agent branches), merge linearly (**Rebase / Fast-forward** for clean commits, **Squash & Merge** for noisy WIP), and delete merged branches. Tag releases with SemVer (`v0.2.0`).
- **Quick pre-commit check:** Glancing at `git status --short` and `git diff --staged --stat` takes two seconds and catches stray logs, temp files, or secrets (`.env`, `.local/`, `.secrets/`, `.artifacts/`, `*.pem`, `*.key`; full secret rules live in `KUCUKS-DOC 1.0.0` Check #12A).
- **Hard red lines:** Never bypass hooks with `--no-verify` (`-n`). Never run `git push --force`, `git reset --hard`, `git checkout -- .`, or `git clean -fd` without explicit approval (use `--force-with-lease` when an approved force-update is needed). If a secret leaks into history, rotate it immediately rather than hiding it with a delete commit.
- **Optional hardening:** SSH commit signing (`gpg.format = ssh`, Ed25519) is recommended for public or production release repos, not required on every local scratch repo. Line endings (`.gitattributes`) and Windows case-only `git mv` rules stay in `KUCUKS-DOC 1.0.0` §6.3.

## 5. `.gitignore` Baseline

Keep every repository's `.gitignore` focused on project outputs, local secrets, and agent scratch directories. Put personal editor or OS ignores (`*.swp`, `.DS_Store`, `Thumbs.db`) in your global `~/.config/git/ignore` as well so teammates do not fight over them.

- Always ignore local secret files (`.env`, `.env.*`, `.local/`, `.secrets/`, `*.pem`, `*.key`), and always keep template files tracked (`!.env.example`).
- Never ignore primary lockfiles (`bun.lock`, `Cargo.lock`, `uv.lock`) on apps or workspaces.
- Adding a rule to `.gitignore` does not untrack a file already in Git; run `git rm --cached <path>` to remove it from the index without deleting it locally.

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

Apply this standard to new commits only; never rewrite old history for style. Save an unmodified LF copy at `.read/10-governance/standards/git-standard.md` (Profile M/L; see `KUCUKS-LEDGER 1.0.0` §5 for Profile S, `.prettierignore`, and `language.extra`), link it from `.read/INDEX.md`, and reference the local copy in root `AGENTS.md`:

```markdown
Shared Git policy: [KUCUKS-GIT 1.0.0](.read/10-governance/standards/git-standard.md) (upstream: `kucuks/standards/git-standard.md`). Adopting this document does not require rewriting historical commits and grants no permission to commit, push, or rewrite history; active approval, permission, and pause rules take precedence.
```
