import { registry, RegistryClient } from "@keyvora/sdk/registry";
import { vaultAmount } from "@keyvora/sdk/vault";
import { neon } from "@neondatabase/serverless";
import {
  scan,
  candidate,
  settlement,
  ownerPage,
} from "../../../../../db/discovery.ts";
type Action = { kind: string; tx: string; ledger: number };
type Deposit = {
  contract: string;
  id: string;
  ledger: number;
  tx: string;
  actions: Action[] | null;
};

// Share checks only within one HTTP request. Each contract still gets its own
// Wasm, operator, asset, position and balance verification.
class DiscoveryClient extends RegistryClient {
  private checked?: Promise<void>;
  private records = new Map<string, ReturnType<RegistryClient["lookup"]>>();
  override checkDeployment() {
    this.checked ??= super.checkDeployment();
    return this.checked;
  }
  override lookup(owner: string) {
    const promise = this.records.get(owner) ?? super.lookup(owner);
    this.records.set(owner, promise);
    return promise;
  }
}
export async function discover(
  source: RegistryClient,
  owner: string,
  cursor: string | null,
  limit: number,
  activity = false,
) {
  const client = new DiscoveryClient(source.server);
  let importedAt: Date | null = null;
  async function timestamp(tx: string, ledger: number) {
    try {
      const result = await client.server.getTransaction(tx);
      if (result.status === "SUCCESS" && result.ledger === ledger)
        return result.createdAt;
    } catch {
      // The transaction may have expired from RPC retention.
    }
    return null;
  }
  const [, health] = await Promise.all([
    client.checkDeployment(),
    client.server.getHealth(),
  ]);
  const head = health.latestLedger;
  if (health.status !== "healthy" || head < registry.deploymentLedger)
    throw Error("Unavailable");
  const indexed = process.env.VAULT_DISCOVERY === "enabled";
  let rows: Deposit[],
    from: number,
    through: number,
    gap = false;
  if (indexed) {
    const url = process.env.DATABASE_URL;
    if (!url || new URL(url).username !== "keyvora_reader")
      throw Error("Reader missing");
    const sql = neon(url, {
      fetchOptions: { cache: "no-store", signal: AbortSignal.timeout(8000) },
    });
    const [[checkpoint], page] = await sql.transaction(
      [
        sql.query("SELECT * FROM keyvora.vault_scan"),
        sql.query(ownerPage, [owner, cursor, limit + 1]),
      ],
      { isolationLevel: "RepeatableRead", readOnly: true },
    );
    from = checkpoint.first_ledger;
    through = checkpoint.through_ledger;
    gap = checkpoint.gap;
    importedAt = checkpoint.imported_at;
    if (!from || !through || head < checkpoint.head || through > head)
      throw Error("Unknown coverage");
    rows = page as Deposit[];
  } else {
    from = Math.max(
      registry.deploymentLedger,
      health.oldestLedger,
      head - 4999,
    );
    const page = await scan(client, from, head);
    through = page.to;
    rows = await Promise.all(
      page.events
        .filter(
          (e) =>
            e.kind === "deposited" &&
            e.account === owner &&
            (!cursor || e.id < cursor),
        )
        .reverse()
        .slice(0, limit + 1)
        .map(async (deposit) => {
          const actions = await Promise.all(
            page.events
              .filter(
                (e) =>
                  e.contract === deposit.contract &&
                  e.kind !== "deposited" &&
                  e.id > deposit.id,
              )
              .map(async (e) => ({
                kind: e.kind === "paid" ? await settlement(client, e) : e.kind,
                tx: e.tx,
                ledger: e.ledger,
              })),
          );
          return {
            contract: deposit.contract,
            tx: deposit.tx,
            id: deposit.id,
            ledger: deposit.ledger,
            actions,
          };
        }),
    );
  }
  const items = rows.slice(0, limit);
  const verified = await Promise.all(
    items.map(async (row) => {
      const vault = await candidate(client, owner, row.contract);
      if (!vault) return null;
      const actions = row.actions ?? [];
      const paid = actions.find(
        (a) => a.kind === "recovered" || a.kind === "withdrawn",
      );
      const state = vault.paidTo
        ? (paid?.kind ?? "settled")
        : vault.cutoff
          ? "frozen"
          : "deposited";
      const times = activity
        ? await Promise.all([
            timestamp(row.tx, row.ledger),
            ...actions.map((a) => timestamp(a.tx, a.ledger)),
          ])
        : [];
      return {
        contract: row.contract,
        deposit: row.tx,
        ledger: row.ledger,
        time: times[0],
        actions: actions.map((a, i) => ({ ...a, time: times[i + 1] })),
        state,
        amountStroops: String(vaultAmount),
        remainingStroops: vault.paidTo ? "0" : String(vaultAmount),
        recipient: vault.paidTo,
        cutoff: vault.cutoff,
      };
    }),
  );
  return {
    network: "testnet",
    owner,
    source: indexed ? "index" : "recent",
    importedAt,
    from,
    through,
    head,
    gap,
    stale: head - through > 60,
    vaults: verified.filter(Boolean),
    nextCursor: rows.length > limit ? items.at(-1)?.id : null,
  };
}
