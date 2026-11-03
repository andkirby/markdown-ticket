# Build identity requirements notes

- Source: MDT-270 AC-1–AC-7; architecture reviewed before implementation. Canonical requirements and links live in the trace projection.
- A release is a clean exact stable version tag, not a signature/trust assertion. Dirty/ahead/ambiguous/prerelease-tagged source is development; unavailable provenance is unknown.
- Identity belongs to an artifact, not cwd or the latest checkout. Each build receives its own build ID; consumers sharing a commit do not necessarily share build IDs.
- Native local scope only. No publication, Docker, network checks, update execution or reload behavior.
- All requirements are for this ticket. Source-mode launchers may honestly report unknown; compiled native artifacts must retain embedded provenance without Git at runtime.
