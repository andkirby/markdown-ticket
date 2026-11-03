# BDD: MDT-114

## Overview

Four scenarios cover discovery/copy, nested mutations, refusal/recovery and
subsequent reads. Each journey has at most two scenarios. Canonical Given/When/Then
records are in bdd.trace.md; no browser work is intended.

## Acceptance Strategy

Framework: real MCP stdio JSON-RPC client + isolated server process, Jest E2E.
Directory: mcp-server/tests/e2e/tools. No executable acceptance waiver.
Command from repository root:
`bun run --cwd mcp-server jest --runInBand --config jest.e2e.config.mjs --runTestsByPath tests/e2e/tools/manage-cr-sections.spec.ts`

The existing executable file will be extended in the Tests milestone after the
span/index architecture is recorded. This scheduling avoids creating speculative
selectors before that contract is settled. It is a sequencing exception to BDD's
immediate test generation, not a waiver of executable acceptance or RED evidence.

## Test-Facing Contract Notes

List emits each canonical selector as a JSON string after `Selector: ` so slashes,
backslashes, newlines and Markdown/HTML punctuation can be copied losslessly.
Decode the JSON string value and pass it unchanged as `section`. Ambiguous full
paths are explicitly marked and must refuse. Error results use isError=true.

## Execution Notes

Full existing stdio baseline runs before extension. New scenarios require real
pre-change RED and post-change GREEN via mdt-verify, not parser mocks.


The discover_copy variation explicitly includes enabled output sanitization and
literal markup titles; the original default-mode matrix remains required.
