---
description: Review a ticket change through its real entry points and report actionable findings.
---

# Review a change

Use the ticket and change scope from the request.

```text
$ARGUMENTS
```

1. Establish the base and candidate from the requested diff, commit, or pull request. For local work, include staged, unstaged, and new files in scope. Read the ticket or supplied behavior contract and the applicable repository instructions. State which change you reviewed.
2. Keep the candidate and ticket read-only. Form your findings from the contract, code, and checks before reading the producer's verdict. For an independent review, use a reviewer outside the implementation session.
3. Trace the changed behavior through its callers. Run the relevant project checks when possible. Try a concrete case that could violate the contract or break existing behavior. For a repair, replay the original acceptance checks alongside the new reproduction on the reviewed patch. Use a disposable checkout for checks that write files.
4. Report findings in severity order with file and line, observable impact, and reproduction or supporting evidence. Mark blockers, name the checks you ran, and state what remains unverified. If a finding reveals a reusable lesson, point to the existing test or project guidance that should carry it forward.
