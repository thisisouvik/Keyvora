"use client";
import { useEffect, useRef, useState } from "react";
import type { rehearse } from "./live-session";

import { Copy } from "./copy";
import "./live-drill.css";

const explorer = "https://stellar.expert/explorer/testnet";
const timings = {
  early: "Before freeze",
  late: "After freeze",
  missing: "Skip enrollment",
} as const;

function AddressRow({
  name,
  id,
  contract = false,
}: {
  name: string;
  id: string;
  contract?: boolean;
}) {
  return (
    <div className="drill-address">
      <div>
        <strong>{name}</strong>
        {id ? <code>{id}</code> : <p>Created when you start the drill</p>}
      </div>
      {id && (
        <div className="drill-tools">
          <Copy value={id} />
          <a
            href={`${explorer}/${contract ? "contract" : "account"}/${id}`}
            target="_blank"
            rel="noreferrer"
            aria-label={`Verify ${name} on Stellar Expert (opens new tab)`}
          >
            Verify <span aria-hidden="true">↗</span>
          </a>
        </div>
      )}
    </div>
  );
}

export function LiveDrill({ registry }: { registry: string }) {
  const [addresses, setAddresses] = useState({
    owner: "",
    vault: "",
    recipient: "",
  });
  const [failed, setFailed] = useState(false);

  const session = useRef<ReturnType<typeof rehearse> | null>(null);
  const busy = useRef(false);
  const [mode, choose] = useState<"early" | "late" | "missing">("early");
  const [label, setLabel] = useState("Start live drill");
  const [log, setLog] = useState<{ message: string; tx?: string }[]>([]);
  const [running, setRunning] = useState(false);
  const [done, finish] = useState(false);
  useEffect(
    () => () => {
      void session.current?.return(undefined);
    },
    [],
  );
  async function next() {
    if (busy.current) return;
    busy.current = true;
    setRunning(true);
    try {
      if (!session.current) {
        const { rehearse } = await import("./live-session");
        session.current = rehearse(
          mode,
          (message, tx) => setLog((items) => [...items, { message, tx }]),
          (role, id) => setAddresses((prev) => ({ ...prev, [role]: id })),
        );
      }
      const step = await session.current.next();
      if (step.done) finish(true);
      else setLabel(step.value);
    } catch {
      setFailed(true);
      setLog((items) => [
        ...items,
        {
          message:
            "Stopped. Check connectivity, Friendbot and any linked transactions before restarting. An unconfirmed payment may still settle.",
        },
      ]);
      finish(true);
    } finally {
      busy.current = false;
      setRunning(false);
    }
  }
  const status = failed
    ? "Drill stopped"
    : done
      ? mode === "early"
        ? "Payout verified"
        : "Simulation rejected"
      : running
        ? "Waiting for testnet…"
        : log.length
          ? "Ready for next step"
          : "Ready to start";
  return (
    <section
      id="live"
      tabIndex={-1}
      className="live-run"
      aria-labelledby="try-title"
    >
      <div className="drill-head">
        <div>
          <small>Stellar testnet</small>
          <h2 id="try-title">Run a recovery drill</h2>
        </div>
        <div className="drill-status" role="status" data-running={running}>
          {status}
        </div>
      </div>
      <div className="drill-layout">
        <div className="drill-controls">
          <p>
            Recover 1 test XLM from a disposable vault. Friendbot covers the
            deposit and fees. Your wallet stays untouched.
          </p>
          <fieldset disabled={running || log.length > 0}>
            <legend>When should the key be sealed?</legend>
            {(Object.keys(timings) as (keyof typeof timings)[]).map((value) => (
              <label key={value}>
                <input
                  type="radio"
                  name="timing"
                  checked={mode === value}
                  onChange={() => choose(value)}
                />
                {timings[value]}
              </label>
            ))}
          </fieldset>
          <p>
            {failed
              ? "Check the activity below before starting over."
              : done
                ? log.at(-1)?.message
                : mode === "early"
                  ? "Seal first, then freeze the vault and submit a real testnet claim."
                  : "The deposit is real. The claim runs in simulation only. No payment is submitted."}
          </p>
          <button
            type="button"
            className="primary"
            disabled={running}
            onClick={
              done
                ? () => {
                    session.current = null;
                    setAddresses({ owner: "", vault: "", recipient: "" });
                    setLog([]);
                    setFailed(false);
                    finish(false);
                    setLabel("Start live drill");
                  }
                : next
            }
          >
            {done ? "Reset drill" : running ? "Waiting for testnet…" : label}
          </button>
          <p className="drill-help">
            {done
              ? "Copy the addresses before resetting."
              : "Allow a few minutes. Leaving or reloading discards the temporary keys."}
          </p>
        </div>
        <div className="drill-evidence">
          <h3>On-chain addresses</h3>
          <p>Verify each address on Stellar Expert.</p>
          <AddressRow name="Vault contract" id={addresses.vault} contract />
          <AddressRow name="Registry contract" id={registry} contract />
          {addresses.owner && (
            <AddressRow name="Disposable owner" id={addresses.owner} />
          )}
          {addresses.recipient && (
            <AddressRow name="Recipient" id={addresses.recipient} />
          )}
        </div>
      </div>
      {log.length > 0 && (
        <div className="drill-activity">
          <h3>Drill activity</h3>
          <ol aria-live="polite">
            {log.map(({ message, tx }) => (
              <li key={message}>
                {tx ? (
                  <a
                    href={explorer + "/tx/" + tx}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <span>{message}</span>
                    <strong>View transaction ↗</strong>
                  </a>
                ) : (
                  <span>{message}</span>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
