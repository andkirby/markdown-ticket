# Archived MDT workflows

Use this package for an explicit legacy pipeline request or to resume a recorded pipeline. For ordinary work, use the [implement](../commands/implement.md) and [review](../commands/review.md) prompts. A request to continue a task list without pipeline state uses the existing plan support in the implementation prompt.

## Prepare a release

From the target repository, pass the saved state file to the resolver. Choose a new extraction directory outside the project with an existing parent.

```sh
python3 /path/to/installed/mdt/legacy/prepare.py \
  --state /path/to/.pipeline-state.json \
  --output /path/to/new-extraction-directory
```

Use `--release` when the request or saved provenance identifies the original version. The resolver selects `0.11.1-beta` for repository pipeline state at version 4. Both `0.13` snapshots used schema version 1. When provenance is missing, use the resolver's `0.13.0-alpha.1` default to inspect the state. Before continuing an ambiguous run that would write to the project, ask which compatible release to use and record the choice in the handoff so it can be reused. For an explicit legacy run without state, select the release directly.

## Resume from the prepared package

1. Read the returned `pipeline` file and keep its entry point and every stage in the same archive. For `0.11.1-beta`, read the named files under the returned `package/commands/` directory. For `0.13`, read the named `package/skills/<stage>/SKILL.md` and agents under `package/agents/`. Use the returned `package` as `CLAUDE_PLUGIN_ROOT` when running archived helpers.
2. Keep the target repository as the working directory. Follow the archived Resume instructions against the actual state, artifact paths, and repository revision. When the resolver returns a `validator`, run it with the original state path and `--repo-root` for that repository. For trace work, prepend the returned `trace_bin` to `PATH` for archived commands. The pinned Spec Trace wrapper uses Bun.
3. Resume from the validated milestone and keep the original flags and recorded approvals. If validation finds stale evidence, return to its owning milestone using the archived instructions. Keep existing task trackers and trace stores in the target project.

The [release manifest](releases.json) records the source snapshot and archive digest for each package. Each archive contains the old stage prompts, agents, scripts, and hooks. Extracting a package makes its files available for explicit use. The normal MDT install exposes the lean router and commands.
