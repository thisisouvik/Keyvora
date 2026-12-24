# Keyvora | Prototype review

**Next decision** · Review the [Phase 5 Neon and API results](../evidence/phase5/README.md) and decide whether to authorize Phase 6.
**Version** · 0.2 for review · 24 December 2026 · Stellar Hacks Full Orbit

Keyvora lets a Stellar testnet account holder prove control of a post-quantum signing key while the account is accessible. A separate vault uses that record to decide whether to accept a later claim. The next product question is whether a wallet or issuer would rely on this evidence.

**Implementation is paused for review.** Each phase needs passing tests, a review of the evidence and explicit permission to start the next phase. The [review log](14-phase-reviews.md) records these decisions.

The [December 23 PRD](../Keyvora%20PRD%20%E2%80%94%20Verified%20Post-Quantum%20Key%20Registry%20for%20Stellar.md) provides background. Its project name has been updated. For scope, signing format and delivery order, use chapters 04, 07 and 12 respectively wherever the earlier draft differs.

## Reading guide

| Review question | Document |
|---|---|
| What decision are we asking a user to make? | [01 · Product vision](01-product-vision.md) |
| What is known and what is still uncertain? | [02 · Research and competition](02-research.md) |
| Who would adopt this and how do we find out? | [03 · Market validation](03-market.md) |
| What exactly goes into the prototype? | [04 · Requirements and scope](04-requirements.md) |
| What will owners, integrators and judges see? | [05 · Experience and demo](05-experience.md) |
| How do the pieces fit together? | [06 · Architecture and stack](06-architecture.md) |
| How does a record become usable evidence? | [07 · Registry and drill design](07-contracts.md) |
| What lives in Neon and how is it read? | [08 · Data and interfaces](08-data.md) |
| What could go wrong? | [09 · Threat model](09-security.md) |
| What counts as proof of completion? | [10 · Verification plan](10-verification.md) |
| How will we deploy and stay within free limits? | [11 · Deployment and operations](11-operations.md) |
| What happens after approval? | [12 · Delivery plan](12-delivery.md) |
| How do we turn a prototype into a funded pilot? | [13 · Submission and funding](13-funding.md) |
| Which tests passed and what did the owner approve? | [14 · Phase reviews](14-phase-reviews.md) |

## Decisions to review first

| Proposal | Reason | Consequence |
|---|---|---|
| Start with one wallet developer and one issuer workflow | A technical buyer can evaluate the evidence | Defer retail adoption campaigns |
| Use Stellar testnet and disposable keys only | Keep the experiment safe and repeatable | No real funds or mainnet readiness claims |
| Require a separate consuming contract | A registry alone cannot demonstrate a recovery decision | Prioritize the vault over a polished dashboard |
| Support ML-DSA-65 only initially | One interoperable proof is the technical gate | Benchmark alternatives only if needed |
| Use Neon for optional history and Vercel for web delivery | Keep infrastructure small and replaceable | Core proof and drill must work without a database |
| Deliver a CLI path before wallet UX | Preserve a reproducible judge path | Clearly disclose any unimplemented browser steps |

Start with [the release criteria](04-requirements.md) and [approval checklist](12-delivery.md) for a short review. The supporting chapters explain tradeoffs and failure cases.
