---
description: Recommend the next useful action for a Markdown Ticket.
---

# Suggest the next action

```text
$ARGUMENTS
```

Read the ticket through the available MDT ticket tool or `mdt-cli ticket get <key>`. Check relevant existing work, decisions, and verification.

- If acceptance is clear and the work is ready, suggest implementing it.
- If a decision blocks work, name it and explain what evidence or answer would resolve it. Suggest a named planning command only if it helps resolve that decision.
- If a patch exists, identify the most useful verification or review at the changed boundary.

Give one recommended action with its reason. Suggest is a read-only command.
