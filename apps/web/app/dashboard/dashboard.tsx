"use client";

import { useEffect, useRef, useState } from "react";
import { vaultOwner } from "../recovery/example";
import { retryNotice } from "../retry";
import { Brand } from "../sections";
import WalletControl from "../wallet-control";
import { Balance, NetworkStatus } from "./account";
import { Copy as CopyValue } from "../copy";
import { Events } from "../events";
import { Vaults } from "./vaults";
import { forget } from "../recovery/saved";
import type { WalletState } from "../wallet-control";

type Stamp = { ledger: number; time: string };
type Live = {
  ledger: number;
  record: {
    commitment: string;
    revision: string;
    details: { bound: Stamp; sealed: Stamp | null };
  } | null;
};

const number = (value: number) => value.toLocaleString("en-US");
const explorer = "https://stellar.expert/explorer/testnet";

function Ledger({ label, stamp }: { label: string; stamp: Stamp }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>
        {number(stamp.ledger)}
        <time>{new Date(Number(stamp.time) * 1000).toUTCString()}</time>
      </dd>
    </>
  );
}

type View =
  | "Overview"
  | "Key details"
  | "Activity"
  | "Network status"
  | "Vaults"
  | "Settings";

function Registry({
  view,
  address,
  contract,
  walletName,
  example,
}: {
  view: View;
  address: string;
  contract: string;
  walletName?: string;
  example: boolean;
}) {
  const [local, setLocal] = useState(false);
  useEffect(() => {
    setLocal(
      window.isSecureContext &&
        ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname),
    );
  }, []);
  const [live, setLive] = useState<Live>();
  const [checked, setChecked] = useState<{ at: string; ledger: number }>();
  const [notice, say] = useState("");
  const [error, setError] = useState("");
  const [attempt, refresh] = useState(0);
  useEffect(() => {
    function resume(event: PageTransitionEvent | StorageEvent) {
      if (
        event instanceof StorageEvent
          ? (event.key === "keyvora:observed:testnet:" + address &&
              !!event.newValue) ||
            (event.newValue === null &&
              (event.key === "keyvora:testnet:" + address ||
                event.key === "keyvora:recovery:testnet:" + address))
          : event.persisted
      ) {
        setLive(undefined);
        setError("");
        refresh((n) => n + 1);
      }
    }
    window.addEventListener("pageshow", resume);
    window.addEventListener("storage", resume);
    return () => {
      window.removeEventListener("pageshow", resume);
      window.removeEventListener("storage", resume);
    };
  }, [address]);
  useEffect(() => {
    const controller = new AbortController();
    async function read() {
      const response = await fetch(`/api/v1/accounts/${address}/live`, {
        cache: "no-store",
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(attempt ? 25000 : 20000),
        ]),
      });
      if (response.status === 400) {
        if (controller.signal.aborted) return;
        setError("Invalid Stellar address. Check the account checksum.");
        return;
      }
      if (response.status === 429) {
        if (!controller.signal.aborted) setError(retryNotice(response));
        return;
      }
      if (!response.ok) throw Error();
      const data = await response.json();
      if (
        data.network !== "testnet" ||
        data.contract !== contract ||
        data.address !== address ||
        !Number.isSafeInteger(data.ledger) ||
        data.ledger < 1 ||
        data.record === undefined
      )
        throw Error();
      if (!controller.signal.aborted) {
        setLive(data);
        setChecked({ at: new Date().toUTCString(), ledger: data.ledger });
      }
    }
    read().catch(() => {
      if (!controller.signal.aborted)
        setError("Live registry unavailable. Retry to check the current key.");
    });
    return () => controller.abort();
  }, [address, contract, attempt]);

  const record = live?.record;
  const seal = record?.details.sealed;
  const status = !live
    ? error
      ? "Unavailable"
      : "Checking…"
    : !record
      ? "No enrollment found"
      : seal
        ? "Sealed"
        : "Pending";
  return (
    <div className="dash-grid" data-view={view}>
      <div className="dash-card overview">
        <Balance key={attempt} address={address} />
        <section aria-label="Current key">
          <div className="dash-actions">
            <small>Key status</small>
            <button
              className="link"
              type="button"
              disabled={!live && !error}
              onClick={() => {
                setLive(undefined);
                setError("");
                refresh((n) => n + 1);
              }}
            >
              {error ? "Retry" : "Refresh"}
            </button>
          </div>
          <div role="status">
            <h2 data-state={seal ? "sealed" : record ? "pending" : undefined}>
              {status}
            </h2>
            {live && <p>Live testnet · Ledger {number(live.ledger)}</p>}
            {checked && (
              <p>
                Last successful registry check
                <br />
                {checked.at}
                {!live && " · Ledger " + number(checked.ledger)}
              </p>
            )}
            {error && <p className="warn">{error}</p>}
          </div>
        </section>
        <section className="dash-next">
          <small>Next action</small>
          {example ? (
            <>
              <p>
                This is the public owner of the recorded payout. Personal
                actions are off in this view.
              </p>
              <a className="link" href="/recovery#example">
                Verify the recorded payout →
              </a>
            </>
          ) : live ? (
            <>
              {seal ? (
                <p>
                  Key sealed. Backup access is unknown until you restore the
                  file and compare its fingerprint.
                </p>
              ) : record ? (
                <p>Restore your encrypted backup to seal this binding.</p>
              ) : (
                <p>
                  Bind a key and save its encrypted backup before sealing your
                  proof.
                </p>
              )}
              {walletName === "Varial" && local ? (
                <a className="link" href={`/enroll#account/${address}`}>
                  {seal
                    ? "Verify backup"
                    : record
                      ? "Resume or replace binding"
                      : "Enroll a key"}{" "}
                  →
                </a>
              ) : seal ? (
                <a
                  className="link"
                  href={
                    address === vaultOwner ? "/recovery#example" : "/recovery"
                  }
                >
                  Open recovery vault →
                </a>
              ) : (
                <p>
                  {local
                    ? "Connect Varial to manage this key."
                    : "Enrollment is available in local review."}
                </p>
              )}
            </>
          ) : (
            <p>Check the registry to see your next action.</p>
          )}
        </section>
      </div>
      {view === "Settings" && !example && (
        <section className="dash-card vault-list">
          <h2>Saved vault addresses</h2>
          <p>
            This browser remembers up to five manually checked addresses for
            this account. Clearing them leaves your backup, wallet and on-chain
            deposits intact. Indexed vaults will still appear.
          </p>
          <button
            type="button"
            className="link"
            onClick={() =>
              say(
                forget(address)
                  ? "Saved addresses cleared."
                  : "Browser storage unavailable.",
              )
            }
          >
            Clear saved addresses
          </button>
          <p role="status">{notice}</p>
        </section>
      )}
      {!example && view === "Vaults" && !seal && (
        <p className="dash-card vault-list">
          {live
            ? "A sealed key is required for vault discovery."
            : "Waiting for a successful registry check."}
        </p>
      )}
      {!example &&
        seal &&
        (view === "Overview" || view === "Vaults" || view === "Activity") && (
          <Vaults
            key={attempt}
            owner={address}
            seal={seal.ledger}
            activity={view === "Activity"}
            manage={local && walletName === "Varial"}
          />
        )}
      <section
        className="dash-card proof"
        hidden={view !== "Overview" && view !== "Key details"}
      >
        <div className="dash-actions">
          <h2>Key details</h2>
          {record && (
            <span className="key-revision">Revision {record.revision}</span>
          )}
        </div>
        {record ? (
          <>
            <dl>
              <dt className="revision-entry">Revision</dt>
              <dd className="revision-entry">{record.revision}</dd>
              <Ledger label="Key bound" stamp={record.details.bound} />
              {seal && <Ledger label="Proof sealed" stamp={seal} />}
            </dl>
            <div className="key-fingerprint">
              <div className="dash-actions">
                <small>Backup fingerprint</small>
                <CopyValue label="Copy fingerprint" value={record.commitment} />
              </div>
              <code>{record.commitment}</code>
            </div>
            <p className="key-hint">
              {seal
                ? "Restore the backup to confirm you still have access."
                : "The key is bound. Restore the backup to finish sealing."}
            </p>
            {!example && seal && walletName === "Varial" && local && (
              <a className="link" href="/recovery">
                Open recovery vault →
              </a>
            )}
          </>
        ) : (
          <p>
            {live
              ? "This address has no registered key on Stellar testnet."
              : "Refresh to check the registry."}
          </p>
        )}
      </section>
      <div
        className="dash-card activity"
        hidden={view !== "Overview" && view !== "Activity"}
      >
        <Events
          key={attempt}
          dashboard
          address={address}
          contract={contract}
          head={live?.ledger}
          milestones={record?.details}
        />
        <a
          className="link"
          href={`${explorer}/contract/${contract}`}
          target="_blank"
          rel="noreferrer"
        >
          Registry contract ↗
        </a>
      </div>
    </div>
  );
}

