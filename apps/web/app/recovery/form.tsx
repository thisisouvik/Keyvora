"use client";

import { useEffect, useRef, useState } from "react";
import { StrKey, type Transaction } from "@stellar/stellar-sdk";
import { RegistryClient, hex } from "@keyvora/sdk/registry";
import { authorize, checkWallet, Notice } from "../enroll/wallet";
import { fileSize } from "../enroll/backup";
import { Inspection } from "./inspection";
import { Copy } from "../copy";
import { remember } from "./saved";
import {
  inspectVault,
  prepareVault,
  RecoveryNotice,
  verifyReceipt,
  type Action,
  type Claim,
  type Vault,
} from "./vault";

const client = new RegistryClient();
const explorer = "https://stellar.expert/explorer/testnet";
const labels = {
  deploy: "Deploy vault",
  deposit: "Deposit 1 test XLM",
  freeze: "Freeze vault",
  withdraw: "Withdraw to owner",
  claim: "Claim 1 test XLM",
};
type Review = { action: Action; tx: Transaction; destination?: string };
type Pending = {
  action: Action;
  hash: string;
  expiry: number;
  id: string;
  owner: string;
  destination?: string;
};
const receiptKey = (payer: string) => `keyvora:recovery:testnet:${payer}`;

function currentPayer() {
  const value = sessionStorage.getItem("keyvora:wallet:testnet")?.split("/");
  return value?.[0] === "varial" && StrKey.isValidEd25519PublicKey(value[1])
    ? value[1]
    : "";
}

