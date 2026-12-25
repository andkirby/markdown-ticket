# Choose a workflow

**Ordinary delivery starts with the ticket.** Read the acceptance and repository instructions, implement, simplify the diff, run relevant checks, and report the evidence. Higher-risk changes also get an independent review. See [the implementation prompt](mdt/commands/implement.md).

Use a dedicated command when its result changes what happens next.

| Situation | Useful next step |
| --- | --- |
| Product answers would change the implementation | Ask the focused question or use [Clarification](mdt/commands/clarification.md) |
| The team needs an agreed behavior contract | Use [Requirements](mdt/commands/requirements.md) or record examples in the ticket |
| Fit, ownership, or a migration is unclear | Use [Assess](mdt/commands/assess.md) or [Architecture](mdt/commands/architecture.md) |
| A technical assumption needs evidence | Use a bounded [Proof of Concept](mdt/commands/poc.md) |
| The feature needs a concrete acceptance or preservation check | Use [BDD](mdt/commands/bdd.md) or [Tests](mdt/commands/tests.md) |
| Work spans handoffs or several independently testable increments | Use [Tasks](mdt/commands/tasks.md) or resume the existing plan |
| A change needs a separate review, or the review from implementation is pending | Use [Review](mdt/commands/review.md) with a fresh reviewer, then replay acceptance after repairs |

Follow each project's documented delivery requirements. If an existing plan already contains the required decisions or evidence, resume from that work. [Command reference](COMMANDS.md)

For an explicit legacy lifecycle or recorded pipeline resume, use the [versioned archive](mdt/legacy/README.md).
