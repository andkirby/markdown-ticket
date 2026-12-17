# Markdown Ticket skill and plugin

[SKILL.md](SKILL.md) routes requests. [Implement](commands/implement.md) is the default for a ticket delivery request. Choose an entry under [commands/](commands/) for a specific planning, ticket, or review task.

Claude Code runs the prompts as `/mdt:<command>`. Assistants that load the skill can use plain requests such as **implement MDT-123**. Ticket access uses tools available to the assistant or `mdt-cli`.
