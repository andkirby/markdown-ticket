#!/usr/bin/env bash
# bb runs this once in every NEW managed worktree (cwd = the new worktree).
#
# A fresh worktree contains tracked files only: no node_modules, no domain-contracts/dist,
# no shared/dist. Without them nothing builds, tests or starts. Keep this file tracked, or
# new worktrees will not contain it and bb will skip it.
#
# Failure policy: bb removes the worktree when this exits non-zero. Only `bun install` is
# fatal (nothing works without dependencies). The builds warn and continue, so a broken
# in-progress main can never stop a thread from opening to fix it.
#
# Dev servers are NOT started here. Their ports are assigned here, once, so a worktree never
# competes with the main checkout (3001/3002/3075) or another worktree: scripts/worktree-ports.ts
# writes a per-worktree block to the gitignored .env.local that the servers already read.
set -u

echo "[bb-env-setup] bun install --frozen-lockfile"
bun install --frozen-lockfile || { echo "[bb-env-setup] bun install failed" >&2; exit 1; }

# Never fatal: the dev scripts re-run it, so a skipped step is repaired on first `bun run dev:full`.
bun scripts/worktree-ports.ts || echo "[bb-env-setup] WARNING: worktree-ports failed; dev scripts will retry" >&2

# Build order matters (docs/DEVELOPMENT_GUIDE.md): domain-contracts -> shared.
for target in build:domain-contracts build:shared; do
  echo "[bb-env-setup] bun run ${target}"
  bun run "${target}" || echo "[bb-env-setup] WARNING: ${target} failed; run it manually before building dependents" >&2
done

echo "[bb-env-setup] done"
