import { Brand } from "../sections";
import Enrollment from "./form";
import "./style.css";
import { metadataFor } from "../seo";
export const metadata = metadataFor("enroll");
export default function Page() {
  return (
    <>
      <header>
        <Brand />
        <a className="check" href="/dashboard">
          Dashboard
        </a>
      </header>
      <main className="enroll">
        <div>
          <small>Stellar testnet · Local signing only</small>
          <h1>
            Manage your <em>key.</em>
          </h1>
          <p>
            Use a funded, disposable Varial testnet account. New keys require
            one approval to bind and another to seal. You can check an existing
            backup locally.
          </p>
          <p>
            Keep your encrypted backup and password separately. Keyvora cannot
            recover either one. This does not restore your Stellar account.
          </p>
        </div>
        <Enrollment />
      </main>
    </>
  );
}
