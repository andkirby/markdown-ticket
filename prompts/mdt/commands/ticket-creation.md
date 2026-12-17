---
description: Create a Markdown Ticket from a problem, outcome, and acceptance examples.
---

# Create a ticket

```text
$ARGUMENTS
```

1. Resolve the project from the request or current checkout. Read its ticket conventions. Ask only if the destination or another consequential decision remains ambiguous.
2. Write a concise title and describe the problem, intended behavior, and observable acceptance examples. Include known constraints and questions that matter to implementation. Select the ticket type and priority from the request or project defaults.
3. If the user requests a structured template, use [requirements](../references/ticket-templates/requirements.md), [full specification](../references/ticket-templates/full-spec.md), or [research](../references/ticket-templates/research.md) as appropriate. Reuse decisions already supplied by the user.
4. Create the ticket with the available MDT ticket tool or use `mdt-cli ticket create --stdin` with the type and title and the Markdown body on stdin. Use `project` on the tool or `--project <code>` on the CLI when the resolved destination differs from the checkout or checkout resolution is unavailable. Let MDT assign the key. Check that the returned key and available project or path name the selected destination. Report any mismatch before trying another write. Return the key, title, and file path when available.

```sh
mdt-cli ticket create --project APP --stdin Feature/high "Keep search when clearing filters" < body.md
```
