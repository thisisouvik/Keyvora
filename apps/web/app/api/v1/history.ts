import { neon } from "@neondatabase/serverless";
import { registry, RegistryClient, hex } from "@keyvora/sdk/registry";
import { Keypair, StrKey, xdr, rpc } from "@stellar/stellar-sdk";
import { throttle } from "./limits.ts";
import { discover } from "./discovered.ts";
import { inspectRecoveryVault, RecoveryNotice } from "@keyvora/sdk/vault";

const contract = registry.contract;
const headers = { "Cache-Control": "no-store" };
const fail = (status: number, error: string) =>
  Response.json({ error }, { status, headers });
function readClient(deadline: number) {
  const server = new rpc.Server(registry.rpcUrl, { timeout: 9000 });
  server.httpClient.interceptors.request.use((config) => {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw Error("Read deadline exceeded");
    config.timeout = remaining;
    return config;
  });
  return new RegistryClient(server);
}

async function readChain<T>(query: (client: RegistryClient) => Promise<T>) {
  const deadline = Date.now() + 9000;
  try {
    return await query(readClient(deadline));
  } catch (error) {
    const cause = error as {
      response?: { status: number; headers?: Record<string, string> };
      code?: string;
    };
    const status = cause.response?.status;
    if (
      cause.response?.headers?.["retry-after"] ||
      (![502, 503, 504].includes(status ?? 0) &&
        cause.code !== "ERR_NETWORK") ||
      deadline - Date.now() < 1000
    )
      throw error;
    await new Promise((resolve) => setTimeout(resolve, 250));
    return query(readClient(deadline));
  }
}

export async function read(
  request: Request,
  mode:
    | "events"
    | "account"
    | "health"
    | "live"
    | "profile"
    | "vault"
    | "vaults",
  address = "",
  vault = "",
) {
  const start = Date.now();
  const response = await respond(request, mode, address, vault);
  if (globalThis.navigator?.userAgent === "Cloudflare-Workers") {
    console.log(
      JSON.stringify({
        route: mode,
        status: response.status,
        durationMs: Date.now() - start,
      }),
    );
  }
  return response;
}

async function respond(
  request: Request,
  mode:
    | "events"
    | "account"
    | "health"
    | "live"
    | "profile"
    | "vault"
    | "vaults",
  address: string,
  vault: string,
) {
  const invalid = async (reason: string) =>
    (await throttle(request, "INVALID")) ?? fail(400, reason);
  try {
    const params = new URL(request.url).searchParams;
    const limit = params.get("limit") ?? (mode === "vaults" ? "2" : "20");
    const cursor = params.get("cursor");
    if (mode !== "health" && !StrKey.isValidEd25519PublicKey(address))
      return await invalid("invalid_address");
    for (const key of params.keys()) {
      if (
        (mode !== "events" && mode !== "vaults") ||
        (!["limit", "cursor"].includes(key) &&
          !(
            mode === "vaults" &&
            key === "activity" &&
            params.get(key) === "1"
          )) ||
        params.getAll(key).length !== 1
      )
        return await invalid("invalid_query");
    }
    if (
      !/^([1-9]|[1-4][0-9]|50)$/.test(limit) ||
      (mode === "vaults" && Number(limit) > 3)
    )
      return await invalid("invalid_limit");
    if (cursor !== null && !/^[0-9]{19}-[0-9]{10}$/.test(cursor))
      return await invalid("invalid_cursor");
    if (mode === "vault" && !StrKey.isValidContract(vault))
      return await invalid("invalid_contract");
    const limited = await throttle(
      request,
      mode === "vault" || mode === "vaults"
        ? "VAULT"
        : mode === "health"
          ? "HEALTH"
          : "READ",
    );
    if (limited) return limited;
    if (mode === "vaults")
      return Response.json(
        await discover(
          readClient(Date.now() + 28000),
          address,
          cursor,
          Number(limit),
          params.has("activity"),
        ),
        { headers },
      );
    if (mode === "vault") {
      return Response.json(
        await readChain((client) =>
          inspectRecoveryVault(address, vault, client),
        ),
        {
          headers,
        },
      );
    }
    if (mode === "profile") {
      const key = xdr.LedgerKey.account(
        new xdr.LedgerKeyAccount({
          accountId: Keypair.fromPublicKey(address).xdrPublicKey(),
        }),
      );
      const { entries, latestLedger } = await readChain(async (client) => {
        await client.checkDeployment();
        return client.server.getLedgerEntries(key);
      });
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
      const { ledger, record } = await readChain(async (client) => {
        await client.checkDeployment();
        return client.lookup(address);
      });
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
        readChain((client) => client.server.getHealth()),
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
    if (mode === "vaults") return fail(503, "discovery_unavailable");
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
