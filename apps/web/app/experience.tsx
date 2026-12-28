"use client";
import { useEffect, useRef, useState } from "react";
import drill from "../../../evidence/phase4/drill.json";
import { Brand, Navigation, Hero, How, Resources } from "./sections";
import { pages, type Section } from "./pages";
import Scene from "./scene";
import { Events, Example } from "./events";
import { LiveDrill } from "./live-drill";
import { AgentGuide, DeveloperDocs } from "./developers";

type Role = "early" | "missing" | "late";
const roles: Role[] = ["early", "missing", "late"];
const titles = { early: "Early seal", missing: "No seal", late: "Late seal" };
const outcomes = {
  early: "Paid 1 test XLM",
  missing: "No qualifying record",
  late: "After the cutoff",
};
const num = (n: number) => n.toLocaleString("en-US");
const date = (s: string) =>
  new Date(Number(s) * 1000)
    .toISOString()
    .replace("T", " ")
    .replace(".000Z", " UTC");
const explorer = "https://stellar.expert/explorer/testnet/";
type Stamp = { ledger: number; time: string };
type RecordData = {
  commitment: string;
  revision: string;
  details: { bound: Stamp; sealed: Stamp | null };
  transaction?: string;
};
type Data = {
  network: string;
  contract: string;
  address: string;
  ledger?: number;
  indexedThrough?: number;
  lastImport?: string;
  gap?: boolean;
  record: RecordData | null;
};
function Link({
  id,
  label,
  contract = false,
}: {
  id: string;
  label: string;
  contract?: boolean;
}) {
  return (
    <a
      className="link"
      href={explorer + (contract ? "contract/" : "tx/") + id}
      target="_blank"
      rel="noreferrer"
    >
      {label} ↗
    </a>
  );
}
function Copy({ value, label = "Copy" }: { value: string; label?: string }) {
  const [hint, setHint] = useState("");
  useEffect(() => {
    if (hint) {
      const timer = setTimeout(() => setHint(""), 1800);
      return () => clearTimeout(timer);
    }
  }, [hint]);
  return (
    <button
      className="link"
      type="button"
      aria-live="polite"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setHint("Copied");
        } catch {
          setHint("Copy unavailable");
        }
      }}
    >
      {hint || label}
    </button>
  );
}
function Identifier({ label, value }: { label: string; value: string }) {
  return (
    <div className="identifier">
      <div>
        {label} <Copy value={value} />
      </div>
      <code>{value}</code>
    </div>
  );
}
function DrillReceipt({ role }: { role: Role }) {
  const tx = drill.transactions;
  const seal = drill.seals[role];
  return (
    <>
      <small>Recorded drill · Stellar testnet</small>
      <h2 id="title">{titles[role]}</h2>
      <p>
        {outcomes[role]}.{" "}
        {role === "early"
          ? "The vault confirmed the payment at ledger " +
            num(tx.claim.ledger) +
            "."
          : "Simulation rejected at ledger " +
            num(drill.rejected[role].ledger) +
            ". No claim transaction was submitted."}
      </p>
      <dl>
        <dt>Seal ledger</dt>
        <dd>{seal ? num(seal) : "None"}</dd>
        <dt>Cutoff ledger</dt>
        <dd>{num(drill.cutoff)}</dd>
      </dl>
      <Identifier label="Public account" value={drill.accounts[role]} />
      <Identifier label="Recovery vault" value={drill.drill} />
      <div className="links">
        <Link id={drill.drill} contract label="Vault contract" />
        <Link id={tx.freeze.hash} label="Freeze transaction" />
        {role !== "missing" && (
          <Link
            id={role === "early" ? tx.earlyActivate.hash : tx.lateActivate.hash}
            label="Seal transaction"
          />
        )}
        {role === "early" && (
          <Link id={tx.claim.hash} label="Claim transaction" />
        )}
      </div>
      <a className="primary" href={`#account/${drill.accounts[role]}`}>
        Check current record ↗
      </a>
    </>
  );
}

