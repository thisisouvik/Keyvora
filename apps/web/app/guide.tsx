import { useState } from "react";
import { payout, vaultContract, vaultOwner } from "./recovery/example";
import "./guide.css";

const explorer = "https://stellar.expert/explorer/testnet";
const transaction = `${explorer}/tx/${payout.hash}`;
const ledger = (value: number) => value.toLocaleString("en-US");

export function PaymentSummary() {
  return (
    <section className="payment-summary" aria-label="Recorded testnet payout">
      <div>
        <small>Recorded on Stellar testnet</small>
        <h2>
          1 test XLM <em>paid out</em>
        </h2>
      </div>
      <p>
        The owner sealed the key {payout.freeze - payout.seal} ledgers before
        the freeze. Only the deposit in this vault was covered.
      </p>
      <a className="link" href={transaction} rel="noreferrer" target="_blank">
        View transaction ↗
      </a>
    </section>
  );
}

const milestones = [
  {
    label: "Key sealed",
    actor: "Owner",
    at: payout.seal,
    detail:
      "The registry verified control of the backup key and recorded the ledger. The owner kept the key private.",
  },
  {
    label: "Vault frozen",
    actor: "Operator",
    at: payout.freeze,
    detail:
      "The operator stopped ordinary withdrawals. The seal was already on record, so the owner could submit a claim.",
  },
  {
    label: "Deposit paid",
    actor: "Vault",
    at: payout.ledger,
    detail:
      "The vault accepted a fresh proof for the chosen destination. That account received 1 test XLM. A separate account paid the fee.",
  },
];

function Timeline() {
  const [active, setActive] = useState(0);
  return (
    <figure className="guide-timeline">
      <figcaption>Recorded payout · Stellar testnet</figcaption>
      <p className="timeline-hint">Select a step to see what happened.</p>
      <div className="guide-milestones">
        {milestones.map(({ label, actor, at }, index) => (
          <button
            key={at}
            type="button"
            aria-pressed={active === index}
            aria-controls="milestone-detail"
            onClick={() => setActive(index)}
          >
            <span>{actor}</span>
            <strong>{label}</strong>
            <span>Ledger {ledger(at)}</span>
          </button>
        ))}
      </div>
      <p id="milestone-detail" aria-live="polite">
        <span key={active}>{milestones[active].detail}</span>
      </p>
      <a href="/recovery#example" className="link">
        Check the vault on Stellar →
      </a>
    </figure>
  );
}

const chapters = [
  ["policy", "Why timing matters"],
  ["backup", "Register and seal"],
  ["deposit", "Deposit and freeze"],
  ["claim", "Claim a deposit"],
  ["limits", "When recovery stops"],
  ["start", "Try it yourself"],
];

const exceptions = [
  [
    "What if I never sealed the key?",
    "A pending registration is unfinished. Without a seal from before the freeze, the vault rejects the claim.",
  ],
  [
    "What if I sealed during or after the freeze?",
    "The seal ledger must be strictly earlier. A seal in the same ledger as the freeze is already too late. The deposit stays locked.",
  ],
  [
    "What if I use the wrong key or change the destination?",
    "The vault rejects the proof. Check the fingerprint and the full destination before signing again. A public receipt alone cannot move funds.",
  ],
  [
    "Can I claim a second time?",
    "No. A withdrawal or payment settles the deposit. If confirmation times out, check the transaction and vault state before trying again.",
  ],
  [
    "What if the history is out of date?",
    "Keyvora checks the registry directly. An index can lag or have gaps. If the live check is unavailable, retry later. Missing history alone cannot tell you whether a key exists.",
  ],
  [
    "What if I lose my backup or password?",
    "A sealed key cannot be replaced. Before a freeze, you can still withdraw with your wallet. After a freeze, losing access to the backup can leave the deposit locked indefinitely.",
  ],
];