export default function Recovery() {
  const [local, setLocal] = useState(false);
  const [example, setExample] = useState(false);
  const [payer, setPayer] = useState("");
  const [vault, setVault] = useState<Vault | null>(null);
  const [review, setReview] = useState<Review>();
  const [pending, setPending] = useState<Pending>();
  const [message, say] = useState("");
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState("");
  const lock = useRef(false);

  useEffect(() => {
    const enabled =
      window.isSecureContext &&
      ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
    setLocal(enabled);
    const update = () => setExample(location.hash === "#example");
    update();
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);

  useEffect(() => {
    const enabled = local;
    if (!enabled) return;
    try {
      const account = currentPayer();
      setPayer(account);
      if (!account) return;
      const saved = localStorage.getItem(receiptKey(account));
      if (saved) {
        const item = JSON.parse(saved);
        if (
          !Object.hasOwn(labels, item.action) ||
          !/^[0-9a-f]{64}$/.test(item.hash) ||
          !Number.isSafeInteger(item.expiry) ||
          !StrKey.isValidEd25519PublicKey(item.owner) ||
          (item.action !== "deploy" && !StrKey.isValidContract(item.id)) ||
          (item.action === "claim" &&
            !StrKey.isValidEd25519PublicKey(item.destination))
        )
          throw Error("Invalid receipt");
        setPending(item);
      }
    } catch {
      setPayer("");
      say("Browser storage is unavailable. Reconnect before continuing.");
    }
  }, [local]);

  async function run(task: () => Promise<void>) {
    if (lock.current || !local) return;
    lock.current = true;
    setBusy(true);
    say("Checking Stellar testnet…");
    try {
      await task();
    } catch (error) {
      say(
        error instanceof Notice || error instanceof RecoveryNotice
          ? error.message
          : "Could not verify testnet state. Check connectivity and any submitted transaction before retrying.",
      );
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }

  async function checkPayer() {
    if (!payer || payer !== currentPayer())
      throw new Notice("Reconnect Varial from the dashboard.");
    await checkWallet(payer);
  }

  async function open(owner: string, id: string) {
    if (!StrKey.isValidEd25519PublicKey(owner))
      throw new Notice("Enter the original vault owner's public address.");
    const result = await inspectVault(client, owner, id);
    remember(owner, id);
    setVault(result);
    setReceipt("");
    say("Vault verified directly on Stellar testnet.");
  }

  async function prepare(action: Action, form?: HTMLFormElement) {
    await checkPayer();
    if (action !== "claim" && vault && vault.owner !== payer)
      throw new Notice("Connect the vault owner for this action.");
    let claim: Claim | undefined;
    if (form) {
      const data = new FormData(form);
      form.reset();
      const file = data.get("backup");
      if (!(file instanceof File) || file.size !== fileSize)
        throw new Notice("Select a Keyvora backup file.");
      claim = {
        file: new Uint8Array(await file.arrayBuffer()),
        password: String(data.get("password")),
        destination: String(data.get("destination")).trim(),
        payer,
      };
    }
    const tx = await prepareVault(
      client,
      vault?.owner ?? payer,
      action,
      vault,
      claim,
    );
    if (tx.source !== payer) throw new Notice("Unexpected fee payer.");
    setReview({ action, tx, destination: claim?.destination });
    say("Review the transaction before opening Varial.");
  }

  async function reconcile(item: Pending) {
    await client.checkDeployment();
    const result = await client.server.getTransaction(item.hash);
    if (
      result.status === "NOT_FOUND" &&
      result.latestLedgerCloseTime <= item.expiry
    ) {
      say(
        "Confirmation pending. Check again before submitting another transaction.",
      );
      return;
    }
    if (result.status !== "SUCCESS") {
      localStorage.removeItem(receiptKey(payer));
      setPending(undefined);
      say(
        "Transaction failed or expired. Reopen the vault to check its current state.",
      );
      setVault(null);
      return;
    }
    const next = await verifyReceipt(
      client,
      item.owner,
      item.action,
      { hash: item.hash, ledger: result.ledger },
      item.id,
      item.destination,
    );
    localStorage.removeItem(receiptKey(payer));
    setPending(undefined);
    setReceipt(item.hash);
    remember(item.owner, next.id);
    setVault(next);
    say(
      `Confirmed on Stellar testnet at ledger ${result.ledger.toLocaleString("en-US")}.`,
    );
  }

  async function submit(item: Review) {
    setReview(undefined);
    await navigator.locks.request(
      receiptKey(payer),
      { ifAvailable: true },
      async (held) => {
        if (!held || localStorage.getItem(receiptKey(payer)))
          throw new Notice(
            "A transaction may be pending. Reload to check its status.",
          );
        await checkPayer();
        say("Review the transaction and fee in Varial.");
        const signed = await authorize(payer, item.tx);
        await checkPayer();
        const expiry = Number(signed.timeBounds?.maxTime);
        if (!Number.isSafeInteger(expiry) || expiry <= Date.now() / 1000)
          throw new Notice(
            "The review expired. Prepare the transaction again.",
          );
        const saved = {
          action: item.action,
          hash: hex(signed.hash()),
          expiry,
          id: vault?.id ?? "",
          owner: vault?.owner ?? payer,
          destination: item.destination,
        };
        localStorage.setItem(receiptKey(payer), JSON.stringify(saved));
        setPending(saved);
        setReceipt("");
        say("Waiting for ledger confirmation…");
        await client.submit(signed);
        await reconcile(saved);
      },
    );
  }

  const actionButton = (action: Action) => (
    <button
      type="button"
      className={action === "withdraw" ? "link" : "primary"}
      onClick={() => run(() => prepare(action))}
    >
      {labels[action]}
    </button>
  );
  if (!local || example)
    return (
      <Inspection
        key={example ? "example" : "lookup"}
        example={example}
        local={local}
      />
    );
  const available = vault?.owner === payer;
  return (
    <div className="enroll-card vault-workspace" data-open={!!vault}>
      <section className="vault-summary" aria-label="Vault details">
        <small>Stellar testnet · Local signing</small>
        <h1>Recovery vault</h1>
        {vault && (
          <section aria-label="Vault status">
            <div className="vault-state">
              <h2>
                {vault.paidTo
                  ? "Paid"
                  : vault.cutoff
                    ? "Frozen"
                    : vault.deposited
                      ? "Deposit confirmed"
                      : "Ready for deposit"}
              </h2>
              <strong>{vault.deposited ? "1 test XLM" : "No deposit"}</strong>
            </div>
          </section>
        )}
      </section>
      {vault && (
        <section
          className="vault-summary vault-information"
          aria-label="Ledger and contract details"
        >
          <dl>
            <dt>Seal ledger</dt>
            <dd>{vault.seal.toLocaleString("en-US")}</dd>
            <dt>Freeze ledger</dt>
            <dd>{vault.cutoff?.toLocaleString("en-US") ?? "Open"}</dd>
          </dl>
          {vault.cutoff && !vault.paidTo && vault.seal < vault.cutoff && (
            <p className="vault-qualified">
              The key was sealed before the freeze. Use the matching backup to
              prove ownership.
            </p>
          )}
          <p className="vault-contract">
            Vault contract<code>{vault.id}</code>
          </p>
          <div className="vault-actions">
            <Copy label="Copy vault address" value={vault.id} />
            <a
              className="link"
              href={explorer + "/contract/" + vault.id}
              target="_blank"
              rel="noreferrer"
            >
              Verify contract ↗
            </a>
          </div>
          <details className="vault-identifiers">
            <summary>Owner and fee payer</summary>
            <p>
              Original owner<code>{vault.owner}</code>
            </p>
            {payer && (
              <p>
                Varial fee payer<code>{payer}</code>
              </p>
            )}
          </details>
          {vault.paidTo && (
            <p>
              Paid to<code>{vault.paidTo}</code>
            </p>
          )}
        </section>
      )}
      <div className="vault-operation">
        {payer && !vault && (
          <p>
            Varial fee payer<code>{payer}</code>
          </p>
        )}
        <output aria-live="polite">{message}</output>
        <fieldset disabled={busy}>
          {pending ? (
            <>
              <h2>Check confirmation</h2>
              <button
                type="button"
                className="primary"
                onClick={() => run(() => reconcile(pending))}
              >
                Check transaction
              </button>
            </>
          ) : review ? (
            <form
              className="review"
              onSubmit={(event) => {
                event.preventDefault();
                run(() => submit(review));
              }}
            >
              <h2>{labels[review.action]}</h2>
              <p>
                Fee payer<code>{payer}</code>
              </p>
              {vault && (
                <p>
                  Vault contract<code>{vault.id}</code>
                </p>
              )}
              {review.destination && (
                <p>
                  Destination<code>{review.destination}</code>
                </p>
              )}
              {review.action === "freeze" && (
                <p>
                  Freezing is permanent. You will need the matching backup to
                  claim this deposit.
                </p>
              )}
              <p>Maximum fee {review.tx.fee} stroops</p>
              <label>
                <input type="checkbox" required /> I reviewed the account,
                action and fee.
              </label>
              <button type="submit" className="primary">
                Approve in Varial
              </button>
              <button
                type="button"
                className="link"
                onClick={() => {
                  setReview(undefined);
                  say("Review cancelled.");
                }}
              >
                Cancel
              </button>
            </form>
          ) : !vault ? (
            <>
              <h2>Start or reopen a vault</h2>
              {payer ? (
                actionButton("deploy")
              ) : (
                <a className="primary" href="/dashboard">
                  Connect Varial on the dashboard
                </a>
              )}
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  const data = new FormData(event.currentTarget);
                  run(() =>
                    open(
                      String(data.get("owner")).trim(),
                      String(data.get("vault")).trim(),
                    ),
                  );
                }}
              >
                <label>
                  Original owner
                  <input
                    name="owner"
                    defaultValue={payer}
                    autoComplete="off"
                    spellCheck={false}
                    required
                  />
                </label>
                <label>
                  Vault contract address
                  <input
                    name="vault"
                    autoComplete="off"
                    spellCheck={false}
                    required
                  />
                </label>
                <button type="submit" className="link">
                  Inspect vault
                </button>
              </form>
            </>
          ) : (
            <>
              {!vault.paidTo && !payer && (
                <a className="link" href="/dashboard">
                  Connect Varial to continue
                </a>
              )}
              {!vault.paidTo && payer && !vault.cutoff && !available && (
                <p>Connect the original owner to manage an open vault.</p>
              )}
              {!vault.paidTo &&
                available &&
                !vault.cutoff &&
                (!vault.deposited ? (
                  actionButton("deposit")
                ) : (
                  <>
                    {actionButton("freeze")} {actionButton("withdraw")}
                  </>
                ))}
              {!vault.paidTo &&
                vault.cutoff &&
                (vault.seal >= vault.cutoff ? (
                  <p>The seal came too late for this vault.</p>
                ) : (
                  payer && (
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        const form = event.currentTarget;
                        run(() => prepare("claim", form));
                      }}
                    >
                      <h2>Claim 1 test XLM</h2>
                      <p>
                        Use the original owner’s backup. Varial pays the fee
                        from the connected account.
                      </p>
                      <label>
                        Funded destination
                        <input
                          name="destination"
                          placeholder="G... testnet address"
                          maxLength={56}
                          required
                          autoComplete="off"
                          spellCheck={false}
                        />
                      </label>
                      <label>
                        Encrypted backup
                        <input
                          type="file"
                          name="backup"
                          accept=".kvbackup"
                          required
                        />
                      </label>
                      <label>
                        Backup password
                        <input
                          type="password"
                          name="password"
                          required
                          autoComplete="off"
                        />
                      </label>
                      <button type="submit" className="primary">
                        Review claim
                      </button>
                    </form>
                  )
                ))}
              <div className="vault-actions">
                <button
                  type="button"
                  className="link"
                  onClick={() => run(() => open(vault.owner, vault.id))}
                >
                  Refresh vault
                </button>
                <button
                  type="button"
                  className="link"
                  onClick={() => {
                    setVault(null);
                    setReceipt("");
                    say("");
                  }}
                >
                  Change vault
                </button>
              </div>
            </>
          )}
        </fieldset>
        {(pending || receipt) && (
          <a
            href={`${explorer}/tx/${pending?.hash ?? receipt}`}
            target="_blank"
            rel="noreferrer"
          >
            View transaction on Stellar Expert ↗
          </a>
        )}
      </div>
    </div>
  );
}
