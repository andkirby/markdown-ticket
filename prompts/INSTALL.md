# Install Markdown Ticket prompts

Choose the installer in this Markdown Ticket checkout.

## Codex and other assistants that use `.agents/skills/`

From the Markdown Ticket checkout, install the skill for all projects of the current user.

```bash
./prompts/install-agents-skill.sh
```

The installer links `~/.agents/skills/mdt` to this checkout's `prompts/mdt`. It can replace an older installation after confirmation. Use `--copy` for a standalone copy and rerun the installer when updating that copy.

To install for a single project, run this from the target project's root.

```bash
bash /path/to/markdown-ticket/prompts/install-agents-skill.sh --scope local
```

Reload the assistant's skill catalog and ask it to implement a ticket. It can use the configured native MDT tools or run `mdt-cli` from the target project.

## Claude Code

From the Markdown Ticket checkout, build the local MCP server using the [development guide](../docs/DEVELOPMENT_GUIDE.md), then install the bundled plugin.

```bash
./prompts/install-plugin.sh --local
```

Use `--docker` for the HTTP MCP server. Use `--update -y` to update an installed plugin while retaining its transport and scope. The installer uses the marketplace in this checkout's `prompts/`. Verify the installed plugin and marketplace with `claude plugin list` and `claude plugin marketplace list`.

## Optional MCP setup

For assistants using the standard MCP server, configure the built server from this checkout. For example, in Codex:

```bash
codex mcp add mdt-all node /path/to/markdown-ticket/mcp-server/dist/index.js
```

For clients that accept MCP JSON, use this configuration.

```json
{
  "mcpServers": {
    "mdt-all": {
      "command": "node",
      "args": ["/path/to/markdown-ticket/mcp-server/dist/index.js"]
    }
  }
}
```

The [MCP guide](../docs/MCP_SERVER_GUIDE.md) documents the server and transports.