export default function Dashboard({ contract }: { contract: string }) {
  const picker = useRef<HTMLButtonElement>(null);
  const connect = useRef<HTMLButtonElement>(null);
  const [wallet, setWallet] = useState<WalletState>();
  const [publicAddress, setPublicAddress] = useState("");
  const [example, setExample] = useState(false);
  const address = example ? vaultOwner : wallet?.address || publicAddress;
  const [view, setView] = useState<View>("Overview");
  const [menu, setMenu] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const views: View[] = [
    "Overview",
    "Vaults",
    "Key details",
    "Activity",
    "Settings",
    "Network status",
  ];
  const current = !address && view !== "Network status" ? "Overview" : view;

  function navigate(next: View) {
    setView(next);
    setMenu(false);
    heading.current?.focus();
    window.scrollTo(0, 0);
  }

  useEffect(() => {
    function syncExample() {
      setExample(location.hash === "#example");
      setView("Overview");
      setMenu(false);
    }
    syncExample();
    window.addEventListener("hashchange", syncExample);
    return () => window.removeEventListener("hashchange", syncExample);
  }, []);

  useEffect(() => {
    if (wallet?.address) {
      setPublicAddress("");
      if (example) return;
      setView("Overview");
      setMenu(false);
    }
  }, [wallet?.address, example]);

  return (
    <div className="workspace">
      <aside
        className="sidebar"
        onKeyDown={(event) => {
          if (
            event.key === "Escape" &&
            menu &&
            !(
              event.target instanceof Element && event.target.closest(".wallet")
            )
          ) {
            setMenu(false);
            menuButton.current?.focus();
          }
        }}
      >
        <div className="sidebar-top">
          <Brand />
          <button
            className="sidebar-toggle"
            type="button"
            ref={menuButton}
            aria-expanded={menu}
            aria-controls="dashboard-links"
            onClick={() => setMenu(!menu)}
          >
            {menu ? "Close" : "Menu"}
          </button>
        </div>
        <nav
          id="dashboard-links"
          aria-label="Dashboard"
          className={menu ? "expanded" : ""}
        >
          <div className="sidebar-group">
            {views.map((item) => (
              <button
                key={item}
                type="button"
                aria-current={current === item ? "page" : undefined}
                disabled={
                  (!address &&
                    item !== "Network status" &&
                    item !== "Overview") ||
                  (example && (item === "Vaults" || item === "Settings"))
                }
                onClick={() => navigate(item)}
              >
                {item}
              </button>
            ))}
          </div>
          <div className="sidebar-group">
            {!example && (
              <a href="/profile">
                Email account <span aria-hidden="true">↗</span>
              </a>
            )}
            <a href={example ? "/recovery#example" : "/recovery"}>
              Recovery vault <span aria-hidden="true">↗</span>
            </a>
            <a href="/recovery-drill#live">
              Recovery drill <span aria-hidden="true">↗</span>
            </a>
            <a href="/developers">
              Developer docs <span aria-hidden="true">↗</span>
            </a>
            <a href="/how-it-works">
              How it works <span aria-hidden="true">↗</span>
            </a>
          </div>
        </nav>
        <div className="sidebar-wallet" data-connected={!!wallet?.address}>
          <WalletControl
            onWallet={setWallet}
            walletTrigger={picker}
            returnFocus={connect}
            dashboard
          />
        </div>
      </aside>
      <main className="dashboard">
        <div className="dash-heading">
          <h1 ref={heading} tabIndex={-1}>
            {current}
          </h1>
          <span className="network">
            <i />
            Stellar testnet · Read only
          </span>
        </div>
        {current === "Network status" ? (
          <NetworkStatus detailed />
        ) : address ? (
          <>
            <div className="dash-account">
              <div>
                <h2>
                  {example
                    ? "Public example · Read only"
                    : wallet?.address
                      ? `Connected via ${wallet.walletName}`
                      : "Public account · Wallet disconnected"}
                </h2>
                <code>{address}</code>
              </div>
              <div className="dash-actions">
                <CopyValue label="Copy address" value={address} />
                <a
                  className="link"
                  href={`${explorer}/account/${address}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Stellar Expert ↗
                </a>
                {example ? (
                  <a className="link" href="/dashboard">
                    {wallet?.address
                      ? "Return to my wallet"
                      : "Open my dashboard"}{" "}
                    →
                  </a>
                ) : (
                  !wallet?.address && (
                    <button
                      type="button"
                      className="link"
                      onClick={() => {
                        setPublicAddress("");
                        navigate("Overview");
                      }}
                    >
                      Change account
                    </button>
                  )
                )}
              </div>
            </div>
            <Registry
              view={current}
              key={example ? "example" : address}
              address={address}
              contract={contract}
              example={example}
              walletName={
                !example && wallet?.address ? wallet.walletName : undefined
              }
            />
          </>
        ) : (
          <div className="dash-welcome">
            <section className="dash-card dash-start">
              <h2>Connect your wallet</h2>
              <p>
                Check your testnet balance, key status and registry
                transactions. Approve public address access in your wallet.
              </p>
              <button
                ref={connect}
                className="primary"
                type="button"
                disabled={!!wallet?.busy}
                onClick={() => {
                  const trigger = picker.current;
                  setMenu(false);
                  if (trigger?.getAttribute("aria-expanded") === "false")
                    trigger.click();
                }}
              >
                Choose a wallet
              </button>
              <p role="status">{wallet?.busy || wallet?.message}</p>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  const value = new FormData(event.currentTarget).get(
                    "address",
                  );
                  if (typeof value === "string") {
                    setPublicAddress(value.trim());
                    navigate("Overview");
                  }
                }}
              >
                <label htmlFor="public-address">
                  Or inspect a public account
                </label>
                <input
                  id="public-address"
                  name="address"
                  placeholder="Stellar address beginning with G"
                  required
                  pattern="G[A-Z2-7]{55}"
                  autoComplete="off"
                  spellCheck={false}
                />
                <button
                  className="link"
                  type="submit"
                  disabled={!!wallet?.busy}
                >
                  View public account →
                </button>
              </form>
            </section>
            <section className="dash-card guide">
              <h2>How to use Keyvora</h2>
              <ol>
                <li>
                  <strong>Check your account</strong>
                  <p>
                    Connect a testnet wallet or paste a public address. A funded
                    account can enroll locally with Varial.
                  </p>
                </li>
                <li>
                  <strong>Verify your key</strong>
                  <p>
                    Check whether the key is bound or sealed. Compare the
                    commitment and ledger with the transaction on Stellar
                    Expert.
                  </p>
                </li>
                <li>
                  <strong>Test recovery</strong>
                  <p>
                    Run the drill with disposable accounts to see how the seal
                    timing affects a vault claim.
                  </p>
                  <a className="link" href="/recovery-drill#live">
                    Start recovery drill →
                  </a>
                </li>
              </ol>
            </section>
            <NetworkStatus />
          </div>
        )}
      </main>
    </div>
  );
}
