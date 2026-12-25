# Deliver a change with Markdown Ticket

Start with a ticket, implement it with the project's checks, then review the change when a regression would be costly or the team asks for review. The handoff tells the developer what changed, how it was verified, and what decision or action is still needed.

## Set up the project

Open the target checkout in your assistant and install the MDT skill or Claude Code plugin from this repository. Open a new assistant session after installing it. MDT uses the project's configured ticket source, status rules, and verification commands. The assistant can use native MDT tools or `mdt-cli` for ticket operations. [Installation](INSTALL.md)

If the checkout is new to MDT, initialize its ticket project once, choosing its project code and ticket directory. [Project setup](../cli/mdt-cli/SKILL.md#choose-the-command)

Use plain language in any assistant with the skill installed. With the Claude Code plugin, use the named commands below or open the router with `/mdt:mdt`. With an installed `/mdt` skill, `/mdt` offers actions and `/mdt APP-104` shows the ticket so you can choose an action. [Quick reference](QUICKREF.md)

## 1. Create or pick a ticket

If work already has a ticket, start with its key. To create one, give the assistant the problem, desired behavior, and at least one observable acceptance example.

```text
/mdt:ticket-creation In APP, create a bug for Clear filters erasing the board query.
With query "hello" and an active label filter, Clear filters should remove the
label, keep "hello", and refresh the results for that query.
```

MDT writes the ticket in the selected project, assigns a key, and returns the key, title, and file path when available. Suppose it returns `APP-104`. If the team has to make a product or compatibility decision, record the answer in the ticket before the affected code is written. [Ticket creation](mdt/commands/ticket-creation.md)

## 2. Implement and verify

```text
/mdt:implement APP-104
```

The assistant reads the ticket, repository guidance, affected code, and existing tests. It checks which callers need to change, makes the patch, removes duplication and unneeded complexity from its diff, and runs the project's relevant checks through the real entry points. For this example, the check should exercise the board action and confirm that results are refreshed with the saved query and without the label filter.

For routine work, proceed to handoff after verification. [Implementation](mdt/commands/implement.md)

## 3. Review when the change warrants it

`/mdt:implement` gets an independent review when you ask for one or when the change affects a shared contract, stored data, access control, or more than one package. The [implementation prompt](mdt/commands/implement.md) lists the triggers. To review a change separately, use a fresh session or human reviewer. Supply the ticket, patch or PR revision, base, and how to run the relevant checks.

```text
/mdt:review APP-104 against the current worktree diff from HEAD
```

The reviewer checks the patch read-only, tries a concrete counterexample, and reports blockers with evidence and any unverified behavior. If review finds that clearing filters also breaks a saved-search shortcut, repair it and rerun the original acceptance checks alongside the new reproduction. Ask the reviewer to verify blocker closure on the repaired patch. [Review](mdt/commands/review.md)

## 4. Hand off and finish

Use the handoff to check what changed against the ticket and see which commands passed, what the review found, and what remains unverified. Take the change through the project's normal PR, CI, status updates, and closure rules.

Carry a reusable finding forward as a regression test or a small update to the repo's existing guidance, reviewed with the change. For `APP-104`, keep the check that clearing the label also preserves the query in the refresh request.

## When the work needs another route

| Situation | What to use |
| --- | --- |
| A consequential product decision is open | Resolve it in the ticket or use [Clarification](mdt/commands/clarification.md). |
| Ownership, a migration, or a test assumption needs work | Choose the focused [workflow step](WORKFLOWS.md) that answers the question. |
| A task plan already exists | Use `/mdt:implement APP-104 --continue`, or select the planned part with `--part 2.1`. |
| The ticket has saved legacy pipeline state | Request an explicit legacy resume and use the [archived workflow](mdt/legacy/README.md). |
