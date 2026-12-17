# Markdown Ticket prompts

This directory contains the Markdown Ticket skill, Claude Code commands, and installers.

- [mdt/SKILL.md](mdt/SKILL.md) routes requests. [mdt/commands/implement.md](mdt/commands/implement.md) owns the ordinary implementation flow.
- Keep dedicated command prompts available for explicit requests. Put project-specific rules in the project's owner documents.
- Validate a prompt change through its normal entry point. Check command registration and links, then exercise the changed route on a disposable ticket. Test installer changes with an isolated target.