function Lookup({
  address,
  contract,
  standalone = false,
}: {
  address: string;
  contract: string;
  standalone?: boolean;
}) {
  const [value, setValue] = useState(address);
  const [error, setError] = useState("");
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(false);
  const [attempt, retry] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!address) {
      input.current?.focus();
      return;
    }
    if (value.trim() !== address) return;
    if (!/^G[A-Z2-7]{55}$/.test(address)) {
      setError("Enter a 56-character public account beginning with G.");
      return;
    }
    const controller = new AbortController();
    if (attempt > 0) input.current?.blur();
    async function read() {
      setLoading(true);
      setError("");
      setData(null);
      const path = `/api/v1/accounts/${address}`;
      for (const endpoint of [`${path}/live`, path]) {
        try {
          const response = await fetch(endpoint, {
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(endpoint === path ? 10000 : 20000),
            ]),
            cache: "no-store",
          });
          if (controller.signal.aborted) return;
          if (response.status === 400) {
            setError("Invalid Stellar address. Check the account checksum.");
            return;
          }
          if (response.status === 429) {
            setError("Too many checks. Retry in a minute.");
            return;
          }
          if (!response.ok) continue;
          const result: Data = await response.json();
          if (controller.signal.aborted) return;
          if (
            result.address !== address ||
            result.network !== "testnet" ||
            result.contract !== contract
          )
            continue;
          if (endpoint === path ? !result.indexedThrough : !result.ledger)
            continue;
          setData(result);
          return;
        } catch {
          if (controller.signal.aborted) return;
        }
      }
      setError("Verification unavailable. Retry or inspect a recorded drill.");
    }
    read().finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [address, contract, attempt, value]);
  const record = data?.record;
  const seal = record?.details.sealed;
  const current = !!data?.ledger;
  const status = !record
    ? current
      ? "No enrollment found"
      : "Unknown coverage"
    : seal
      ? "Sealed"
      : "Pending";
  return (
    <>
      <small>Stellar testnet · Registry</small>
      {standalone ? (
        <h1 className="page-title">
          Check <em>account.</em>
        </h1>
      ) : (
        <h2 id="title">Check account</h2>
      )}
      <p>
        Look up a public Stellar address to check its post-quantum key record.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const key = value.trim();
          if (!/^G[A-Z2-7]{55}$/.test(key)) {
            setError("Enter a 56-character public account beginning with G.");
            input.current?.focus();
            return;
          }
          if (key === address) retry((n) => n + 1);
          else location.hash = `account/${key}`;
        }}
      >
        <label htmlFor="address">Public account</label>
        <input
          id="address"
          ref={input}
          autoComplete="off"
          spellCheck={false}
          placeholder="G…"
          value={value}
          aria-describedby="message"
          onChange={(e) => {
            setValue(e.target.value);
            setData(null);
            setError("");
            setLoading(false);
          }}
        />
        <button type="submit" className="primary" disabled={loading}>
          {loading
            ? "Checking…"
            : current
              ? "Check again"
              : error || data
                ? "Retry"
                : "Check record"}{" "}
          ↗
        </button>
      </form>
      <output id="message" aria-live="polite" data-live={current}>
        {error ||
          (loading
            ? "Reading Stellar testnet…"
            : data
              ? (current ? "Live testnet · " : "Indexed history · ") + status
              : "")}
      </output>
      {!data && !loading && (
        <button
          type="button"
          className="link"
          onClick={(e) => {
            e.preventDefault();
            if (address === drill.accounts.early) {
              setValue(address);
              retry((n) => n + 1);
            } else location.hash = `account/${drill.accounts.early}`;
          }}
        >
          Use the early-seal account ↗
        </button>
      )}
      {!data && !loading && (
        <a
          className="link"
          href="#account/GAFGILURFATB45YQNU4RCDHJH4QHAIYERLQB3AYYNZRW26WKJVEJRC4M"
        >
          Explore a multi-revision account ↗
        </a>
      )}
      {data && (
        <section className="result">
          <h3>{status}</h3>
          {current ? (
            <p>Verified directly at ledger {num(data.ledger as number)}.</p>
          ) : (
            <p className="warn">
              Live verification unavailable. This history may be stale. Indexed
              through {num(data.indexedThrough as number)}
              {data.lastImport
                ? ` on ${new Date(data.lastImport).toUTCString()}`
                : ""}
              . {data.gap && "Coverage is incomplete."}
            </p>
          )}
          {record && (
            <>
              <p>
                {seal
                  ? "Key possession verified. Each vault sets its own cutoff."
                  : "Account approved. Key possession still needs verification."}
              </p>
              <dl>
                <dt>Revision</dt>
                <dd>{record.revision}</dd>
                <dt>Bound</dt>
                <dd>
                  {num(record.details.bound.ledger)}
                  <br />
                  {date(record.details.bound.time)}
                </dd>
                {seal && (
                  <>
                    <dt>Sealed</dt>
                    <dd>
                      {num(seal.ledger)}
                      <br />
                      {date(seal.time)}
                    </dd>
                  </>
                )}
              </dl>
              <Identifier label="Commitment" value={record.commitment} />
              {record.transaction && (
                <Link id={record.transaction} label="Indexed transaction" />
              )}
            </>
          )}
          <Events address={address} contract={contract} head={data.ledger} />
          <Identifier label="Public account" value={address} />
          <Identifier label="Registry" value={contract} />
          <Link id={contract} contract label="Registry contract" />
        </section>
      )}
    </>
  );
}

