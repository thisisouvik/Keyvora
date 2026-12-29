"use client";
import { retryNotice } from "./retry";
import { useEffect, useState } from "react";

type Entry = {
  id: string;
  kind: "bound" | "sealed";
  transaction: string;
  ledger: number;
  closedAt: string;
  revision: string;
  commitment: string;
};
type Page = {
  events: Entry[];
  indexedThrough: number;
  lastImport: string | null;
  gap: boolean;
  nextCursor: string | null;
};
const format = (n: number) => n.toLocaleString("en-US");
export function Events({
  address,
  contract,
  head,
  dashboard = false,
}: {
  address: string;
  contract: string;
  head?: number;
  dashboard?: boolean;
}) {
  const [page, setPage] = useState<Page | null>(null);
  const [cursors, setCursors] = useState([""]);
  const [failed, setFailed] = useState("");
  const [attempt, retry] = useState(0);
  const cursor = cursors[cursors.length - 1];
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setPage(null);
      setFailed("");
      try {
        const query = new URLSearchParams({ limit: "3" });
        if (cursor) query.set("cursor", cursor);
        const response = await fetch(
          `/api/v1/accounts/${address}/events?${query}`,
          {
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(attempt ? 18000 : 12000),
            ]),
            cache: "no-store",
          },
        );
        if (response.status === 429) {
          if (!controller.signal.aborted) setFailed(retryNotice(response));
          return;
        }
        if (!response.ok) throw Error();
        const result = await response.json();
        if (
          result.contract !== contract ||
          result.network !== "testnet" ||
          result.address !== address ||
          !Array.isArray(result.events) ||
          !Number.isSafeInteger(result.indexedThrough) ||
          !result.events.every(
            (e: Entry) =>
              /^[0-9a-f]{64}$/.test(e.transaction) &&
              ["bound", "sealed"].includes(e.kind) &&
              Number.isSafeInteger(e.ledger) &&
              typeof e.revision === "string" &&
              /^[0-9a-f]{64}$/.test(e.commitment),
          )
        )
          throw Error();
        if (!controller.signal.aborted) setPage(result);
      } catch {
        if (!controller.signal.aborted)
          setFailed("Indexed events unavailable.");
      }
    }
    load();
    return () => controller.abort();
  }, [contract, address, cursor, attempt]);
  const next = page?.nextCursor;
  return (
    <section className="history" aria-labelledby="events-title">
      <h3 id="events-title">
        {dashboard ? "Registry activity" : "Account history"}
      </h3>
      <output aria-live="polite">
        {failed
          ? failed
          : page
            ? `${dashboard ? "Neon index" : "Indexed history"} · Page ${cursors.length} · ${page.events.length} events`
            : "Loading indexed events…"}
      </output>
      {failed && (
        <button
          className="link"
          type="button"
          onClick={() => retry((n) => n + 1)}
        >
          Retry history
        </button>
      )}
      {page && (
        <>
          <p>
            Through ledger {format(page.indexedThrough)}
            {page.lastImport && ` · ${new Date(page.lastImport).toUTCString()}`}
          </p>
          {(page.gap || !head || head - page.indexedThrough > 60) && (
            <p className="warn">History may be incomplete or out of date.</p>
          )}
          {!page.events.length && <p>No indexed events in this range.</p>}
          {page.events.map((e) => (
            <details key={e.id}>
              <summary>
                {dashboard ? (
                  <span className="event-row">
                    <strong>
                      {e.kind === "sealed" ? "Proof sealed" : "Key bound"}
                    </strong>
                    <span>Revision {e.revision}</span>
                    <span>Ledger {format(e.ledger)}</span>
                    <time>
                      {new Date(e.closedAt).toISOString().slice(0, 10)}
                    </time>
                  </span>
                ) : (
                  <>
                    {e.kind === "sealed" ? "Sealed" : "Bound"} · Revision{" "}
                    {e.revision} · {format(e.ledger)}
                  </>
                )}
              </summary>
              <p>{new Date(e.closedAt).toUTCString()}</p>
              Commitment<code>{e.commitment}</code>
              Transaction<code>{e.transaction}</code>
              <a
                className="link"
                target="_blank"
                rel="noreferrer"
                href={`https://stellar.expert/explorer/testnet/tx/${e.transaction}`}
              >
                View transaction ↗
              </a>
            </details>
          ))}
        </>
      )}
      <div className="pager">
        {cursor && (
          <button
            type="button"
            className="link"
            onClick={() => {
              setPage(null);
              setCursors((s) => s.slice(0, -1));
            }}
          >
            ← Newer
          </button>
        )}
        {next && (
          <button
            type="button"
            className="link"
            onClick={() => {
              setPage(null);
              setCursors((s) => [...s, next]);
            }}
          >
            Older →
          </button>
        )}
      </div>
    </section>
  );
}
