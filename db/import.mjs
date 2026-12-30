import { hash, scValToNative, StrKey } from "@stellar/stellar-sdk";
import { RegistryClient, decode, hex } from "@keyvora/sdk/registry";
import { connection, deployments, main } from "./config.mjs";
import { importVaults } from "./index-vaults.mjs";

function requireValid(condition) {
  if (!condition) throw Error("Unverified event or deployment");
}
function parse(e, d, start, end) {
  requireValid(
    e.contractId?.toString() === d.contract &&
      e.ledger >= start &&
      e.ledger < end &&
      e.inSuccessfulContractCall !== false,
  );
  const [kind, key] = e.topic.map((t) => scValToNative(t));
  const data = scValToNative(e.value);
  const event = {
    id: e.id,
    kind,
    ledger: e.ledger,
    tx_hash: e.txHash,
    closed_at: e.ledgerClosedAt,
  };
  requireValid(e.topic.length === (kind === "frozen" ? 1 : 2));
  if (d.kind === "registry") {
    const r = decode(data.record);
    requireValid(
      StrKey.isValidEd25519PublicKey(key) &&
        kind === (r.sealed ? "sealed" : "bound") &&
        (r.sealed ?? r.bound).ledger === e.ledger,
    );
    const stamp = (s) => ({ ledger: s.ledger, time: String(s.time) });
    return {
      ...event,
      account: key,
      commitment: hex(r.commitment),
      revision: String(r.nonce),
      details: { bound: stamp(r.bound), sealed: r.sealed && stamp(r.sealed) },
    };
  }
  if (kind === "frozen") {
    requireValid(data.cutoff === e.ledger);
    return { ...event, details: { cutoff: data.cutoff } };
  }
  const account = kind === "paid" ? data.destination : data.owner;
  requireValid(
    ["paid", "deposited"].includes(kind) &&
      StrKey.isValidEd25519PublicKey(account) &&
      typeof key === "bigint" &&
      typeof data.amount === "bigint" &&
      data.amount > 0n,
  );
  return {
    ...event,
    account,
    details: { vault: String(key), amount: String(data.amount) },
  };
}

export function interval(previous, oldest, head) {
  requireValid(
    Number.isSafeInteger(head) &&
      Number.isSafeInteger(oldest) &&
      head >= previous &&
      head >= oldest,
  );
  const start = Math.max(previous + 1, oldest);
  return {
    start,
    end: Math.min(start + 5000, head + 1),
    gap: start > previous + 1,
  };
}

export async function readPage(db, client, d, replay = false) {
  const { server } = client;
  const [snapshot] = await db.query(
    "SELECT through_ledger,head FROM keyvora.checkpoints JOIN keyvora.deployments USING(contract) WHERE contract=$1 AND wasm_hash=$2 AND first_ledger=$3 AND kind=$4",
    [d.contract, d.digest, d.start, d.kind],
  );
  requireValid(snapshot);
  const health = await server.getHealth();
  const head = health.latestLedger;
  requireValid(health.status === "healthy" && head >= Number(snapshot.head));
  const previous = replay ? d.start - 1 : Number(snapshot.through_ledger);
  let { start, end, gap } = interval(previous, health.oldestLedger, head);
  if (replay) end = Math.min(end, Number(snapshot.through_ledger) + 1);
  requireValid(start <= end);
  if (start === end) return null;
  await db.query(
    "UPDATE keyvora.checkpoints SET attempted_at=now() WHERE contract=$1",
    [d.contract],
  );
  while (true) {
    const page = await server.getEvents({
      startLedger: start,
      endLedger: end,
      filters: [{ type: "contract", contractIds: [d.contract] }],
      limit: 1000,
    });
    requireValid(page.latestLedger >= end - 1);
    if (page.events.length < 1000)
      return {
        contract: d.contract,
        previous,
        head,
        through: end - 1,
        gap,
        rows: page.events.map((e) => parse(e, d, start, end)),
      };
    requireValid(end - start > 1);
    end = start + Math.floor((end - start) / 2);
  }
}

export function statements(db, p) {
  return [
    db.query(
      "SELECT through_ledger FROM keyvora.checkpoints WHERE contract=$1 FOR UPDATE",
      [p.contract],
    ),
    db.query(
      `INSERT INTO keyvora.events(contract,id,ledger,tx_hash,closed_at,kind,account,revision,commitment,details)
 SELECT $1,x.* FROM jsonb_to_recordset($2::jsonb) AS x(id text,ledger bigint,tx_hash text,closed_at timestamptz,kind text,account text,revision numeric,commitment text,details jsonb)
 WHERE EXISTS (SELECT 1 FROM keyvora.checkpoints WHERE contract=$1
               AND (through_ledger=$3 OR through_ledger >= $4))
 ON CONFLICT DO NOTHING`,
      [p.contract, JSON.stringify(p.rows), p.previous, p.through],
    ),
    db.query(
      `UPDATE keyvora.checkpoints SET through_ledger=$2,head=$3,gap=gap OR $4, imported_at=now()
 WHERE contract=$1 AND through_ledger=$5 RETURNING through_ledger`,
      [p.contract, p.through, p.head, p.gap, p.previous],
    ),
  ];
}
export async function pinned() {
  const client = new RegistryClient();
  await client.checkDeployment();
  const drill = deployments[1];
  requireValid(
    hex(
      hash(await client.server.getContractWasmByContractId(drill.contract)),
    ) === drill.digest,
  );
  return client;
}
export async function importEvents(db, discovery = false) {
  const client = await pinned();
  for (const d of deployments) {
    const page = await readPage(db, client, d);
    if (!page) {
      console.log(d.kind, "caught up");
      continue;
    }
    const [, , changed] = await db.transaction(statements(db, page));
    console.log(d.kind, {
      events: page.rows.length,
      through: page.through,
      head: page.head,
      gap: page.gap,
      advanced: !!changed.length,
    });
  }
  if (discovery) await importVaults(db, client);
}

if (import.meta.main)
  await main(() =>
    importEvents(
      connection("IMPORT_DATABASE_URL"),
      process.env.VAULT_DISCOVERY === "enabled",
    ),
  );