export function Guide({ registry }: { registry: string }) {
  return (
    <article className="guide">
      <div className="guide-opening">
        <div>
          <small>How it works · Stellar testnet</small>
          <h1>
            What survives <em>a freeze?</em>
          </h1>
          <p>
            Imagine Maya saves a backup key, proves she controls it and deposits
            one test XLM in a vault. The operator suspects a wallet compromise
            and pauses withdrawals.
          </p>
          <p>
            Maya can still claim that deposit. She needs the key she proved she
            held <strong>before the freeze</strong> and a new signature for the
            account she wants to pay.
          </p>
        </div>
        <Timeline />
      </div>
      <div className="guide-body">
        <aside aria-label="Guide contents">
          <small>In this guide</small>
          {chapters.map(([id, label], index) => (
            <a key={id} href={`#${id}`}>
              <span>0{index + 1}</span>
              {label}
            </a>
          ))}
        </aside>
        <div className="guide-chapters">
          <section id="policy">
            <h2>Why does timing matter?</h2>
            <p>
              If two people claim the same deposit, a signature today tells the
              operator who can sign today. The vault also needs to know which
              backup key the owner proved they controlled before the pause.
            </p>
            <p>
              Stellar signers authorize account operations. An operator can
              inspect ledger history for past signer changes. Keyvora gives a
              participating vault a direct way to check when the account proved
              control of a particular backup key.
            </p>
            <p>
              That record is called a <strong>seal</strong>. It cannot establish
              legal identity or tell when a compromise actually began. Recovery
              covers only the participating vault’s deposit. It leaves Maya’s
              wallet, its signers and all other balances unchanged.
            </p>
          </section>
          <section id="backup">
            <h2>How does Maya register her key?</h2>
            <ol>
              <li>
                <strong>Connect.</strong> In the local signing build, Maya
                chooses a funded, disposable Varial testnet account. Sharing her
                public address lets her inspect it.
              </li>
              <li>
                <strong>Save and restore.</strong> She generates a backup key on
                her device, stores the encrypted file and password separately,
                then restores it in a fresh session to check the fingerprint.
              </li>
              <li>
                <strong>Bind.</strong> She reviews the account, contract and fee
                in her wallet and approves the key fingerprint. She can replace
                this pending registration if needed.
              </li>
              <li>
                <strong>Seal.</strong> Her backup key signs a challenge. The
                registry verifies the signature and records the ledger. The seal
                is permanent, so she checks the backup before approving.
              </li>
            </ol>
          </section>
          <section id="deposit">
            <h2>Who can freeze the vault?</h2>
            <p>
              Maya deposits one test XLM in the vault. While it is open, she can
              withdraw normally. Only the designated operator can freeze it. In
              the personal drill you play both roles.
            </p>
            <p>
              Stellar records changes in numbered batches called ledgers. The
              ledger that processes the freeze becomes the cutoff. The operator
              cannot backdate it or undo it in this drill. Ordinary deposits and
              withdrawals stop.
            </p>
          </section>
          <section id="claim">
            <h2>How does the deposit reach Maya?</h2>
            <p>
              She chooses a different funded testnet account, restores the
              backup privately and signs a fresh claim for that destination. A
              fee payer submits the transaction. Paying the fee gives no right
              to redirect it.
            </p>
            <p>
              The vault checks the earlier seal, the proof and whether the
              deposit is still unpaid. Verify the transaction receipt and the
              destination’s balance change. In the recorded run a separate payer
              covered fees, so the destination gained exactly 1 test XLM.
            </p>
            <details>
              <summary>Inspect the proof and contract addresses</summary>
              <p>
                The registry verifies an ML-DSA-65 signature. The vault checks
                the key fingerprint and a new signature bound to this vault,
                deposit, cutoff and destination.
              </p>
              <dl>
                {[
                  ["Registry", registry, "contract"],
                  ["Vault", vaultContract, "contract"],
                  ["Owner and operator", vaultOwner, "account"],
                  ["Recipient", payout.recipient, "account"],
                  ["Payment", payout.hash, "tx"],
                ].map(([label, id, type]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>
                      <a href={`${explorer}/${type}/${id}`}>{id} ↗</a>
                    </dd>
                  </div>
                ))}
              </dl>
            </details>
          </section>
          <section id="limits">
            <h2>When does recovery stop?</h2>
            {exceptions.map(([question, answer]) => (
              <details key={question}>
                <summary>{question}</summary>
                <p>{answer}</p>
              </details>
            ))}
          </section>
          <section id="start">
            <h2>Try it yourself</h2>
            <p>
              <a href="/recovery#example">Explore a paid vault</a> without
              connecting a wallet. The recorded claim and current state are
              labeled separately.
            </p>
            <p>
              <a href="/recovery-drill">Try the recovery drill</a> with
              disposable accounts. An early seal can lead to a real testnet
              payment. Late and missing seals show rejected simulations.
            </p>
            <p>
              <a href="/dashboard">Manage your account</a> to inspect your key.
              Personal signing is restricted to the local build. See{" "}
              <a href="/enroll">enrollment instructions</a> or{" "}
              <a href="/developers">developer docs</a>.
            </p>
          </section>
        </div>
      </div>
    </article>
  );
}