export default function Experience({
  contract,
  section,
  agentGuide = false,
}: {
  contract: string;
  section?: Section;
  agentGuide?: boolean;
}) {
  const Heading = section ? "h1" : "h2";
  const [route, setRoute] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const focus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const sync = () => {
      const key = location.hash.slice(1);
      const modal = dialog.current;
      if (!modal) return;
      if (section === "check-account") {
        setRoute(/^account\/[A-Z2-7]{1,56}$/.test(key) ? key : "");
        return;
      }
      if (
        roles.some((role) => key === `receipt/${role}`) ||
        key === "account" ||
        /^account\/[A-Z2-7]{1,56}$/.test(key)
      ) {
        if (!modal.open) {
          focus.current = document.activeElement as HTMLElement;
          modal.showModal();
        }
        setRoute(key);
        modal.scrollTop = 0;
      } else {
        if (modal.open) {
          modal.close();
          focus.current?.focus({ preventScroll: true });
        }
        setRoute("");
      }
    };
    window.addEventListener("hashchange", sync);
    sync();
    return () => window.removeEventListener("hashchange", sync);
  }, [section]);
  function close() {
    // Finish navigation before returning focus, including rapid Escape and reopen.
    location.replace("#overview");
  }
  return (
    <>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <Navigation section={section} />
      <main id="top" className={section ? "subpage" : undefined}>
        <div id="content" tabIndex={-1} />
        {(!section || section === "how-it-works") && (
          <div className="track">
            <div className="stage">
              <Scene covered={!!route} />
              {!section && <Hero />}
              <How standalone={!!section} />
            </div>
          </div>
        )}
        {(!section || section === "recovery-drill") && (
          <section id="compare">
            <small>Recorded recovery drill · Stellar testnet</small>
            <Heading className="page-title">
              Three accounts. <em>One cutoff.</em>
            </Heading>
            <p>
              Only the account sealed before ledger {num(drill.cutoff)}{" "}
              qualified. The vault paid 1 test XLM and rejected the other two
              claims in simulation.
            </p>
            <div className="scale" aria-hidden="true">
              <span>Early · {num(drill.seals.early)}</span>
              <span>Cutoff · {num(drill.cutoff)}</span>
              <span>Late · {num(drill.seals.late)}</span>
            </div>
            {roles.map((role) => (
              <a
                key={role}
                className="row"
                data-outcome={role}
                href={`#receipt/${role}`}
              >
                <strong>{titles[role]}</strong>
                <div>
                  <small>Seal ledger</small>
                  {drill.seals[role] ? num(drill.seals[role]) : "None"}
                </div>
                <div>
                  <small>Cutoff ledger</small>
                  {num(drill.cutoff)}
                </div>
                <div>
                  <small>
                    {role === "early" ? "Confirmed" : "Simulation rejected"}
                  </small>
                  {outcomes[role]}
                </div>
                <span>View receipt ↗</span>
              </a>
            ))}
            {section === "recovery-drill" ? (
              <LiveDrill />
            ) : (
              <a className="primary" href="/recovery-drill#live">
                Run a live drill ↗
              </a>
            )}
            <Example />
          </section>
        )}
        {section === "check-account" && (
          <section className="account-page" aria-label="Account lookup">
            <Lookup
              key={route}
              address={route.slice(8)}
              contract={contract}
              standalone
            />
          </section>
        )}
        {section === "developers" &&
          (agentGuide ? (
            <AgentGuide address={drill.accounts.early} />
          ) : (
            <DeveloperDocs address={drill.accounts.early} />
          ))}
        <Resources section={section} address={drill.accounts.early} />
      </main>
      <footer>
        <div className="footer-grid">
          <div className="footer-about">
            <Brand />
            <p>
              Post-quantum key verification and a recovery drill on Stellar
              testnet.
            </p>
            <a className="primary" href="/check-account">
              Check account <span aria-hidden="true">↗</span>
            </a>
          </div>
          <div>
            <h2>Explore</h2>
            {Object.entries(pages).map(([slug, title]) => (
              <a key={slug} href={`/${slug}`}>
                {title}
              </a>
            ))}
          </div>
          <div>
            <h2>On Stellar</h2>
            <Link contract id={contract} label="Registry contract" />
            <Link contract id={drill.drill} label="Vault contract" />
            <Link
              id={drill.transactions.claim.hash}
              label="Claim transaction"
            />
          </div>
        </div>
        <div className="footer-art" aria-hidden="true">
          Keyvora
        </div>
        <div className="footer-base">
          <span>© 2026 Keyvora</span>
          <span className="network">
            <i />
            Stellar testnet
          </span>
          <a href="#top">
            Back to top <span aria-hidden="true">↑</span>
          </a>
        </div>
      </footer>
      <dialog
        ref={dialog}
        aria-labelledby="title"
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onPointerDown={(e) => {
          if (
            e.target === dialog.current &&
            e.clientX < dialog.current.getBoundingClientRect().left
          )
            close();
        }}
      >
        <button
          type="button"
          aria-label="Close"
          className="close"
          onClick={close}
        >
          ×
        </button>
        {section !== "check-account" &&
          route &&
          (route.startsWith("receipt/") ? (
            <DrillReceipt role={route.slice(8) as Role} />
          ) : (
            <Lookup key={route} address={route.slice(8)} contract={contract} />
          ))}
        {section !== "check-account" && route.includes("/") && (
          <Copy label="Copy receipt link" value={window.location.href} />
        )}
      </dialog>
    </>
  );
}
