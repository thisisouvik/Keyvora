"use client";
import NextLink from "next/link";
import Image from "next/image";
import { pages, type Section } from "./pages";
import { useEffect, useRef, useState } from "react";
import WalletControl from "./wallet-control";

export function Brand() {
  return (
    <a className="brand" href="/" aria-label="Keyvora">
      <Image unoptimized src="/keyvora.svg" width={36} height={36} alt="" />
      Keyvora
    </a>
  );
}

export function Navigation({ section }: { section?: Section }) {
  const [open, toggle] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function close() {
      toggle(false);
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        close();
        menu.current?.focus();
      }
    }
    function outside(event: Event) {
      if (event.target instanceof Element && !event.target.closest("header"))
        close();
    }
    document.addEventListener("keydown", handleEscape);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    window.addEventListener("hashchange", close);
    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      window.removeEventListener("hashchange", close);
    };
  }, [open]);
  return (
    <header className="site-header">
      <Brand />
      <WalletControl onOpen={() => toggle(false)} />
      <a
        href="/enroll"
        className="check enroll-link"
        title="Signing is available locally only"
      >
        <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="16" cy="8" r="5.5" />
          <path d="m12 12-9 9m2-2 2 2m1-5 2 2" />
        </svg>
        Enroll a key
      </a>
      <button
        ref={menu}
        className="menu"
        type="button"
        aria-expanded={open}
        aria-controls="nav"
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => toggle(!open)}
      >
        {open ? "×" : "☰"}
      </button>
      <nav id="nav" className={open ? "open" : ""} aria-label="Main">
        <NextLink href="/dashboard" onClick={() => toggle(false)}>
          Dashboard
        </NextLink>
        {Object.entries(pages)
          .filter(([id]) => id !== "faq")
          .map(([id, title]) => (
            <NextLink
              key={id}
              href={`/${id}`}
              aria-current={section === id ? "page" : undefined}
              onClick={() => toggle(false)}
            >
              {title}
            </NextLink>
          ))}
      </nav>
    </header>
  );
}

export function Hero() {
  const [error, setError] = useState(false);
  return (
    <section className="first" aria-labelledby="headline">
      <div className="panorama" />
      <div className="hero-copy">
        <span className="network">
          <i /> Stellar testnet
        </span>
        <h1 id="headline">
          Recover a deposit. <em>After a freeze.</em>
        </h1>
        <p>
          Seal a backup key before a vault freezes withdrawals. Then prove
          control
          <br className="wide" /> of that key to claim your deposit on Stellar
          testnet.
        </p>
        <div className="hero-actions">
          <NextLink className="primary" href="/recovery-drill">
            Try the recovery drill <span>→</span>
          </NextLink>
          <NextLink className="link" href="/recovery#example">
            Verify a payout ↗
          </NextLink>
        </div>
        <form
          className="search"
          onSubmit={(event) => {
            event.preventDefault();
            const address = String(
              new FormData(event.currentTarget).get("account"),
            ).trim();
            if (address && !/^G[A-Z2-7]{55}$/.test(address)) {
              setError(true);
              return;
            }
            location.hash = address ? `account/${address}` : "account";
          }}
        >
          <svg
            width="21"
            height="21"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            aria-hidden="true"
          >
            <circle cx="10" cy="10" r="7" />
            <path d="m15 15 6 6" />
          </svg>
          <input
            name="account"
            aria-label="Stellar public address"
            placeholder="Enter a Stellar address"
            autoComplete="off"
            spellCheck={false}
            onChange={() => setError(false)}
            aria-invalid={error}
            aria-describedby="hero-error"
          />
          <button className="primary" type="submit">
            Check key <span>→</span>
          </button>
        </form>
        <output id="hero-error">
          {error ? "Enter a 56-character public account beginning with G." : ""}
        </output>
        <div className="intro">
          <button
            type="button"
            onClick={() => document.getElementById("how")?.scrollIntoView()}
          >
            How it works
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          <NextLink className="link" href="/developers">
            Developer docs ↗
          </NextLink>
        </div>
      </div>
    </section>
  );
}

