import type { Metadata } from "next";
import { pages, type Section } from "./pages";

export const origin = "https://keyvora-preview.souvikmandals10.workers.dev";
const descriptions = {
  recovery:
    "Review a Stellar testnet vault, check the freeze ledger and recover a deposit with a sealed Keyvora backup.",
  dashboard:
    "Check your Stellar testnet key, proof status and transaction history with a connected wallet or public account.",
  "check-account":
    "Look up a public Stellar testnet account and verify its current Keyvora proof-of-possession record.",
  "developers/agents":
    "Connect the Keyvora MCP server to Codex, Claude Code or Cursor and inspect public Stellar testnet accounts.",
  home: "Check a post-quantum key receipt and run a live Stellar testnet vault drill. Compare early, late and missing proofs before a payout.",
  "how-it-works":
    "Follow a Stellar testnet deposit through backup registration, a vault freeze and a payout. See when a signed claim qualifies and why a vault can reject it.",
  "recovery-drill":
    "Verify a recorded payout, try a disposable Stellar testnet vault or inspect your own account. Compare an early, late or missing seal.",
  developers:
    "Integrate Keyvora on Stellar testnet with the TypeScript SDK, HTTP API, CLI monitor and MCP server.",
  faq: "Understand Keyvora testnet enrollment, backup loss, proof timing, registry receipts and the limits of vault recovery.",
  enroll:
    "Enroll a disposable Stellar testnet account in local review using Varial and an encrypted key backup.",
};
export function metadataFor(
  route:
    | Section
    | "recovery"
    | "home"
    | "enroll"
    | "developers/agents"
    | "dashboard",
): Metadata {
  const title =
    route === "home"
      ? "Keyvora · Post-quantum key verification on Stellar testnet"
      : `${route === "recovery" ? "Recovery vault" : route === "dashboard" ? "Dashboard" : route === "enroll" ? "Enroll a key" : route === "developers/agents" ? "Coding agent guide" : pages[route]} · Keyvora · Stellar testnet`;
  const description = descriptions[route];
  const url = route === "home" ? "/" : `/${route}`;
  const images = [
    {
      url: "/share.png",
      width: 1200,
      height: 630,
      alt: "Keyvora · Prove your key on Stellar testnet",
    },
  ];
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: {
      index:
        route !== "enroll" && route !== "dashboard" && route !== "recovery",
      follow: true,
    },
    openGraph: {
      type: "website",
      siteName: "Keyvora",
      title,
      description,
      url,
      images,
    },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
