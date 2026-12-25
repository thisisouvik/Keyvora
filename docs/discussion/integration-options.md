# Integration options for Keyvora

**Open proposal** · The available surfaces are the testnet contracts, local CLI, private TypeScript workspace SDK and read API. No public package, MCP server, wallet plugin or extension has been released.

| Priority | Surface | First user and task | Gate |
|---|---|---|---|
| 1 | HTTP API and TypeScript SDK | A vault engineer checks a record inside an existing application | Prove an external integration. Before package publication add a license decision, release build, type declarations, version policy and clean consumer test |
| 2 | Wallet plugin or embedded component | A partner wallet displays enrollment state and a receipt in its own account screen | Obtain one partner's integration requirements. Signing and backup remain separate Phase 7 work |
| 3 | Read-only MCP server | A developer asks an assistant to explain a failed rehearsal with public references | Confirm that teams already use MCP for this workflow. Test with two clients before listing |
| 4 | Browser extension | A support engineer checks public addresses across multiple sites | Validate repeated cross-site work and minimal permissions before maintaining another client |

## Smallest useful MCP proposal

[Stellar Raven](https://raven.stellar.org/) already gives assistants ecosystem context. Keyvora could specialize in a single team's rehearsal evidence. Follow the [MCP server model](https://modelcontextprotocol.io/docs/learn/server-concepts).

| Proposed tool | Existing source | Result |
|---|---|---|
| `get_key_status` | Account live endpoint | Pinned network, registry, address, observation ledger and seal state |
| `list_key_events` | Account events endpoint | Ordered events, transaction references, cursor and coverage warning |
| `explain_drill` | Verified rehearsal artifact | Recorded cutoff, seal ledger, timing comparison and confirmed or simulated outcome |

Return structured results and provenance. Reject secret input, arbitrary URLs and mismatched networks. Never expose sign, claim, transfer or policy override actions. An assistant can explain timing. It cannot grant eligibility or custody. Review disclosure of linkable public addresses to third-party assistants before enabling remote use.

Distribution experiment: publish a short developer walkthrough after approval, measure successful integrations and ask qualified teams about the [pilot](../product/business-model.md). Treat installs and stars as attention metrics. Track repeat use and paid commitments separately.
