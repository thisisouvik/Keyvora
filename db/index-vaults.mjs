import { registry } from "@keyvora/sdk/registry";
import { scan, candidate, settlement } from "./discovery.ts";

export function scanWindow(previous, oldest, head) {
  if (
    !Number.isSafeInteger(oldest) ||
    !Number.isSafeInteger(head) ||
    oldest > head ||
    head < registry.deploymentLedger ||
    previous > head
  )
    throw Error("Invalid ledger interval");
  const from = Math.max(
    previous === null ? head - 4999 : previous + 1,
    oldest,
    registry.deploymentLedger,
  );
  return { from, gap: previous !== null && from > previous + 1 };
}

// One bounded page per tick. SQL locks the checkpoint before inserting any events.
export async function collect(db, client) {
  await client.checkDeployment();
  const [saved] = await db.query("SELECT * FROM keyvora.vault_scan");
  const health = await client.server.getHealth();
  const head = health.latestLedger;
  if (
    health.status !== "healthy" ||
    head < registry.deploymentLedger ||
    head < saved.head
  )
    throw Error("Testnet reset or unhealthy");
  const previous = saved.through_ledger;
  if (previous === head) return null;
  const { from, gap } = scanWindow(previous, health.oldestLedger, head);
  let end = Math.min(head, from + 4999);
  for (;;) {
    const page = await scan(client, from, end);
    const contracts = [...new Set(page.events.map((e) => e.contract))];
    const known = contracts.length
      ? await db.query(
          "SELECT contract,owner FROM keyvora.vault_activity WHERE kind='deposited' AND contract=ANY($1::text[])",
          [contracts],
        )
      : [];
    const owners = new Map(known.map((r) => [r.contract, r.owner]));
    const candidates = page.events.filter(
      (e) => e.kind === "deposited" && !owners.has(e.contract),
    );
    // Bound expensive reads, including paid transaction lookups.
    if (
      candidates.length > 2 ||
      page.events.filter(
        (e) =>
          e.kind === "paid" &&
          (owners.has(e.contract) ||
            candidates.some((d) => d.contract === e.contract)),
      ).length > 4
    ) {
      if (page.to === from) throw Error("Vault discovery budget exceeded");
      end = from + Math.floor((page.to - from) / 2);
      continue;
    }
    const rows = [];
    for (const event of page.events) {
      if (event.kind === "deposited" && !owners.has(event.contract)) {
        const vault = await candidate(client, event.account, event.contract);
        if (vault) owners.set(event.contract, event.account);
      }
      const owner = owners.get(event.contract);
      if (!owner || (event.kind === "deposited" && event.account !== owner))
        continue;
      const kind =
        event.kind === "paid" ? await settlement(client, event) : event.kind;
      rows.push({ ...event, owner, kind });
    }
    return {
      rows,
      from,
      through: page.to,
      head,
      previous,
      gap,
    };
  }
}

export function vaultStatements(p) {
  return [
    ["SELECT singleton FROM keyvora.vault_scan FOR UPDATE", []],
    [
      `INSERT INTO keyvora.vault_activity(contract,id,ledger,tx,kind,owner)
 SELECT r.* FROM jsonb_to_recordset($1::jsonb) r(contract text,id text,ledger integer,tx text,kind text,owner text)
 WHERE EXISTS(SELECT 1 FROM keyvora.vault_scan WHERE through_ledger IS NOT DISTINCT FROM $2::integer)
 ON CONFLICT DO NOTHING`,
      [JSON.stringify(p.rows), p.previous],
    ],
    [
      `UPDATE keyvora.vault_scan SET through_ledger=$1,head=$2,gap=gap OR $3,first_ledger=coalesce(first_ledger,$4),imported_at=now()
 WHERE through_ledger IS NOT DISTINCT FROM $5::integer RETURNING through_ledger`,
      [p.through, p.head, p.gap, p.from, p.previous],
    ],
  ];
}

export async function importVaults(db, client) {
  const page = await collect(db, client);
  if (!page) return;
  await db.transaction(
    vaultStatements(page).map(([sql, args]) => db.query(sql, args)),
  );
}
