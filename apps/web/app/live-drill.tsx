"use client";
import { useEffect, useRef, useState } from "react";
import type { rehearse } from "./live-session";

export function LiveDrill() {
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
        session.current = rehearse(mode, (message, tx) =>
          setLog((items) => [...items, { message, tx }]),
        );
      }
      const step = await session.current.next();
      if (step.done) finish(true);
      else setLabel(step.value);
    } catch {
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
  return (
    <section
      id="live"
      tabIndex={-1}
      className="live-run"
      aria-labelledby="try-title"
    >
      <small>Try · Live Stellar testnet</small>
      <h2 id="try-title">Try your own freeze</h2>
      <p>
        Allow a few minutes. Friendbot funds a disposable account for the
        deposit and network fees. Each step uses Stellar testnet. Your wallet
        stays untouched. Keep this tab open. Reloading or leaving discards the
        keys.
      </p>
      <fieldset disabled={running || log.length > 0}>
        <legend>Key timing</legend>
        {(["early", "late", "missing"] as const).map((value, i) => (
          <label key={value}>
            <input
              type="radio"
              name="timing"
              checked={mode === value}
              onChange={() => choose(value)}
            />
            {["Before freeze", "After freeze", "Skip enrollment"][i]}
          </label>
        ))}
      </fieldset>
      <p>
        {mode === "early"
          ? "Seal first, then freeze and submit a real claim for 1 test XLM."
          : "The vault and deposit are real. The final claim runs in simulation only. No payment is submitted."}
      </p>
      <ol aria-live="polite">
        {log.map(({ message, tx }) => (
          <li key={message}>
            {tx ? (
              <a
                target="_blank"
                rel="noreferrer"
                href={"https://stellar.expert/explorer/testnet/tx/" + tx}
              >
                {message} ↗
              </a>
            ) : (
              message
            )}
          </li>
        ))}
      </ol>
      {done ? (
        <button
          type="button"
          className="primary"
          onClick={() => {
            session.current = null;
            setLog([]);
            finish(false);
            setLabel("Start live drill");
          }}
        >
          Reset drill
        </button>
      ) : (
        <button
          type="button"
          className="primary"
          disabled={running}
          onClick={next}
        >
          {running ? "Waiting for testnet…" : label}
        </button>
      )}
    </section>
  );
}
