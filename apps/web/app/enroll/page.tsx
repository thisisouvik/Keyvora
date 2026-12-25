import { Brand } from "../sections";
import Enrollment from "./form";
import "./style.css";
export const metadata = { title: "Enroll a key · Keyvora · Stellar testnet" };
export default function Page() {
  return (
    <>
      <header>
        <Brand />
        <a className="check" href="/#account">
          Check account
        </a>
      </header>
      <main className="enroll">
        <div>
          <small>Stellar testnet · Local preview</small>
          <h1>
            Enroll a <em>key.</em>
          </h1>
          <p>
            Use a funded, disposable Varial account. Two wallet approvals bind
            your public fingerprint and seal the proof.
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
