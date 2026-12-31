"use client";
import { useCallback, useEffect, useState } from "react";
import "./links.css";

type Link = { address: string; verified_at: string };
async function request(operation: string, address?: string, signed?: string) {
  const response = await fetch("/api/profile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    body: JSON.stringify({ action: "wallet", operation, address, signed }),
    signal: AbortSignal.timeout(23000),
  });
  if (response.status === 409 && (await response.clone().json()).pending)
    throw Error(
      "Deletion requested. An administrator will finish removing this profile.",
    );
  if (!response.ok)
    throw Error(
      response.status === 422
        ? "Use a funded testnet account whose main key can sign alone."
        : response.status === 409
          ? "This proof expired, was used or the wallet is already linked."
          : response.status === 401
            ? "Session ended. Sign in again."
            : response.status === 429
              ? "Please wait a minute before retrying."
              : "Wallet links unavailable. Refresh to try again.",
    );
  return response.json();
}
export default function WalletLinks() {
  const [links, setLinks] = useState<Link[]>();
  const [address, select] = useState("");
  const [busy, work] = useState(false);
  const [message, say] = useState("");
  const [remove, confirm] = useState("");
  const [local, enable] = useState(false);
  const refresh = useCallback(async () => {
    setLinks((await request("list")).links);
  }, []);
  useEffect(() => {
    if (
      ![
        "http://localhost:3117",
        "https://keyvora-preview.souvikmandals10.workers.dev",
      ].includes(location.origin)
    )
      return;
    enable(true);
    refresh().catch((error) => say(error.message));
    const reset = () => {
      if (document.visibilityState === "visible") location.reload();
    };
    const restored = (event: PageTransitionEvent) => {
      if (event.persisted) reset();
    };
    window.addEventListener("pageshow", restored);
    return () => window.removeEventListener("pageshow", restored);
  }, [refresh]);
  async function run(fn: () => Promise<void>) {
    work(true);
    say("");
    try {
      await fn();
    } catch (e) {
      say(
        e instanceof Error && e.message.length < 110
          ? e.message
          : "Couldn’t confirm that change. Refresh to check.",
      );
    } finally {
      work(false);
    }
  }
  async function sign() {
    const { checkWallet } = await import("../enroll/wallet");
    const { Networks, WebAuth } = await import("@stellar/stellar-sdk");
    const wallet = await import("@stellar/varial-sdk");
    await checkWallet(address);
    const { challenge, signer } = await request("challenge", address);
    try {
      const { tx, clientAccountID } = WebAuth.readChallengeTx(
        challenge,
        signer,
        Networks.TESTNET,
        location.host,
        location.host,
      );
      if (
        clientAccountID !== address ||
        tx.source === address ||
        tx.sequence !== "0" ||
        tx.operations.length !== 2 ||
        tx.operations.some((o) => o.type !== "manageData") ||
        !tx.timeBounds ||
        Number(tx.timeBounds.maxTime) > Date.now() / 1000 + 190
      )
        throw Error();
      await checkWallet(address);
      const result = await wallet.signTransaction(challenge, {
        networkPassphrase: Networks.TESTNET,
        address,
      });
      if (
        result.error ||
        !result.signedTxXdr ||
        result.signerAddress !== address
      )
        throw Error();
      await checkWallet(address);
      await request("verify", address, result.signedTxXdr);
    } catch {
      await request("cancel", address).catch(() => {});
      throw Error(
        "Signature declined, expired or unconfirmed. Refresh the list before trying again.",
      );
    }
    select("");
    await refresh();
    say("Wallet ownership verified.");
  }
  if (!local) return null;
  return (
    <div className="link-manager">
      <h2>Linked wallets</h2>
      <p>
        Stellar testnet only. A link records ownership at signing time. Each
        transaction still needs wallet approval.
      </p>
      {links?.length === 0 && <p>No wallets linked yet.</p>}
      {links?.map((link) => (
        <div className="linked-address" key={link.address}>
          <strong>
            Verified {new Date(link.verified_at).toLocaleDateString()}
          </strong>
          <code>{link.address}</code>
          {remove === link.address ? (
            <>
              <p>Remove this link? Your vaults and keys stay unchanged.</p>
              <button
                disabled={busy}
                type="button"
                onClick={() =>
                  run(async () => {
                    await request("unlink", link.address);
                    confirm("");
                    await refresh();
                    say("Wallet unlinked.");
                  })
                }
              >
                Confirm unlink
              </button>
              <button disabled={busy} type="button" onClick={() => confirm("")}>
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => confirm(link.address)}
            >
              Unlink
            </button>
          )}
        </div>
      ))}
      {address ? (
        <>
          <strong>Connected via Varial</strong>
          <code>{address}</code>
          <p>
            Approve a one-time ownership challenge for {location.host}. No fee
            or on-chain submission.
          </p>
          <button
            type="button"
            disabled={busy}
            className="primary"
            onClick={() => run(sign)}
          >
            Sign and link wallet
          </button>
          <button type="button" disabled={busy} onClick={() => select("")}>
            Cancel
          </button>
        </>
      ) : (
        links && (
          <button
            type="button"
            disabled={busy}
            className="primary"
            onClick={() =>
              run(async () => {
                const { connect } = await import("../enroll/wallet");
                const id = await connect();
                if (links.some((l) => l.address === id))
                  say("This wallet is already linked.");
                else select(id);
              })
            }
          >
            Connect Varial to link
          </button>
        )
      )}
      <button disabled={busy} type="button" onClick={() => run(refresh)}>
        Refresh links
      </button>
      <p role="status">{busy ? "Checking wallet…" : message}</p>
      <details>
        <summary>Account settings</summary>
        {links && (
          <a
            download="keyvora-wallet-links.json"
            href={
              "data:application/json;charset=utf-8," +
              encodeURIComponent(JSON.stringify(links))
            }
          >
            Export wallet links
          </a>
        )}
        <p>
          Unlinking removes the selected address from this profile. It leaves
          your Stellar wallet and deposits unchanged.
        </p>
      </details>
    </div>
  );
}