const steps = [
  [
    "Bind",
    "A Stellar account approves a fingerprint of its post-quantum public key.",
  ],
  [
    "Prove",
    "The key holder signs a challenge. The registry checks the ML-DSA-65 signature.",
  ],
  [
    "Seal",
    "The registry records the ledger and time. The test vault compares this seal with its recovery cutoff.",
  ],
];

export function How({ standalone = false }: { standalone?: boolean }) {
  const Heading = standalone ? "h1" : "h2";
  return (
    <section id="how" className="second">
      <div className="orbit" aria-hidden="true" />
      <div className="steps">
        <small>How it works</small>
        <Heading className="page-title">
          From key to <em>proof.</em>
        </Heading>
        <ol>
          {steps.map(([title, detail], i) => (
            <li key={title}>
              <span>0{i + 1}</span>
              <div>
                <h3>{title}</h3>
                <p>{detail}</p>
              </div>
            </li>
          ))}
        </ol>
        <NextLink
          href={standalone ? "/recovery-drill" : "#compare"}
          className="primary"
        >
          Compare all three outcomes <span>↓</span>
        </NextLink>
      </div>
    </section>
  );
}

const questions = [
  [
    "What does a seal prove?",
    "A Stellar account approved a key commitment and someone demonstrated control of the matching private key. The seal records when that proof was verified.",
  ],
  [
    "Can Keyvora recover my Stellar account?",
    "No. The test vault demonstrates one recovery policy for assets held in that vault. A seal does not replace a Stellar signer or restore a lost wallet.",
  ],
  [
    "Why does the cutoff matter?",
    "The vault requires evidence that predates the freeze. A new proof created during or after the cutoff cannot qualify. A qualifying account still needs a fresh claim proof.",
  ],
  [
    "Where does the evidence come from?",
    "Account checks read the Stellar testnet registry first. If that read fails, Keyvora can show dated indexed history. The three drill receipts come from a recorded rehearsal.",
  ],
  [
    "Do I need to connect a wallet?",
    "No. Checking a record only takes a public address. Never enter a private key or recovery phrase.",
  ],
];
export function Resources({
  address,
  section,
}: {
  address: string;
  section?: Section;
}) {
  const Heading = section ? "h1" : "h2";
  const [copied, setCopied] = useState("");
  const endpoint = `/api/v1/accounts/${address}/live`;
  return (
    <>
      {!section && (
        <section className="resources" id="developers">
          <div>
            <small>Developers</small>
            <Heading className="page-title">
              Read the <em>registry.</em>
            </Heading>
            <p>
              Check a public account directly against the testnet contract. The
              response includes the ledger and the current record, if one
              exists.
            </p>
            <a
              href={endpoint}
              target="_blank"
              className="link"
              rel="noreferrer"
            >
              Open live response ↗
            </a>
          </div>
          <div className="sample">
            <div>
              <span>HTTP request</span>
              <button
                type="button"
                aria-live="polite"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      location.origin + endpoint,
                    );
                    setCopied("Copied");
                  } catch {
                    setCopied("Copy unavailable");
                  }
                  setTimeout(() => setCopied(""), 1800);
                }}
              >
                {copied || "Copy URL"}
              </button>
            </div>
            <code>
              <b>GET</b> /api/v1/accounts/
              <wbr />
              <span>{address}</span>/live
            </code>
            <p>Example using the early-seal account</p>
          </div>
        </section>
      )}
      {(!section || section === "faq") && (
        <section id="faq" className="resources">
          <div>
            <small>FAQ</small>
            <Heading className="page-title">
              Common <em>questions.</em>
            </Heading>
          </div>
          <div>
            {questions.map(([title, description]) => (
              <details key={title}>
                <summary>{title}</summary>
                <p>{description}</p>
              </details>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
