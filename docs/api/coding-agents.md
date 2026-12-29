# Connect a coding agent to Keyvora

[API index](README.md) · [SDK and MCP reference](developer-kit.md)

For a script that reads a vault directly, use the [published SDK example](../../examples/vault-review/README.md). The MCP server below runs from the repository checkout.

Use the website guide at `/developers/agents` for copyable setup commands for Codex, Claude Code and Cursor. You need access to the Keyvora checkout and Node 24.19.x. Run `npm ci` in the checkout, then use the absolute path to [the stdio server](../../apps/mcp/server.mjs).

| Client | Setup |
|---|---|
| Codex | Run `codex mcp add keyvora -- node "/path/to/Keyvora/apps/mcp/server.mjs"`. Confirm Keyvora in `codex mcp list`. [Codex MCP documentation](https://developers.openai.com/codex/mcp) |
| Claude Code | Run `claude mcp add --transport stdio keyvora -- node "/path/to/Keyvora/apps/mcp/server.mjs"`. Confirm Keyvora in `claude mcp list`. [Claude Code MCP documentation](https://code.claude.com/docs/en/mcp) |
| Cursor | In project settings, add a stdio server named `keyvora` with `node` as the command and the absolute script path as its single argument in `.cursor/mcp.json`. [Cursor MCP documentation](https://cursor.com/docs/context/mcp) |

Ask the agent to run `inspect_account` with the [early account](quickstart.md), then run `compare_seal` with cutoff 6417679. The seal should predate the cutoff while the deployment is available on testnet. Treat failures as unknown. Give the agent public Stellar testnet addresses only.

Ask the agent to call `inspect_vault` with the original owner and contract from the [vault example](developer-kit.md#inspect-a-recovery-vault). Check the payment state and recipient against the transaction. The tools accept public identifiers only.

## Product marks

The locally served product icons identify the supported MCP clients. Their respective owners retain rights to their marks.

- [Codex app icon from the OpenAI release, with source attribution](https://github.com/errhythm/ccswap/blob/main/docs/provider-logos.md)
- [Claude icon from Anthropic](https://claude.ai/favicon.svg)
- [Cursor icon from Cursor](https://cursor.com/marketing-static/favicon-light.svg)
