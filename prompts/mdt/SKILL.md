---
name: mdt
description: Deliver or review work from a Markdown Ticket, create a ticket, or run one explicitly named MDT command.
---

# Markdown Ticket

Read the target project's instructions first. Use the project's configured ticket source and verification commands.

Choose the action from the request and its conversation context.

| Request | Action |
| --- | --- |
| No task yet | Offer the available actions and wait for the user to choose one. |
| Only a ticket key | Read the ticket and summarize its status and outcome. Use an action already requested for that ticket or ask which action the user wants. |
| Implement, fix, or finish a ticket | Read [implement](commands/implement.md) and resolve the ticket. |
| Review a ticket change | Read [review](commands/review.md). Use the requested diff or revision. |
| Resume a recorded legacy pipeline or run one explicitly | Read [Archived MDT workflows](legacy/README.md). Select the archived release before loading stage instructions. |
| Create a ticket | Read [ticket-creation](commands/ticket-creation.md). |
| Update a ticket | Use the available MDT ticket tools or `mdt-cli` and follow project conventions. |
| Run a named MDT command | Read the matching file under [commands/](commands/). Complete that command and report its result. |

Prefer the runtime's native MDT ticket tools. Use `mdt-cli` when they are unavailable. For read-only context, a ticket file provided by the project or user also works. Resolve a short key in the current project. Use the fully qualified key and explicit project when multiple projects could match.
