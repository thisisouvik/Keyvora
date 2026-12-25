# Check a Stellar account from PowerShell

Use Node 24.19.x and npm from the repository root. Run `npm ci` and `npm run dev`. In another PowerShell window, use the origin shown by Next.js. The direct read requires testnet RPC access. No wallet, database or signing secret is needed.

```powershell
$origin = 'http://localhost:3000'
$account = 'GAMZGOW7IHNFFJQHNWVRCP6LIUAR2IRVX6S3BEGQSFH322MCIP2WDIXO'
$path = "$origin/api/v1/accounts/$account"
$result = Invoke-RestMethod "$path/live"
$result | ConvertTo-Json -Depth 8
```

Check the returned network, address and [deployment](../../evidence/phase3/deployment.json). The [recorded account](../../evidence/phase4/README.md) sealed at ledger 6,417,675. Live state can change after a testnet reset.

| Response | Meaning |
|---|---|
| Successful live read with null record | No enrollment at the observed ledger |
| Record with null `details.sealed` | Pending proof |
| Seal with ledger and time | Observed proof of key possession. Compare its ledger with the consumer's cutoff separately |
| 400, 429 or 503 | Check input, slow down or retry the dependency. Preserve unknown status on failure |

## Optional indexed events

Configure the [Neon reader](08-data.md#reproduce-phase-5) first.

```powershell
$page = Invoke-RestMethod "$path/events?limit=1"
$page.events
if ($page.nextCursor) {
    $cursor = [uri]::EscapeDataString($page.nextCursor)
    Invoke-RestMethod "$path/events?limit=1&cursor=$cursor"
}
```

Keep the cursor tied to the same account. Show `indexedThrough`, `lastImport` and `gap`. An empty index cannot establish absence. Keep revisions and timestamps supplied as decimal strings intact. The [SDK](../../packages/sdk/package.json) is a private workspace package. External pilots can use HTTP today against their own running instance.
