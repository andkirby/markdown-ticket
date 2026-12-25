# scripts/ — Repo Tooling

Guidance for agents working in this directory.

## Rules

- `scripts/` is repo tooling and is **tracked by default** — eslint and the root tsconfig (`include: ["scripts"]`) cover it automatically. A new tool needs zero gitignore or config work: drop it in with a header comment stating its purpose.
- The `_*` prefix is the local-scratch convention — never commit those.
- `scip-finder` and `scip-index` are globally installed (homebrew); usage is documented in the root `AGENTS.md`. The local `scripts/index.scip` is a regenerable index artifact (ignored).
- Hand-written `.js` needs an explicit `!` negation in `.gitignore` (the global `**/*.js` rule exists for build output).

## Inventory (tracked)

| Entry | Purpose | Referenced by |
|---|---|---|
| `e2e/` | E2E wrapper + out-of-process backend + temp-dir cleanup (MDT-239) — design rationale in [e2e/AGENTS.md](e2e/AGENTS.md) | `package.json` `test:e2e*` |
| `worktree-ports.ts`, `worktree-ports.test.ts` | Automatic dev ports for linked git worktrees: a random per-worktree port group in 31100-39999 (frontend = base, backend +1, MCP HTTP +2) written to the gitignored `.env.local`; no-op in the main checkout; fail-open. Rewrites keep every user line (also after a damaged block); a port set by hand is left out of the block so it wins. Test: `bun test scripts/worktree-ports.test.ts` | `worktree:ports`, `dev*` scripts, `.bb-env-setup.sh`, `DEBUG.md` |
| `validate-ts.sh`, `validate-changed-ts.sh` | tsc per project / changed files | `validate:ts*` |
| `lint-changed.sh` | eslint on changed files | `lint:changed*` |
| `smart-server.sh` | Dev server lifecycle | `smart-server*`, `DEBUG.md` |
| `inspect-config.ts` | Where each setting lives | `inspect:config*`, `docs/CONFIG_INSPECTION.md` |
| `publish-stable-release.ts`, `releases/` | Explicit maintainer stable publication, exact source/read-back and replay policy (MDT-276) | `release:stable`, `docs/RELEASE_PUBLISHING.md` |
| `build-styleguide.ts` | Bundle live production badge examples as classic JS and CSS for sandboxed/raw HTML preview | `build:styleguide`, `build`, `dev`, `dev:lan` |
| `tests-report.sh` | FAIL-file test report | `DEBUG.md` |
| `parse-css.mjs`, `setup-css-gate.sh` | CSS syntax pre-commit gate | lefthook |
| `install-git-hooks.sh`, `githooks/` | Hook installation | `hooks:install` |
| `postinstall-hooks.ts` | Root `postinstall`: runs `lefthook install` when lefthook is on PATH; otherwise prints a notice so `bun install` succeeds (fresh clones, CI) | `postinstall` |
| `validate-mermaid-md` | Mermaid block linting | lefthook |
| `check-boundary-validation.ts`, `check-boundary-validation.test.ts`, `boundary-validation-legacy.json` | Request/decoder convention gate (MDT-258/290): raw `req.body/params/query` reads, Request delegations and file decoders must go through the canonical parser, or match an exact reviewed exception; stale exceptions fail. Untyped callbacks inside the canonical `trackRequest` wrapper count as route callbacks; a decoded value annotated `unknown` stays opaque (a later assertion still fails); `parsePinStateOrDefault`/`parseDocumentFavStateOrDefault` count as canonical tolerant parsers | `check:boundaries`, `test:boundaries`, CI |
| `check-module-boundaries.ts`, `check-module-boundaries.test.ts`, `module-boundary-exceptions.json` | Resolved import/ownership and runtime-cycle gate, rejecting fixtures and exact compatibility exceptions; separate from the request/decoder gate | `check:modules`, `test:modules`, CI |
| `check-frontend-boundaries.test.ts`, `frontend-boundaries.fixtures.ts` | Real dependency-cruiser fixtures and CLI-exit checks for the root `.dependency-cruiser.cjs` frontend policy; backend rules remain separate | `test:frontend:modules`, CI |
| `eslint-coverage.test.ts` | Guards that the CLI and root ESLint configs still lint `cli/src/output` and its tests (antfu's default `**/output` exclude is removed) | `test:lint-coverage`, CI |
| `watch-bench/` | File-watcher benchmark (macOS FSEvents stream limit, many and large projects): candidates, scenarios, measured results and the prototype shared-stream watcher — see [watch-bench/README.md](watch-bench/README.md) | `docs/architecture/event-system/EVENT_SYSTEM.md`, `PathWatcherService.ts` |
| `check-shared-usage.sh` | Dead-code check in shared/ via `scip-finder` | — |
| `sync-dates.ts` | Frontmatter dates ← git history | `docs/review-dates-*.md` |
| `build-trace-store.ts`, `render-traceability-view.ts`, `render-verification-report.ts` | Spec-trace store + report renderers | spec-trace workflow |
| `migrate-*.sh`, `migrate-blocks.ts`, `lib/` | Historical one-time migrations | — |
| `blarify/` | Code-graph build/watch (external service) | own README |
