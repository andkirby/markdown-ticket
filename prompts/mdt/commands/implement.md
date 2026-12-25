---
description: Implement a Markdown Ticket and verify it through the project's normal entry points.
---

# Implement a ticket

Use the ticket key and any scope from the request.

```text
$ARGUMENTS
```

1. **Read.** Read the ticket through the available MDT ticket tool or `mdt-cli ticket get <key>`. Read the repository instructions, the code that owns the affected behavior, and the relevant tests. Check the worktree and preserve unrelated changes.
2. **Scope.** Identify the behavior to deliver, the callers it affects, and how to verify it. Resolve details from the ticket, repository, and existing behavior. Ask only when a consequential product or compatibility decision remains.
3. **Implement.** Make the smallest complete change. Use existing conventions. Apply a project-required status transition when applicable. Update the ticket or create a planning artifact when requested or required by the project.
4. **Simplify.** Read the full diff of your change. Remove duplicated logic, unneeded complexity, and unrelated edits you introduced. Reuse existing code where it already owns the behavior.
5. **Verify.** Run checks that exercise the changed behavior and its compatibility through real entry points. Add a regression test when requested, required by the repository, or needed to catch a specific failure existing tests would miss.
6. **Review.** Get an independent [review](review.md) when requested, or when the change affects:
   - a shared contract, public API, or stored data format
   - data writes, deletion, or migration
   - authentication, permissions, or secrets
   - behavior across more than one package

   Use a fresh read-only session or a human reviewer. This command authorizes one read-only reviewer. Supply the ticket, exact patch and base, and checks. Fix confirmed findings within the ticket's scope, then rerun the original acceptance checks alongside a reproduction of each finding. If no independent reviewer is available, report the review as pending.
7. **Report.** State what shipped, the checks and outcomes, the review result or why it was skipped, and any remaining uncertainty that affects use. Apply a final ticket status only when the request or the project workflow authorizes it.

## Carry forward verified lessons

When a finding would help on another change, record the trigger, observed failure, and replay evidence. Prefer a regression test for behavior or update the closest existing project guidance for a verified convention or procedure. Review that change with the rest of the patch. If it falls outside the ticket's scope, record the proposed change in the handoff. Keep these project lessons in the repository that owns them.

## Existing plans

For an explicit pipeline resume, use the [archived workflow](../legacy/README.md) with its saved pipeline state. For task-plan execution, use the steps below.

When the user asks to execute or resume an existing plan, read the selected plan, its linked contracts, and the current code and status evidence. Existing plans may use `tasks.md`, `prep/tasks.md`, or `part-<number>/tasks.md`.

- `--prep` selects the preservation work under `prep/`. Verify the behavior before and after the change.
- `--part <number>` selects that part. `--task <id>` narrows the selected plan to one task. `--all` covers the named plan's applicable parts in order.
- `--continue` resumes the first unfinished item backed by the current diff and verification. Use an existing tracker to record verified progress when the plan calls for it.
- Ask for a plan or part selection only if the requested scope still cannot be resolved.
