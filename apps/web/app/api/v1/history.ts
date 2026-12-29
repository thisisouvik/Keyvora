import { neon } from "@neondatabase/serverless";
import { registry, RegistryClient, hex } from "@keyvora/sdk/registry";
import { Keypair, StrKey, xdr } from "@stellar/stellar-sdk";
import { inspectRecoveryVault, RecoveryNotice } from "@keyvora/sdk/vault";

const contract = registry.contract;
const headers = { "Cache-Control": "no-store" };
const fail = (status: number, error: string) =>
  Response.json({ error }, { status, headers });
let until = 0;
let count = 0;

export async function read(
  request: Request,
  mode: "events" | "account" | "health" | "live" | "profile" | "vault",
  address = "",
  vault = "",
) {
  // Shared per warm instance. Never retain visitor identifiers.
  const now = Date.now();
  if (now >= until) {
    until = now + 60000;
    count = 0;
  }
  if (++count > 120) return fail(429, "rate_limited");
  const params = new URL(request.url).searchParams;
  const limit = params.get("limit") ?? "20";
  const cursor = params.get("cursor");
  if (mode !== "health" && !StrKey.isValidEd25519PublicKey(address))
    return fail(400, "invalid_address");
  for (const key of params.keys()) {
    if (
      mode !== "events" ||
      !["limit", "cursor"].includes(key) ||
      params.getAll(key).length !== 1
    )
      return fail(400, "invalid_query");
  }
  if (!/^([1-9]|[1-4][0-9]|50)$/.test(limit)) return fail(400, "invalid_limit");
  if (cursor !== null && !/^[0-9]{19}-[0-9]{10}$/.test(cursor))
    return fail(400, "invalid_cursor");
  try {
    if (mode === "vault") {
      if (!StrKey.isValidContract(vault)) return fail(400, "invalid_contract");
      return Response.json(await inspectRecoveryVault(address, vault), {
        headers,
      });
    }
    if (mode === "profile") {
      const client = new RegistryClient();
      await client.checkDeployment();
      const key = xdr.LedgerKey.account(
        new xdr.LedgerKeyAccount({
          accountId: Keypair.fromPublicKey(address).xdrPublicKey(),
        }),
      );
      const { entries, latestLedger } =
        await client.server.getLedgerEntries(key);
      if (
        !Number.isSafeInteger(latestLedger) ||
        latestLedger < 1 ||
        entries.length > 1
      )
        throw Error();
      const entry = entries[0];
      if (
        entry &&
        (entry.val.type !== "account" ||
          entry.key.toXDR("hex") !== key.toXDR("hex"))
      )
        throw Error();
      const account = entry?.val.type === "account" ? entry.val.value : null;
      return Response.json(
        {
          network: "testnet",
          address,
          ledger: latestLedger,
          account: account && {
            stroops: account.balance.toString(),
            signers:
              account.signers.filter((s) => s.weight > 0).length +
              Number(account.thresholds.value[0] !== 0),
            lastModified: entry.lastModifiedLedgerSeq,
          },
        },
        { headers },
      );
    }
    if (mode === "live") {
      const client = new RegistryClient();
      await client.checkDeployment();
      const { ledger, record } = await client.lookup(address);
      const stamp = (s: { ledger: number; time: bigint }) => ({
        ledger: s.ledger,
        time: String(s.time),
      });
      return Response.json(
        {
          network: "testnet",
          contract,
          address,
          ledger,
          record: record && {
            revision: String(record.nonce),
            commitment: hex(record.commitment),
            details: {
              bound: stamp(record.bound),
              sealed: record.sealed && stamp(record.sealed),
            },
          },
        },
        { headers },
      );
    }
    const url = process.env.DATABASE_URL;
    if (!url || new URL(url).username !== "keyvora_reader") throw Error();
    const db = neon(url, {
      fetchOptions: { signal: AbortSignal.timeout(9000), cache: "no-store" },
    });
    const checkpoint = `SELECT contract,kind,through_ledger::int AS "indexedThrough",head::int AS "lastObservedHead",imported_at AS "lastImport",gap FROM keyvora.checkpoints JOIN keyvora.deployments USING(contract)`;
    if (mode === "health") {
      const [streams, rpc] = await Promise.all([
        db.query(`${checkpoint} ORDER BY kind`),
        new RegistryClient().server.getHealth(),
      ]);
      if (streams.length !== 2 || rpc.status !== "healthy") throw Error();
      const head = rpc.latestLedger;
      const degraded = streams.some(
        (s) =>
          s.gap ||
          !s.lastImport ||
          head < s.indexedThrough ||
          head - s.indexedThrough > 60,
      );
      return Response.json(
        { network: "testnet", head, degraded, streams },
        { headers },
      );
    }
    const columns =
      'id,kind,ledger::int,tx_hash AS "transaction",closed_at AS "closedAt",revision,commitment,details';
    const [coverage, rows, valid] = await db.transaction(
      [
        db.query(`${checkpoint} WHERE contract=$1`, [contract]),
        mode === "events"
          ? db.query(
              `SELECT ${columns} FROM keyvora.events WHERE contract=$1 AND account=$2 AND ($3::text IS NULL OR id<$3) ORDER BY id DESC LIMIT $4`,
              [contract, address, cursor, Number(limit) + 1],
            )
          : db.query(
              `SELECT ${columns} FROM keyvora.latest_records WHERE contract=$1 AND account=$2`,
              [contract, address],
            ),
        db.query(
          "SELECT 1 WHERE $3::text IS NULL OR EXISTS(SELECT 1 FROM keyvora.events WHERE contract=$1 AND account=$2 AND id=$3)",
          [contract, address, cursor],
        ),
      ],
      { isolationLevel: "RepeatableRead", readOnly: true },
    );
    if (!coverage.length) throw Error();
    if (!valid.length) return fail(400, "invalid_cursor");
    const common = { network: "testnet", address, ...coverage[0] };
    if (mode === "account") {
      const record = rows[0] ?? null;
      return Response.json(
        {
          ...common,
          status:
            !record || coverage[0].gap
              ? "unknown"
              : record.kind === "sealed"
                ? "sealed"
                : "pending",
          record,
        },
        { headers },
      );
    }
    const events = rows.slice(0, Number(limit));
    return Response.json(
      {
        ...common,
        events,
        nextCursor: rows.length > events.length ? events.at(-1)?.id : null,
      },
      { headers },
    );
  } catch (error) {
    if (mode === "vault")
      return error instanceof RecoveryNotice
        ? fail(422, "vault_mismatch")
        : fail(503, "vault_unavailable");
    return fail(
      503,
      mode === "profile"
        ? "account_unavailable"
        : mode === "live"
          ? "registry_unavailable"
          : "history_unavailable",
    );
  }
}
