# Workflow principles

## The ticket as an agreement

Keep the problem, scope, and acceptance examples in the ticket. Record decisions before implementation when a stakeholder needs to settle an ambiguity or approve a consequential change. Keep durable facts about the system with the repository owners who maintain them.

## Verification through the real entry point

Exercise the change where people or other code actually use it. If two entry points share a mutation path, a targeted regression at the changed boundary can protect both. Check adjacent callers when their contract could diverge. For a structural refactor, start with the behaviors that must survive and verify them before and after the change.

## Planning when it changes the work

A design note earns its place when it settles ownership, a migration, or a failure mode. A task plan helps when somebody will hand off or resume the work. For a change that can be delivered in one verified increment, use [ordinary ticket delivery](WORKFLOWS.md).
