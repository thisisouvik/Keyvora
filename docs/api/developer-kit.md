# Keyvora developer kit

[API index](README.md) · Stellar testnet · SDK 0.1.0 release candidate

Choose the SDK to embed a check, the command-line monitor for a batch, or MCP for interactive investigation. These three clients read Stellar RPC directly. The [HTTP API](08-data.md) also provides indexed history. Only a participating vault can authorize payment.

## Install without a registry account

Use Node 24.19.0 and npm 11.17.0. From the root run `npm ci`, `npm run pack:sdk` and `npm run test:integration`. The packager compiles ESM and type declarations and writes `.keyvora/keyvora-sdk-0.1.0.tgz`. The private workspace package stays private. The tarball is local and ignored by Git.

In a new directory outside Keyvora install the tarball with `npm install /absolute/path/to/keyvora-sdk-0.1.0.tgz`. Create `check.mjs` with the following contents and run `node check.mjs`.

```js
import { inspectAccount } from "@keyvora/sdk/inspect";
const account = "GAMZGOW7IHNFFJQHNWVRCP6LIUAR2IRVX6S3BEGQSFH322MCIP2WDIXO";
try {
  const result = await inspectAccount(account, 6417679);
  console.log(result.state, result.sealLedger, result.timing);
} catch {
  console.error("Unable to verify. Hold for review.");
  process.exitCode = 2;
}
```

Expect sealed, 6417675 and before while the deployment remains live. A cutoff equal to the seal yields `at-or-after`. Missing and pending yield `no-seal`. Omitting the cutoff yields `unchecked`. Reject future ledgers, invalid account checksums and mismatched contract code. An error means unknown. Never infer eligibility from timestamps alone.

## Run the separate monitor

The [monitor](../../apps/monitor/check.mjs) also works when copied into the external consumer directory. It accepts one ledger and up to 20 public classic accounts. From the repo root run the following.

```sh
npm run monitor -- 6417679 GAMZGOW7IHNFFJQHNWVRCP6LIUAR2IRVX6S3BEGQSFH322MCIP2WDIXO GCTGGLAC3W45BFWHN73WUUSTTZ5LXO2GIHRCUYHCZRGNGJZPDBA6RYHG
```

It emits one JSON object per unique account. Exit 0 means all seals predate the cutoff. Exit 1 signals a policy exception, including the missing account above. Exit 2 flags a failed lookup. Run this manually before a migration. A scheduler and managed alerts are future pilot work.

## Connect an MCP client

The website includes a developer hub at `/developers` and an [agent setup guide](coding-agents.md) at `/developers/agents`.

After `npm ci`, add this entry to the client's stdio configuration. Replace the path with your checkout. Run Node directly so npm banners cannot corrupt protocol output.

```json
{
  "mcpServers": {
    "keyvora": {
      "command": "node",
      "args": ["D:/Coding Only/Projects/stellar-hacks/apps/mcp/server.mjs"]
    }
  }
}
```

For Codex the equivalent local registration command is `codex mcp add keyvora -- node "D:/Coding Only/Projects/stellar-hacks/apps/mcp/server.mjs"`. Restart your client. Inspect the [server](../../apps/mcp/server.mjs) before enabling it. It needs no wallet, database password or API key.

- Ask “Use inspect_account on GAMZGOW7IHNFFJQHNWVRCP6LIUAR2IRVX6S3BEGQSFH322MCIP2WDIXO and report the registry and seal ledger.”
- Ask “Use compare_seal on the same account for ledger 6417675, then 6417679. Explain why timing differs and why neither check authorizes a payout.”

Both tools take `account`. Only `compare_seal` accepts and requires an integer `cutoff`. Errors must stop an automated decision. No write, signing, arbitrary URL or credential parameter is exposed. Public addresses will reach the selected AI client and Stellar RPC. Avoid private customer lists.

## First npm release

1. Sign into npm and verify ownership of the Keyvora user or organization scope. Package availability alone does not grant scope access. If using another scope, update package exports, imports, consumers and docs together and repeat the independent install.
2. Enable account 2FA. Use `npm.cmd login --auth-type=web` in PowerShell, complete browser authentication and check `npm.cmd whoami`. An interactive release can use browser login without a manually created token.
3. If you need a token, open npm → profile picture → Access Tokens → Generate New Token → Granular Access Token. Set a short expiry. Under Packages and scopes choose Read and write (publish and stage) only for the controlled scope or existing package. Keep organization administration disabled and Bypass 2FA unchecked. Store the token only in a secret manager. Never put it in Keyvora dotenv files, source, command arguments or chat.
4. Run `npm run pack:sdk` and inspect `npm publish .keyvora/keyvora-sdk-0.1.0.tgz --access public --dry-run`. Review the packed files, including LICENSE and NOTICE, before publication. Run the same command without the dry-run flag only for the approved artifact and scope. Complete the npm challenge privately.
5. Check `npm view @keyvora/sdk@0.1.0 dist.integrity` against the packed integrity, then install that exact version in an empty directory and repeat the example. Document the result and tag the tested revision. Never reuse a published version.

See [npm login](https://docs.npmjs.com/cli/v11/commands/npm-login/), [granular tokens](https://docs.npmjs.com/creating-and-viewing-access-tokens/) and [scoped public packages](https://docs.npmjs.com/creating-and-publishing-scoped-public-packages/).
