# 13 · Hackathon and funding strategy

[Review index](../README.md) / External milestones · 24 December 2026

## Stellar Hacks Full Orbit

The [organizer page](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail) and [official rules](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules) are authoritative. They were not directly accessible during research. [Rise In](https://www.risein.com/programs/stellar-hacks-full-orbit), [Hackathon Radar](https://www.hackathonradar.com/database/hackathon/stellar-hacks-full-orbit-2026) and [DevGrants Daily](https://devgrantsdaily.com/items/2026-12-11-stellar-hacks-full-orbit/) support the following planning assumptions. Recheck eligibility, allowed work dates, submission clock and payout requirements before entering.

- Reported close is December 29, 2026 at 20:00 UTC, equivalent to December 30 at 01:30 IST.
- Reported prize pool is USD 10,000 in XLM across ten projects.
- Plan for a public source repository, clear setup steps, testnet evidence, disclosure of simulated steps and a short optional walkthrough. Distinguish prior work from eligible work.

| Reported judging category | Evidence to provide | Common failure |
|---|---|---|
| Working product · 30 | Reproducible run, contract IDs, confirmed receipts and balance changes | Video that cannot be independently reproduced |
| Innovation · 25 | Show proof verification and a separate vault using historical evidence | Unsupported novelty claims |
| Market fit · 25 | One concrete issuer policy and direct user feedback with permission | Treating a future threat as current customer demand |
| Code quality · 20 | Reproducible versions, failure tests, threat model and clear boundaries | Missing negative cases or secrets in examples |

**Assessment** · The strongest competitive feature is a working consumer of a verified seal. The largest commercial uncertainty is whether a second team needs this evidence. A top-ten probability cannot be estimated from the available submissions.

## Instaward proposal

The [Instaward rules](https://github.com/stellar/scf-handbook/blob/main/scf-awards/instawards/official-rules.md) describe chapter-led access, demonstrated engagement and independent SDF approval. Multiple distinct sprints may qualify up to a combined USD 15,000 in XLM, subject to current program rules. Winning the hackathon does not establish eligibility.

**Working request** · Up to USD 5,000 equivalent for a 30-day integration sprint, pending chapter guidance and an itemized estimate. Exclude already completed or compensated work.

| Week | New deliverable | Evidence |
|---|---|---|
| 1 | Versioned SDK extracted from the demo and independently runnable examples | Clean install and repeatable fixtures |
| 2 | Wallet integration component with clear recovery warnings | Pilot walkthrough and usability notes |
| 3 | External consumer pilot | One partner-owned read and policy decision |
| 4 | Compatibility, cost and reliability report | Measured runs, integration feedback and next decision |

If the SDK or component ships during the hackathon, replace that milestone with a distinct unmet pilot requirement before applying. An unconfirmed partner is a dependency. Obtain agreement before promising an external deliverable.

## SCF Build

The [SCF homepage](https://communityfund.stellar.org/) advertises awards up to USD 150,000 equivalent in XLM and indicates that 2027 updates are forthcoming. The [Build handbook](https://stellar.gitbook.io/scf-handbook/scf-awards/build-award) describes Open, Integration and RFP tracks. Confirm the next round, eligible scope, referral requirements and available tracks when announced. No next deadline is assumed.

Consider Open for a new reusable protocol. Reassess Integration if the work becomes an established product integrating Stellar components and has the required traction. Before applying, aim for two independent consumers, an evidenced need beyond native signers, a credible audit plan and an itemized budget based on hours, rates and measurable milestones.

Proposed milestones include an interoperable release, independent review with remediation, and a controlled launch only after readiness approval. Measure externally consumed seals, verified decisions, reliability and integrator effort. Keep separate records of prior awards, already delivered work, remaining work and costs. Confirm overlap rules with the program before seeking support for related activities.

## Competitive review on 27 December 2026

The strongest demo is a payout decision under a cutoff. [Stellar already supports ML-DSA for smart accounts](https://stellar.org/quantum-readiness). Explain why an operator needs independent evidence of when a specific key was proven. Show the [verified payout and denial cases](../engineering/manual-testing.md) alongside the original recorded drill. Make clear that only the participating vault can pay.

| Public comparison | Rust entry files inspected | Product scope |
|---|---|---|
| Keyvora | [Registry](../../contracts/registry/src/lib.rs) 174 lines and [vault](../../contracts/drill/src/lib.rs) 259 | Five registry calls and six vault operations plus construction. The vault consumes a seal, enforces cutoff and checks a fresh destination-bound proof. |
| [Nebula](https://communityfund.stellar.org/submissions/recuRA0YWV9ZKYey7) | [Soroban source](https://github.com/Eshan276/nebulav2/blob/908a5cfe498c5d3c98e75a7c42172c9344e777b9/soroban/src/lib.rs) 474 lines | XMSS wallet with external proving and on-chain proof verification. SCF marks this submission Not Awarded. The record does not establish why. |
| [Latch](https://communityfund.stellar.org/project/latch-olg) | [Contract repository](https://github.com/3K1-Labs/latch-contracts/tree/c2c7285d9c6f7033051e87c9b741deaa73f46f80) includes a 266-line smart account and 112-line ML-DSA verifier | Broader developer platform with factory, other verifiers, policies and wallet onboarding. SCF lists USD 120,000 awarded. |

Counts are approximate source lines in selected files. They exclude other modules, SDKs and proving infrastructure. Repository snapshots may differ from award submissions. These are ecosystem comparisons outside the verified hackathon field.

**Assessment.** Full Orbit is worth entering if eligible. A top-ten finish is plausible, a podium finish looks unlikely with read-only hosted enrollment and unavailable history. Prioritize an uncut real wallet-to-vault walkthrough and a second team's implementation. For an Instaward, scope a new chapter-backed pilot with one independent vault consuming a receipt. For SCF, collect repeat usage, integration time, denial reasons and a partner explanation of why native signers alone are insufficient. Treat these as internal targets.

## Go or stop

Continue when a separate team can explain why historical evidence matters and reproduce its use. Narrow the product to migration testing if native signers remove the registry need. Stop pursuing a standalone registry grant if equivalent evidence is already available and integration teams prefer it.
