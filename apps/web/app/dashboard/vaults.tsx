"use client";
import { useEffect, useState } from "react";
import { Copy } from "../copy";
import { remember, remembered } from "../recovery/saved";
import { retryNotice } from "../retry";
import "./vaults.css";

type Item = {
  contract: string;
  state: string;
  remainingStroops: string;
  deposit?: string;
  ledger?: number;
  actions?: { kind: string; tx: string; ledger: number }[];
};
type Page = {
  owner: string;
  network: string;
  from: number;
  through: number;
  stale: boolean;
  gap: boolean;
  vaults: Item[];
  nextCursor: string | null;
};
const explorer = "https://stellar.expert/explorer/testnet/";
const states: Record<string, string> = {
  withdrawn: "Withdrawn",
  recovered: "Recovered",
  frozen: "Frozen",
  settled: "Paid · method unknown",
  deposited: "Deposited",
  empty: "Empty",
};

async function inspect(
  owner: string,
  id: string,
  signal?: AbortSignal,
): Promise<Item> {
  const res = await fetch(`/api/v1/accounts/${owner}/vaults/${id}`, {
    signal,
    cache: "no-store",
  });
  if (!res.ok) throw Error();
  const data = await res.json();
  if (
    data.network !== "testnet" ||
    data.account !== owner ||
    data.contract !== id
  )
    throw Error();
  return {
    contract: id,
    state: data.paidTo ? "settled" : data.state,
    remainingStroops: data.paidTo ? "0" : data.amountStroops,
  };
}

export function Vaults({ owner }: { owner: string }) {
  const [page, setPage] = useState<Page>();
  const [error, setError] = useState("");
  const [stack, setStack] = useState<string[]>([]);
  const [attempt, retry] = useState(0);
  const [local, setLocal] = useState<Item[]>([]);
  const [notice, say] = useState("");
  const [busy, setBusy] = useState(false);
  const cursor = stack.at(-1);
  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(attempt ? 42000 : 35000),
    ]);
    setPage(undefined);
    setError("");
    setLocal([]);
    say("");
    async function load() {
      const url =
        "/api/v1/accounts/" +
        owner +
        "/vaults" +
        (cursor ? "?cursor=" + encodeURIComponent(cursor) : "");
      const response = await fetch(url, { signal, cache: "no-store" });
      if (response.status === 429) {
        setError(retryNotice(response));
        return;
      }
      if (!response.ok) throw Error();
      const data: Page = await response.json();
      if (
        data.network !== "testnet" ||
        data.owner !== owner ||
        !Array.isArray(data.vaults) ||
        !Number.isSafeInteger(data.through)
      )
        throw Error();
      if (controller.signal.aborted) return;
      setPage(data);
      if (cursor) return;
      const saved = remembered(owner).filter(
        (id) => !data.vaults.some((v) => v.contract === id),
      );
      const checked = await Promise.allSettled(
        saved.map((id) => inspect(owner, id, signal)),
      );
      if (controller.signal.aborted) return;
      setLocal(
        checked.flatMap((r) => (r.status === "fulfilled" ? [r.value] : [])),
      );
      if (checked.some((r) => r.status === "rejected"))
        say("Some saved addresses could not be verified.");
    }
    load().catch(() => {
      if (!controller.signal.aborted)
        setError("Vault discovery unavailable. Retry to check Stellar.");
    });
    return () => controller.abort();
  }, [owner, cursor, attempt]);
  const items = [
    ...(page?.vaults ?? []),
    ...local.filter(
      (l) => !page?.vaults.some((v) => v.contract === l.contract),
    ),
  ];
  return (
    <section className="dash-card vault-list" aria-label="Recovery vaults">
      <div className="dash-actions">
        <h2>Recovery vaults</h2>
        <button
          className="link"
          type="button"
          onClick={() => {
            setStack([]);
            retry((n) => n + 1);
          }}
        >
          {error ? "Retry discovery" : "Refresh vaults"}
        </button>
      </div>
      <p role="status">
        {error ||
          (page
            ? `Deposits checked from ledger ${page.from.toLocaleString("en-US")} to ${page.through.toLocaleString("en-US")}. Earlier deposits may be missing.`
            : "Checking deposits on Stellar testnet…")}
      </p>
      {page?.stale && (
        <p className="warn">
          History is behind Stellar. Recent deposits may be missing.
        </p>
      )}
      {page?.gap && (
        <p className="warn">
          History contains a gap. Verify missing vaults by address.
        </p>
      )}
      {page && !items.length && <p>No verified vaults on this page.</p>}
      {items.map((v) => (
        <article key={v.contract}>
          <div className="dash-actions">
            <strong>{states[v.state] ?? "Unknown"}</strong>
            <strong>
              {v.remainingStroops === "0" ? "0" : "1"} test XLM remaining
            </strong>
          </div>
          <code>{v.contract}</code>
          <div className="dash-actions">
            <Copy value={v.contract} />
            <a
              href={explorer + "contract/" + v.contract}
              target="_blank"
              rel="noreferrer"
            >
              Verify contract ↗
            </a>
            {v.deposit ? (
              <a
                href={explorer + "tx/" + v.deposit}
                target="_blank"
                rel="noreferrer"
              >
                Deposit · {v.ledger} ↗
              </a>
            ) : (
              <span>Checked by address</span>
            )}
            {v.actions?.map((a) => (
              <a
                key={a.tx + a.kind}
                target="_blank"
                rel="noreferrer"
                href={explorer + "tx/" + a.tx}
              >
                {states[a.kind] ?? "Settlement"} · {a.ledger} ↗
              </a>
            ))}
          </div>
        </article>
      ))}
      <div className="dash-actions">
        {cursor && (
          <button
            className="link"
            type="button"
            onClick={() => setStack(stack.slice(0, -1))}
          >
            Previous vaults
          </button>
        )}
        {page?.nextCursor && (
          <button
            type="button"
            className="link"
            onClick={() =>
              page.nextCursor && setStack([...stack, page.nextCursor])
            }
          >
            More vaults
          </button>
        )}
      </div>
      <details>
        <summary>Check another vault</summary>
        <p>
          Verify a contract on Stellar and remember it in this browser. Up to
          five addresses are saved per owner.
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const id = String(
              new FormData(e.currentTarget).get("contract"),
            ).trim();
            setBusy(true);
            say("Checking contract…");
            try {
              const item = await inspect(owner, id, AbortSignal.timeout(20000));
              setLocal((prev) =>
                [item, ...prev.filter((v) => v.contract !== id)].slice(0, 5),
              );
              say(
                remember(owner, id)
                  ? "Verified and saved in this browser."
                  : "Verified. Browser storage unavailable.",
              );
            } catch {
              say(
                "Could not verify this vault. Check the owner, contract and network.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            Vault contract address
            <input
              name="contract"
              required
              pattern="C[A-Z2-7]{55}"
              maxLength={56}
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          <button className="link" type="submit" disabled={busy}>
            Verify and save
          </button>
        </form>
      </details>
      <p role="status">{notice}</p>
    </section>
  );
}
