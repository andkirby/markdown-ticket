---
code: MDT-300
creationId: 619d4a58-1067-46be-b0d0-451ca3265a57
status: Implemented
dateCreated: 2026-12-23T08:32:25.280Z
type: Bug Fix
priority: High
relatedTickets: MDT-298,MDT-299,MDT-290
component: shared,cli,server,mcp-server,plugins
implementationDate: 2026-12-24
---

# Fix ticket file safety, create marker parsing, and test health

## 1. Description

### Problem
The review after MDT-298 found defects that can lose or hide ticket data, ignore user input, or make test results unreliable. MDT-299 holds the evidence for each finding ID; this ticket owns the behavior-changing fixes.

- **File safety (F-W1 to F-W5):** a crash during rename can leave two files with one key; create, section edits and `writeMarkdownFile` write the target directly; concurrent writers silently lose changes; frontmatter warnings cover every ticket instead of the requested one; files without frontmatter vanish from lists without an error.
- **Create marker (F-C1):** `Technical Debt/medium` is silently ignored and creates a Feature Enhancement.
- **Test health (F-T1 to F-T3):** Jest collects `bun:test` suites, 4 server tests fail, and the boundary check reports 32 findings.
- **Registry isolation (F-R1):** the real global registry contains entries left by tests.

### Scope
- **Changes**: fixes for the findings above, plus the defects found while fixing them (AC-11 to AC-18).
- **Unchanged**: valid ticket file format, legacy read fallback from MDT-298, MDT-147 auto-registration of real projects.
- **Out of scope**: a frontmatter repair command, and deleting entries from a user's real registry.

## 2. Decision

Fix each defect at its shared owner. CLI, server and MCP must get the same write behavior from `shared/`; adapters only render results.

## 3. Acceptance Criteria

### File safety
- [x] AC-1: Every ticket content write (create, attributes, section edits, `writeMarkdownFile`) replaces the file atomically; a failed write leaves the previous file intact and no temp file behind
- [x] AC-2: An interrupted rename never loses ticket content, and its leftover state is recoverable or reported with both paths
- [x] AC-3: When the file changed after it was read, a mutation either applies to the latest content or fails with a conflict error; it never silently drops the other change
- [x] AC-4: A command for one ticket prints warnings for that ticket only; list output summarizes affected tickets
- [x] AC-5: A ticket-named file without frontmatter is reported rather than silently skipped

### Create marker
- [x] AC-6: `Technical Debt/medium` creates a Technical Debt ticket with Medium priority; an unknown explicit marker is rejected; ordinary titles containing `/` still work

### Test health
- [x] AC-7: Jest does not collect `bun:test` suites, and those suites still run through a project script
- [x] AC-8: The 4 server failures are attributed and fixed at their cause, without weakening assertions
- [x] AC-9: The boundary check findings are fixed or recorded with a reason
- [x] AC-10: Test runs leave the user's global registry unchanged

### Registry safety
- [x] AC-11: No command run from a linked worktree writes that worktree's path to the global registry
- [x] AC-12: Concurrent processes sharing a writable `CONFIG_DIR` all use it
- [x] AC-13: `discovery.maxDepth` and the documented scan depth match the scanner's behavior

### Follow-ups
- [x] AC-14: The native create tool rejects any unknown value in its type field
- [x] AC-15: Known failing MCP E2E and Playwright tests are attributed and fixed at their cause, without weakening assertions
- [x] AC-16: `openapi:generate` reproduces the committed spec, and `openapi:validate` passes or its findings are recorded
- [x] AC-17: ESLint covers `cli/src/output` and its tests
- [x] AC-18: Leftover ticket `.tmp` and `.lock` files are ignored by the managed `.gitignore` block

## 4. Verification

- Each fixed defect has a test that fails before the change and passes after it
- Shared, CLI, server and MCP suites, plus `bun run validate:ts`
- Compare the global registry listing before and after the test runs
