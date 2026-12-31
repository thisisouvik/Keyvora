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
        <section className="vault-intro">
          <small>Stellar testnet</small>
          <h1>Recovery vault</h1>
          <p>
            Inspect a vault by its owner and contract address. To manage a
            deposit, use Varial in a local session with a sealed backup.
          </p>
          <a className="link" href="#example">
            Verify a paid vault ↗
          </a>
          <details>
            <summary>How recovery works</summary>
            <ol>
              <li>Deploy a vault and deposit test XLM.</li>
              <li>
                Withdraw before freezing, or freeze permanently to test
                recovery.
              </li>
              <li>
                Choose a funded destination and use the original backup to prove
                your claim.
              </li>
            </ol>
            <p>
              Save the contract address to reopen the vault. The connected
              wallet pays each transaction fee.
            </p>
          </details>
          <a className="link" href="/recovery-drill#live">
            Try the disposable drill without a wallet →
          </a>
        </section>
        <Recovery />
      </main>
    </>
  );
}
