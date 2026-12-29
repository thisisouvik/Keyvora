import { retryNotice } from "../retry";
import { useEffect, useState } from "react";

type Account = {
  stroops: string;
  signers: number;
  lastModified?: number;
};

function xlm(stroops: string) {
  const value = BigInt(stroops);
  const whole = (value / 10000000n).toLocaleString("en-US");
  const fraction = (value % 10000000n)
    .toString()
    .padStart(7, "0")
    .replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole;
}

export function Balance({ address }: { address: string }) {
  const [account, setAccount] = useState<Account | null>();
  const [failed, setFailed] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const response = await fetch(`/api/v1/accounts/${address}/profile`, {
        cache: "no-store",
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(15000),
        ]),
      });
      if (response.status === 429) {
        if (!controller.signal.aborted) setFailed(retryNotice(response));
        return;
      }
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (
        data.address !== address ||
        data.network !== "testnet" ||
        !Number.isSafeInteger(data.ledger) ||
        (data.account !== null &&
          (!/^[0-9]+$/.test(data.account?.stroops) ||
            !Number.isSafeInteger(data.account.signers)))
      )
        throw Error();
      if (!controller.signal.aborted) setAccount(data.account);
    }
    load().catch(() => {
      if (!controller.signal.aborted)
        setFailed("Refresh to retry the account check.");
    });
    return () => controller.abort();
  }, [address]);

  return (
    <section
      className="balance"
      aria-label="Stellar account"
      aria-live="polite"
    >
      <small>Testnet balance</small>
      <strong>
        {failed ? (
          "Unavailable"
        ) : !account ? (
          account === null ? (
            "Account not funded"
          ) : (
            "Checking…"
          )
        ) : (
          <>
            <span>{xlm(account.stroops)}</span> XLM
          </>
        )}
      </strong>
      {account ? (
        <p>
          {account.signers} active{" "}
          {account.signers === 1 ? "signer" : "signers"}
          {account.lastModified && (
            <>
              {" "}
              · Updated at ledger {account.lastModified.toLocaleString("en-US")}
            </>
          )}
        </p>
      ) : account === null ? (
        <p>Fund this disposable account before enrollment.</p>
      ) : (
        failed && <p>{failed}</p>
      )}
    </section>
  );
}

type Stream = {
  kind: string;
  contract: string;
  indexedThrough: number;
  gap: boolean;
  lastImport: string | null;
};

export function NetworkStatus({ detailed = false }: { detailed?: boolean }) {
  const [attempt, refresh] = useState(0);
  const [status, setStatus] = useState<{
    head: number;
    degraded: boolean;
    streams: Stream[];
  }>();
  const [failed, setFailed] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const response = await fetch("/api/v1/health", {
        cache: "no-store",
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(attempt ? 18000 : 12000),
        ]),
      });
      if (response.status === 429) {
        if (!controller.signal.aborted) setFailed(retryNotice(response));
        return;
      }
      if (!response.ok) throw Error();
      const data = await response.json();
      if (
        data.network !== "testnet" ||
        !Number.isSafeInteger(data.head) ||
        typeof data.degraded !== "boolean" ||
        !Array.isArray(data.streams) ||
        !data.streams.every(
          (s: Stream) =>
            Number.isSafeInteger(s.indexedThrough) &&
            typeof s.gap === "boolean" &&
            ["registry", "drill"].includes(s.kind) &&
            /^[A-Z2-7]{56}$/.test(s.contract),
        )
      )
        throw Error();
      if (!controller.signal.aborted) setStatus(data);
    }
    load().catch(() => {
      if (!controller.signal.aborted) setFailed("Network status unavailable");
    });
    return () => controller.abort();
  }, [attempt]);
  if (detailed)
    return (
      <section className="dash-card network-detail">
        <div className="dash-actions">
          <h2>Stellar testnet</h2>
          <button
            type="button"
            className="link"
            disabled={!status && !failed}
            onClick={() => {
              setStatus(undefined);
              setFailed("");
              refresh((n) => n + 1);
            }}
          >
            Refresh status
          </button>
        </div>
        <p role="status">
          {status
            ? `Latest ledger ${status.head.toLocaleString("en-US")} · ${status.degraded ? "Index delayed or incomplete" : "Index up to date"}`
            : failed
              ? failed
              : "Checking testnet status…"}
        </p>
        {status?.streams.map((stream) => (
          <section key={stream.contract} className="stream">
            <h3>
              {stream.kind === "registry" ? "Key registry" : "Reference vault"}
            </h3>
            <dl>
              <dt>Indexed through</dt>
              <dd>{stream.indexedThrough.toLocaleString("en-US")}</dd>
              <dt>Ledger lag</dt>
              <dd>{status.head - stream.indexedThrough}</dd>
              <dt>Coverage</dt>
              <dd>{stream.gap ? "Gap detected" : "No reported gaps"}</dd>
              <dt>Last import</dt>
              <dd>
                {stream.lastImport
                  ? new Date(stream.lastImport).toUTCString()
                  : "Awaiting first import"}
              </dd>
            </dl>
            <a
              className="link"
              href={`https://stellar.expert/explorer/testnet/contract/${stream.contract}`}
              target="_blank"
              rel="noreferrer"
            >
              View contract on Stellar Expert ↗
            </a>
          </section>
        ))}
        <p>
          Keyvora checks the live registry directly. The history index refreshes
          separately.
        </p>
      </section>
    );
  return (
    <div className="network-status" role="status">
      {status ? (
        <>
          <span>
            Testnet ledger <b>{status.head.toLocaleString("en-US")}</b>
          </span>
          <span>
            History index{" "}
            <b>{status.degraded ? "Delayed or incomplete" : "Up to date"}</b>
          </span>
        </>
      ) : failed ? (
        failed
      ) : (
        "Checking testnet status…"
      )}
    </div>
  );
}
