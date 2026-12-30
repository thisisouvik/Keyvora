"use client";

import { useEffect, useState } from "react";
import { retryNotice } from "../retry";
import { payout, vaultOwner, vaultContract } from "./example";

type Result = {
  state: string;
  sealLedger: number;
  cutoff: number | null;
  paidTo: string | null;
  amountStroops: string;
};

export function Inspection({
  example,
  local,
}: {
  example: boolean;
  local: boolean;
}) {
  const [query, setQuery] = useState({ owner: "", contract: "" });
  const owner = example ? vaultOwner : query.owner;
  const contract = example ? vaultContract : query.contract;
  const [result, setResult] = useState<Result>();
  const [error, setError] = useState("");
  const [attempt, refresh] = useState(0);
  useEffect(() => {
    setResult(undefined);
    setError("");
    if (!owner || !contract) return;
    const controller = new AbortController();
    async function read() {
      if (!/^G[A-Z2-7]{55}$/.test(owner) || !/^C[A-Z2-7]{55}$/.test(contract))
        return setError("Check the account and contract addresses.");
      const path = `/api/v1/accounts/${encodeURIComponent(owner)}/vaults/${encodeURIComponent(contract)}`;
      const response = await fetch(path, {
        cache: "no-store",
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(attempt ? 15000 : 12000),
        ]),
      });
      if (controller.signal.aborted) return;
      if (!response.ok) {
        if (response.status === 400)
          return setError("Check the account and contract addresses.");
        if (response.status === 422 && !example)
          return setError(
            "The owner, key or vault does not match this recovery policy.",
          );
        if (response.status === 429) return setError(retryNotice(response));
        throw Error();
      }
      const data = await response.json();
      if (
        data.network !== "testnet" ||
        data.account !== owner ||
        data.contract !== contract ||
        !Number.isSafeInteger(data.sealLedger) ||
        data.sealLedger < 1 ||
        (data.cutoff !== null &&
          (!Number.isSafeInteger(data.cutoff) || data.cutoff < 1)) ||
        !["0", "10000000"].includes(data.amountStroops) ||
        !["paid", "frozen", "empty", "deposited"].includes(data.state) ||
        (data.state === "paid" && !/^G[A-Z2-7]{55}$/.test(data.paidTo))
      )
        throw Error();
      if (
        example &&
        (data.state !== "paid" ||
          data.amountStroops !== "10000000" ||
          data.sealLedger !== payout.seal ||
          data.cutoff !== payout.freeze ||
          data.paidTo !== payout.recipient)
      )
        throw Error();
      if (!controller.signal.aborted) setResult(data);
    }
    read().catch(() => {
      if (!controller.signal.aborted)
        setError(
          "Vault unavailable. The testnet may have reset or the network may be offline. Retry to verify.",
        );
    });
    return () => controller.abort();
  }, [owner, contract, attempt, example]);

  return (
    <div className="enroll-card" id={example ? "example" : undefined}>
      <small>Read only · Stellar testnet</small>
      <h2>
        {example
          ? result
            ? "Verified payout"
            : error
              ? "Verification unavailable"
              : "Check a payout"
          : "Inspect a vault"}
      </h2>
      {!local && <p>Signing is restricted to local review.</p>}
      {!example && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            setQuery({
              owner: String(data.get("owner")).trim(),
              contract: String(data.get("contract")).trim(),
            });
            refresh((n) => n + 1);
          }}
        >
          <label>
            Original owner
            <input name="owner" required maxLength={56} autoComplete="off" />
          </label>
          <label>
            Vault contract address
            <input name="contract" required maxLength={56} autoComplete="off" />
          </label>
          <button className="primary" type="submit">
            Inspect vault
          </button>
        </form>
      )}
      {owner && contract && (
        <div role="status">
          {error || (!result && "Checking the registry and vault on Stellar…")}
          {result && (
            <>
              <p>
                Live vault state ·{" "}
                {result.state === "paid" ? "Paid" : result.state}
              </p>
              <dl>
                <dt>Key sealed</dt>
                <dd>{result.sealLedger.toLocaleString("en-US")}</dd>
                <dt>Vault frozen</dt>
                <dd>{result.cutoff?.toLocaleString("en-US") ?? "Open"}</dd>
                {example && (
                  <>
                    <dt>Recorded claim</dt>
                    <dd>{payout.ledger.toLocaleString("en-US")}</dd>
                  </>
                )}
                <dt>Deposit</dt>
                <dd>{result.amountStroops === "0" ? "None" : "1 test XLM"}</dd>
              </dl>
              {result.paidTo && (
                <p>
                  Paid to <code>{result.paidTo}</code>
                </p>
              )}
              {example && (
                <>
                  <p>
                    The seal preceded the freeze. The vault checked a fresh
                    proof for this recipient.
                  </p>
                  <a
                    className="link"
                    target="_blank"
                    rel="noreferrer"
                    href={`https://stellar.expert/explorer/testnet/tx/${payout.hash}`}
                  >
                    Recorded claim on Stellar Expert ↗
                  </a>
                  <a className="link" href="/dashboard#example">
                    Inspect the owner’s account ↗
                  </a>
                </>
              )}
              <details>
                <summary>Vault and owner addresses</summary>
                <code>{contract}</code>
                <code>{owner}</code>
              </details>
            </>
          )}
        </div>
      )}
      {owner && contract && (error || result) && (
        <button
          className="link"
          type="button"
          onClick={() => {
            setResult(undefined);
            setError("");
            refresh((n) => n + 1);
          }}
        >
          {error ? "Retry verification" : "Refresh vault"}
        </button>
      )}
      {example && (
        <a className="link" href="/recovery">
          Inspect another vault ↗
        </a>
      )}
    </div>
  );
}
