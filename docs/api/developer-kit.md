# Keyvora developer kit

[API index](README.md) · Stellar testnet · Published SDK 0.1.0

Choose the SDK to embed a check, the command-line monitor for a batch, or MCP for interactive investigation. These three clients read Stellar RPC directly. The [HTTP API](08-data.md) also provides indexed history. Only a participating vault can authorize payment.

## Install from npm

Use Node 24.19.0 and npm 11.17.0. Contributors can run `npm ci`, `npm run pack:sdk` and `npm run test:integration` from the repository root. The current workspace produces the local candidate `.keyvora/keyvora-sdk-0.1.1.tgz`.

In a new directory outside Keyvora, initialize an npm project and install the published package. The current Stellar SDK pins Axios 1.20.0. Use the tested consumer override because npm only applies overrides from the root project.

```sh
npm init -y
npm pkg set overrides.axios=1.23.0
npm install --ignore-scripts @keyvora/sdk@0.1.0
npm audit --omit=dev
```

Create `check.mjs` with the following contents and run `node check.mjs`.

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

## Inspect a recovery vault

The [standalone vault review app](../../examples/vault-review/README.md) installs the packed SDK in its own project. Pass the original owner's public address and a single-deposit contract. The SDK checks both Wasm hashes, the native asset, operator and deposit before reporting payment status.

```js
import { inspectRecoveryVault } from "@keyvora/sdk/vault";
const result = await inspectRecoveryVault(
  "GB32T66PMLNQJOLQMSXRC2OKC3ESH4IY5S6SZY2IEIRW73HANMVEI6JO",
  "CBXSZWFRXJSGSW5OCVWU6ABHZGZTDOROKDRAUJHLIYG2VBBGK4TOMFZO",
);
console.log(result.state, result.amountStroops, result.paidTo);
```

The [testnet payment](https://stellar.expert/explorer/testnet/tx/92d35497e6db61973dcfcbba468755ecd4e4122e56001c40a1bee0f3edb9edf6) settled 1 test XLM. The SDK reports the original deposit in stroops, including after payment. Use the vault state to distinguish paid and unpaid deposits. A failed read leaves the state unknown.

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

All three tools take `account`. Use `compare_seal` with an integer `cutoff` and `inspect_vault` with a `contract` address. Errors must stop an automated decision. No write, signing, arbitrary URL or credential parameter is exposed. Public addresses will reach the selected AI client and Stellar RPC. Avoid private customer lists.

## Future npm releases

1. Sign into npm and verify ownership of the Keyvora user or organization scope. Package availability alone does not grant scope access. If using another scope, update package exports, imports, consumers and docs together and repeat the independent install.
2. Enable account 2FA. Use `npm.cmd login --auth-type=web` in PowerShell, complete browser authentication and check `npm.cmd whoami`. An interactive release can use browser login without a manually created token.
3. If you need a token, open npm → profile picture → Access Tokens → Generate New Token → Granular Access Token. Set a short expiry. Under Packages and scopes choose Read and write (publish and stage) only for the controlled scope or existing package. Keep organization administration disabled and Bypass 2FA unchecked. Store the token only in a secret manager. Never put it in Keyvora dotenv files, source, command arguments or chat.
4. Run `npm run pack:sdk` and inspect the new version with `npm publish .keyvora/keyvora-sdk-0.1.1.tgz --access public --dry-run`. Review LICENSE, NOTICE and the packed files. For an approved release, dispatch the npm workflow on main with the exact approved version.
5. Compare the new version's registry integrity with the packed integrity. Install that exact version in an empty directory and repeat the example. Document the result and tag the tested revision. Never reuse a published version.

See [npm login](https://docs.npmjs.com/cli/v11/commands/npm-login/), [granular tokens](https://docs.npmjs.com/creating-and-viewing-access-tokens/) and [scoped public packages](https://docs.npmjs.com/creating-and-publishing-scoped-public-packages/).
