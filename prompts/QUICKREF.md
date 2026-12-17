# Markdown Ticket quick reference

| What you want | Example |
| --- | --- |
| Open the MDT router | `/mdt` as an installed skill or `/mdt:mdt` in the Claude Code plugin |
| Inspect a ticket | `/mdt MDT-123` to read the ticket and choose an action |
| Deliver a ticket | `Implement MDT-123` or `/mdt:implement MDT-123` |
| Review a ticket change | `Review the diff for MDT-123` or `/mdt:review MDT-123` |
| Create a ticket | `/mdt:ticket-creation Keep search when clearing board filters` |
| Check the next useful step | `/mdt:suggest MDT-123` |
| Explore a high-impact design decision | `/mdt:architecture MDT-123` |
| Resume an existing task plan | `/mdt:implement MDT-123 --continue` |
| Implement one planned part | `/mdt:implement MDT-123 --part 2.1` |

Claude Code exposes the slash commands through the bundled plugin. In other assistants, use the same request in plain language or invoke the `mdt` skill and name the command.

See the [developer walkthrough](GUIDE.md), [all commands](COMMANDS.md), and [when to use them](WORKFLOWS.md).
