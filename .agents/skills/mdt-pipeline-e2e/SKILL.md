---
name: mdt-pipeline-e2e
description: Resume a recorded legacy MDT pipeline or run the archived lifecycle on explicit request.
---

# Legacy MDT pipeline

Read [Archived MDT workflows](../../../prompts/mdt/legacy/README.md).
Use the saved state or known workflow release to prepare the archive.
Run the returned pipeline against the target repository and resolve every MDT
stage from the prepared package. Keep the requested flags and validate the
saved state before resuming.

Use the [bundled implementation prompt](../../../prompts/mdt/commands/implement.md)
for ordinary ticket requests.
