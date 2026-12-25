---
code: MDT-292
creationId: c59ad4d3-e399-4e79-9462-ca0873c7d49e
status: Implemented
dateCreated: 2026-11-22T09:40:39.002Z
type: Bug Fix
priority: Medium
implementationDate: 2026-11-22
---

# Handle inherited ticket copies across Git worktrees

## 1. Problem

- The canonical backend rejects a legacy ticket when a linked Git worktree inherits it. Adding a pristine detached worktree to an isolated repo reproduced the `409`; removing the worktree restored the read. No preview server was needed. MDT-248 and MDT-213 showed the same symptoms in the original checkout.
- The separate, strict cloud creation inventory also rejects the unresolved copy. Local numbering does not use that inventory.
- A rejected board move replaces the board with a load error, and a rejected full-ticket read leaves a header with a blank body.

## 2. Proposed resolution

- For the web detail read and status-only updates, accept exactly two valid legacy files: one in the canonical checkout and one in a linked worktree. Use the existing routing to select the target. Require the same tracked path with no committed path changes since one common Git base, no staged path changes, and a non-target copy that still matches the base bytes. The target may have unstaged edits, including a previous status update.
- Keep `409 ticket_key_ambiguous` if that proof is unavailable or the copies are genuinely ambiguous. No change to cloud identity, allocation, or other mutation rules. No general history reconciliation, renames, or repair UI.
- Keep the board and reader header visible. Restore the rejected card, and explain the conflict on the move or in the failed reader body. Include available authorized relative paths directly.

## 3. Acceptance criteria

- [x] A clean inherited copy does not block the web detail read, a status PATCH, or another read/move after the target changes. Test both canonical and ticket-specific routing with real Git worktrees. Only the routed file changes.
- [x] Same-checkout duplicates, a changed non-target copy, an unavailable worktree, and a committed delete/reintroduction with identical bytes still yield a typed conflict without a write. Strict allocation still rejects the legacy pair.
- [x] A rejected move leaves the board and other cards visible, restores the affected card, and reports its key, reason, and available relative paths.
- [x] A rejected detail read keeps the ticket header and renders the conflict with available relative paths in place of the body.

## 4. Related work

- MDT-095 owns the worktree routing behavior. MDT-200 introduced the ticket identity guard. MDT-248 was the instance used to reproduce the issue. MDT-273 records the same allocation blocker on MDT-213.

## 5. Verification and review

- Both real-Git HTTP cases returned `409` on their initial read before the fix. Afterward, both accepted two consecutive status changes and never wrote the inherited file. The negative cases retain `409`; strict inventory, delete, and non-status updates still reject the pair.
- The frontend suite passed 1,617 tests. The 8 focused Chromium checks include the failed move on a live board and the conflict in the reader body. The scoped server, shared identity and MCP suites passed 73 tests.
- Full build, changed-file TypeScript, scoped ESLint, and frontend dependency boundaries passed.
- Review tightened the exception to reject incomplete inventories, and removed the move toast's claim about the prior status, which could come from an earlier optimistic move. The new regression case covers an unavailable third worktree. The exception is intentionally conservative: committed or staged ticket changes may still require resolving the copies before editing.

## 6. Update, 2026-12-25: allocation accepts inherited copies

"Strict allocation still rejects the legacy pair" (section 3) no longer applies. It stopped cloud-connected projects from creating any ticket while a linked worktree existed.

- Creating a ticket now accepts a legacy key present in several checkouts when each checkout has exactly one valid copy, no copy has a creation identity, all copies have the same path, that path exists in the newest commit all those checkouts share, and no checkout has deleted it in a commit since. Edited copies are accepted, because an edit does not change which ticket it is.
- Still rejected: renamed copies, copies where only some have a creation identity, files created separately (including by cherry-pick), files deleted and created again in commits, incomplete inventories, and histories Git cannot compare.
- Limits: a file replaced without a separate commit that deletes it looks like an edit and is accepted. So are two files created separately at the same path on two branches that then merged each other, each keeping its own version.
- Git variables set by hooks no longer affect the scan. Before, creating a ticket from a hook in a linked worktree could scan the wrong folder and miss used numbers.
- The new number is still above every number found in any checkout. Read, write and delete rules are unchanged.
