import { Brand } from "../sections";
import Profile from "./profile";
import "./profile.css";
export const metadata = {
  title: "Account | Keyvora",
  robots: { index: false, follow: false },
};
export default function Page() {
  return (
    <main className="profile-shell">
      <aside className="profile-art">
        <Brand />
        <div>
          <h2>
            Your wallet
            <br />
            stays yours.
          </h2>
          <p>
            Email gives you access to your profile. Only your wallet can approve
            a transaction.
          </p>
        </div>
      </aside>
      <div className="profile-content">
        <a href="/dashboard" className="profile-back">
          <span aria-hidden="true">←</span> Back to dashboard
        </a>
        <Profile />
      </div>
    </main>
  );
}
