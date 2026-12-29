import { Brand } from "../sections";
import { metadataFor } from "../seo";
import Recovery from "./form";
import "../enroll/style.css";
import "./style.css";

export const metadata = metadataFor("recovery");

export default function Page() {
  return (
    <>
      <header>
        <Brand />
        <a className="check" href="/dashboard">
          Dashboard
        </a>
      </header>
      <main className="enroll recovery">
        <section>
          <small>Stellar testnet · Vault inspection</small>
          <h1>Recovery vault</h1>
          <p>
            Check a vault on Stellar or inspect the example payout. Signing
            requires a local session with a disposable Varial account and a
            sealed backup.
          </p>
          <a className="link" href="#example">
            Verify a paid vault ↗
          </a>
          <ol>
            <li>Deploy a vault and deposit test XLM.</li>
            <li>
              Withdraw before freezing, or freeze permanently to test recovery.
            </li>
            <li>
              Choose a funded destination and use the original backup to prove
              your claim.
            </li>
          </ol>
          <p>
            Only the vault deposit is covered. The wallet pays fees for each
            transaction. Keep the vault address to reopen it later.
          </p>
          <a className="link" href="/recovery-drill#live">
            Try the disposable drill without a wallet →
          </a>
        </section>
        <Recovery />
      </main>
    </>
  );
}
