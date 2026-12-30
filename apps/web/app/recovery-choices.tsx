import "./recovery-choices.css";

const choices = [
  {
    name: "Explore",
    href: "/recovery#example",
    action: "Verify a payout ↗",
    text: "Check a recorded payment against the vault on Stellar. No wallet or transaction required.",
    icon: (
      <>
        <circle cx="13" cy="13" r="9" />
        <path d="m20 20 8 8M9 13l3 3 5-6" />
      </>
    ),
  },
  {
    name: "Try",
    href: "#live",
    action: "Run a disposable drill ↓",
    text: "Choose when to seal a key. Use fresh test accounts and 1 test XLM without connecting a wallet.",
    icon: (
      <>
        <path d="M5 9a13 13 0 1 1-1 12M5 3v7h7" />
        <path d="m14 11 8 5-8 5z" />
      </>
    ),
  },
  {
    name: "Manage",
    href: "/dashboard",
    action: "Open my dashboard →",
    text: "Inspect your own account here. Enroll a key and manage your deposit locally with Varial on testnet.",
    icon: (
      <>
        <path d="M26 10H6a3 3 0 0 1 0-6h17v6M3 7v17a3 3 0 0 0 3 3h20V10" />
        <path d="M29 15h-8a3 3 0 0 0 0 6h8z" />
      </>
    ),
  },
];

export function RecoveryChoices() {
  return (
    <section className="journeys" aria-labelledby="journey-title">
      <small>Recovery drill · Stellar testnet</small>
      <h1 id="journey-title" className="page-title">
        Choose how to <em>start.</em>
      </h1>
      <div className="drill-actions">
        {choices.map(({ name, href, action, text, icon }) => (
          <a key={name} href={href}>
            <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
              {icon}
            </svg>
            <h2>{name}</h2>
            <p>{text}</p>
            <strong>{action}</strong>
          </a>
        ))}
      </div>
      <div className="journey-links">
        <a href="#compare">Compare recorded outcomes ↓</a>
        <a
          href="https://github.com/thisisouvik/Keyvora/blob/main/docs/engineering/browser-enrollment.md#installed-wallet-walkthrough"
          target="_blank"
          rel="noreferrer"
        >
          Local signing instructions ↗
        </a>
      </div>
    </section>
  );
}
