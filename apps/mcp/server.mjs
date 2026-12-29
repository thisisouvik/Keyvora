#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { inspectAccount } from "@keyvora/sdk/inspect";
import { inspectRecoveryVault } from "@keyvora/sdk/vault";

const server = new McpServer({ name: "keyvora", version: "0.1.0" });
const account = z.string().regex(/^G[A-Z2-7]{55}$/);
for (const timing of [false, true]) {
  server.registerTool(
    timing ? "compare_seal" : "inspect_account",
    {
      description: timing
        ? "Compare a live Stellar testnet seal with a historical ledger. Timing only, never approval."
        : "Check a public Stellar testnet account directly against the pinned Keyvora registry.",
      inputSchema: z.strictObject(
        timing
          ? { account, cutoff: z.number().int().positive().max(0xffffffff) }
          : { account },
      ),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        openWorldHint: true,
      },
    },
    async (input) => {
      try {
        const record = await inspectAccount(input.account, input.cutoff);
        return {
          content: [{ type: "text", text: JSON.stringify(record) }],
          structuredContent: record,
        };
      } catch {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: "Check failed. Verify account, cutoff and testnet availability. State unknown.",
            },
          ],
        };
      }
    },
  );
}
server.registerTool(
  "inspect_vault",
  {
    description:
      "Read a single-deposit Keyvora testnet vault for its original owner. Returns the seal, cutoff and payment state. Timing alone cannot authorize a claim.",
    inputSchema: z.strictObject({
      account,
      contract: z.string().regex(/^C[A-Z2-7]{55}$/),
    }),
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      openWorldHint: true,
    },
  },
  async ({ account, contract }) => {
    try {
      const record = await inspectRecoveryVault(account, contract);
      return {
        content: [{ type: "text", text: JSON.stringify(record) }],
        structuredContent: record,
      };
    } catch {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: "Vault state unknown. Check the owner, contract and Stellar testnet availability.",
          },
        ],
      };
    }
  },
);
await server.connect(new StdioServerTransport());
