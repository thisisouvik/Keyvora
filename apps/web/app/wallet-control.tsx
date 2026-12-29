"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import "./wallet.css";

const key = "keyvora:wallet:testnet";
const wallets = [
  { id: "varial", name: "Varial" },
  { id: "scopuly", name: "Scopuly" },
  { id: "cactuslink", name: "Cactus Link" },
];
function remember(address: string) {
  try {
    if (address) sessionStorage.setItem(key, address);
    else sessionStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export type WalletState = {
  address: string;
  walletName: string;
  busy: string;
  message: string;
};

export default function WalletControl({
  onOpen,
  onWallet,
  walletTrigger,
  returnFocus,
  dashboard = false,
}: {
  onOpen?: () => void;
  dashboard?: boolean;
  returnFocus?: React.RefObject<HTMLButtonElement | null>;
  walletTrigger?: React.RefObject<HTMLButtonElement | null>;
  onWallet?: (state: WalletState) => void;
}) {
  const [address, setAddress] = useState("");
  const [walletName, setWalletName] = useState("");
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState("");
  const current = useRef("");
  const active = useRef(false);
  const localTrigger = useRef<HTMLButtonElement>(null);
  const trigger = walletTrigger ?? localTrigger;
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    onWallet?.({ address, walletName, busy, message });
  }, [address, walletName, busy, message, onWallet]);

  const run = useCallback(
    async (action: "connect" | "restore" | "disconnect", id = "") => {
      if (active.current) return;
      active.current = true;
      const previous = current.current;
      const leaving = action === "disconnect";
      if (leaving) {
        current.current = "";
        setAddress("");
        remember("");
      }
      setBusy(
        leaving
          ? "Disconnecting…"
          : action === "connect"
            ? "Approve address access in your wallet. Check the sidebar if no popup appears."
            : "Checking wallet…",
      );
      let timer: number | undefined;
      let notice: typeof import("./wallet-session").Notice | undefined;
      try {
        const api = await import("./wallet-session");
        notice = api.Notice;
        const result = await Promise.race([
          leaving
            ? api.disconnect(previous.split("/")[0])
            : action === "connect"
              ? api.request(id)
              : api.restore(previous),
          new Promise<never>((_, reject) => {
            timer = window.setTimeout(
              () =>
                reject(
                  new api.Notice(
                    leaving
                      ? "Disconnected here. Check permissions in your wallet."
                      : "Wallet timed out. Unlock your wallet and retry.",
                  ),
                ),
              action === "connect" ? 90000 : 12000,
            );
          }),
        ]);
        if (result) {
          if (dashboard && action === "connect") setOpen(false);
          current.current = `${result.id}/${result.address}`;
          setWalletName(result.name);
          setAddress(result.address);
          setMessage(
            remember(current.current)
              ? ""
              : "Storage unavailable. Reconnect after reloading.",
          );
        } else setMessage("Wallet disconnected.");
      } catch (error) {
        current.current = "";
        setAddress("");
        remember("");
        setMessage(
          notice && error instanceof notice
            ? error.message
            : leaving
              ? "Disconnected here. Check permissions in your wallet."
              : "Could not verify your wallet. Unlock it and retry.",
        );
      } finally {
        active.current = false;
        window.clearTimeout(timer);
        setBusy("");
      }
    },
    [dashboard],
  );

  useEffect(() => {
    try {
      current.current = sessionStorage.getItem(key) || "";
    } catch {}
    function validate() {
      if (current.current && !document.hidden) void run("restore");
    }
    validate();
    window.addEventListener("focus", validate);
    window.addEventListener("pageshow", validate);
    document.addEventListener("visibilitychange", validate);
    const id = window.setInterval(validate, 15000);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", validate);
      window.removeEventListener("pageshow", validate);
      document.removeEventListener("visibilitychange", validate);
    };
  }, [run]);

  useEffect(() => {
    if (!open) return;
    function outside(event: Event) {
      if (
        event.target instanceof Node &&
        !panel.current?.contains(event.target)
      )
        setOpen(false);
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        (returnFocus?.current ?? trigger.current)?.focus();
      }
    }
    if (dashboard)
      panel.current
        ?.querySelector<HTMLButtonElement>("#wallet-panel button")
        ?.focus();
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open, trigger, dashboard, returnFocus]);

  return (
    <div className="wallet" ref={panel}>
      <button
        type="button"
        ref={trigger}
        className="wallet-toggle"
        aria-expanded={open}
        aria-controls="wallet-panel"
        aria-label={address ? `Connected wallet ${address}` : "Connect wallet"}
        onClick={() => {
          if (!open) {
            onOpen?.();
            if (current.current) void run("restore");
          }
          setOpen(!open);
        }}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          aria-hidden="true"
        >
          <path d="M20 10V7H5a2 2 0 0 1 0-4h12v4M3 5v14a2 2 0 0 0 2 2h15v-5" />
          <rect x="14" y="10" width="8" height="6" rx="2" />
        </svg>
        {address ? (
          <>
            <i />
            {address.slice(0, 4)}…{address.slice(-4)}
          </>
        ) : (
          <span>
            <b>Connect </b>wallet
          </span>
        )}
      </button>
      <section id="wallet-panel" hidden={!open} aria-label="Stellar wallet">
        <small>Stellar testnet · Read only</small>
        <strong>
          {address ? `Connected to ${walletName}` : "Choose a wallet"}
        </strong>
        {address ? (
          <code>{address}</code>
        ) : (
          <p>
            Share your public address to check your key and history. No
            signature or payment required.
          </p>
        )}
        <div role="status">{busy || message}</div>
        {address ? (
          <>
            {!busy && !dashboard && (
              <a
                className="primary"
                href="/dashboard"
                onClick={() => setOpen(false)}
              >
                View dashboard →
              </a>
            )}
            <button
              type="button"
              disabled={!!busy}
              onClick={() => run("disconnect")}
            >
              Disconnect
            </button>
          </>
        ) : (
          <div className="wallet-options">
            {wallets.map(({ id, name }) => (
              <button
                key={id}
                type="button"
                disabled={!!busy}
                onClick={() => run("connect", id)}
              >
                {name} <span aria-hidden="true">→</span>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
