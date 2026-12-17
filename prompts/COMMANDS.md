# Markdown Ticket commands

For ordinary work, ask your assistant to **implement MDT-123** or use a command below.

| Command | Use it to |
| --- | --- |
| [`/mdt:implement`](mdt/commands/implement.md) | Deliver a ticket or resume its existing plan |
| [`/mdt:review`](mdt/commands/review.md) | Check a ticket change and report findings with evidence |
| [`/mdt:ticket-creation`](mdt/commands/ticket-creation.md) | Create a ticket with an outcome and acceptance examples |
| [`/mdt:suggest`](mdt/commands/suggest.md) | Find the next useful action |

## Focused commands

- **Agree on behavior.** Use [Clarification](mdt/commands/clarification.md) for open decisions, [Requirements](mdt/commands/requirements.md) for a behavior contract, or [BDD](mdt/commands/bdd.md) for acceptance examples.
- **Work through a design.** Use [Architecture](mdt/commands/architecture.md) for ownership and migration, [Assess](mdt/commands/assess.md) for fit with the current system, or [PoC](mdt/commands/poc.md) to test an assumption. Use [Domain Lens](mdt/commands/domain-lens.md) for domain constraints or [Domain Audit](mdt/commands/domain-audit.md) to examine existing structure.
- **Verify or hand off.** Use [Tests](mdt/commands/tests.md) for targeted verification or [Tasks](mdt/commands/tasks.md) for a plan someone needs to resume or split.
- **Review delivered work.** Use [Tech Debt](mdt/commands/tech-debt.md) for maintenance risks or [Reflection](mdt/commands/reflection.md) to record findings and reconcile affected docs.

[`/mdt:implement-agentic`](mdt/commands/implement-agentic.md) routes older invocations to the current implementation prompt.
Each focused prompt documents the context and tools it needs.
