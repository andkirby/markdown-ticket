---
name: mdt-refactor
description: Assess, plan, execute, or review structural refactors in MDT frontend, backend, and shared packages. Selects project architecture owners and preservation checks alongside controlled-refactor.
---

# MDT Refactoring

Load `controlled-refactor` from the available skill catalog and use the mode
requested by the user. It owns the scope, baseline, execution and completion
contracts; this skill selects MDT-specific documents and evidence.

## Select affected owners

Read the applicable rows before planning a change. Paths below are relative to
this skill; follow additional owner-document links for the affected capability.

| Area | Read | Establish before changing code |
| --- | --- | --- |
| Frontend | [Conventions](../../../frontend/src/AGENTS.md), [route architecture](../../../docs/architecture/frontend-routes-architecture.md) | State and persistence owners, effect order, interaction lifetimes and rendered contracts |
| Backend | [Server guide](../../../server/CLAUDE.md), [server architecture](../../../server/docs/ARCHITECTURE.md) | Capability entrypoints, API/auth contracts, write ordering and runtime start/stop owners |
| Shared / contracts | [Shared guide](../../../shared/CLAUDE.md), [shared architecture](../../../shared/ARCHITECTURE.md), [domain contracts](../../../domain-contracts/AGENTS.md) | Canonical policy/schema owners, public imports and affected REST/CLI/MCP consumers |
| CLI / MCP | [CLI guide](../../../cli/AGENTS.md), [MCP guide](../../../mcp-server/CLAUDE.md) | Shared operation ownership, command/tool interfaces and transport output contracts |
| Cloud | [Worker guide](../../../cloud/AGENTS.md), [cloud architecture](../../../docs/architecture/cloud-sync/README.md) | Data authority, delivery/recovery, migration and resource-lifecycle contracts |

When impact crosses a row, read both owners and include affected consumers in
verification. For frontend presentation edits, also apply `mdt-frontend`.
Keep architecture facts in these owner documents; record target decisions in the
task's plan rather than copying them into this skill.

## Select preservation evidence

- Frontend: use colocated behavior tests and relevant browser journeys for state,
  effect and interaction changes. Select graph checks and prerequisites from the
  route architecture's Dependency rules section.
- Backend: use API/OpenAPI and service tests for affected contracts; exercise
  start/stop, failure disposal and request completion when resource ownership moves.
  Select module and decoder checks from the server architecture and package scripts.
- Shared/contracts and adapters: verify affected public consumers and their required
  builds. Use `shared/test-lib` for filesystem/process integration, following its
  guide; use the Worker guide's harness when cloud behavior is affected.

Record exact baseline/candidate commands, existing failures and unverified lanes.
Evaluate complexity across changed and extracted files together. Add an abstraction
only where a concrete responsibility or I/O boundary justifies it.

## Keep one evidence owner

For ticket work, keep the plan and result under the existing `docs/CRs/<ticket>/`
directory; otherwise use `controlled-refactor`'s artifact contract. Reconcile the
affected architecture owners against the final patch and link executed evidence
from that result.

Examples: [Board plan](../../../docs/CRs/MDT-279/plan.md) and
[result](../../../docs/CRs/MDT-279/result.md); [backend plan](../../../docs/CRs/MDT-266/prep/refactoring-plan.md)
and [result](../../../docs/CRs/MDT-266/execution/result.md). These are historical
examples; derive current scope and baselines from the task at hand.
