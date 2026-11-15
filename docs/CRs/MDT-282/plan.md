# MDT-282 rollout plan

- Baseline: `3e608d01`; evidence predecessor: [MDT-279](../MDT-279/dependency-cruiser.md).
- Parent: [MDT-281](../MDT-281-frontend-architecture-ownership.md); structural follow-ups stay Proposed.

## Delivery

1. Pin the tested dependency-cruiser 18.7.2 in root development dependencies and Bun's authoritative lockfile. Retain the existing Bun 1.3.14 runtime.
2. Promote the tested policy into `.dependency-cruiser.cjs`, the single permanent frontend dependency-policy owner. Keep declarations for concrete pure modules; avoid a new custom graph engine.
3. Promote the 19 fixture inputs into tracked script test material and add former route-ESLint import spellings, package export/asset handling and actual nonzero CLI exits. Use the real policy and isolated filesystem fixtures, not a mocked analyzer.
4. Run parity and real-graph checks before removing the equivalent route-specific ESLint block. Retain the global relative-shared rule and backend/decoder gates.
5. Add local/aggregate commands and steps in the existing boundary workflow. Domain/shared build prerequisites precede the real frontend scan.
6. Reconcile current owner docs, run final gates, record limitations and commit exact task paths. Leave the epic open for its four structural follow-ups.

## Boundaries and verification

- Modifications: root `package.json`, `bun.lock`, `eslint.config.ts`; `.github/workflows/boundary-validation.yml`; an explicit configuration entry in `.knip.json`; route architecture and script inventory; MDT-281/282 documents and child relations.
- Creates: `.dependency-cruiser.cjs`; fixture/test modules in `scripts/`; new epic/follow-up ticket documents; this plan and a result report.
- No frontend runtime source, backend checker/rule inventory, storage, server process or deployment changes. Preserve all existing unrelated dirty paths.
- Baseline: the validated CLI under Bun scans 363 modules / 1,315 dependencies with zero violations. Existing module checks are recorded separately.
- Required proof: maintained fixtures plus failing CLI exits; real scan; root/tooling and frontend lint/types; frontend tests; existing module/decoder checks and tests; frozen install; Markdown/link checks; unchanged backend/exception inventory; scoped commit review.
- Browser tests are not required for this tooling-only change unless a frontend runtime file changes. Remote GitHub execution requires a later authorized push and is not claimed here.
- Full Knip has two already recorded findings in untouched shared/MCP code. Report them separately; do not broaden this rollout to clear unrelated debt.
- Temporary logs: `/tmp/mdt-frontend-epic/`. Durable accepted results: `result.md` beside this plan.
