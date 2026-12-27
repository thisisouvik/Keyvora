# Keyvora | Prototype review

**Current work** · The [Cloudflare Workers preview](operations/cloudflare.md#verified-preview--27-december-2026) is deployed and verified for review. The [Phase 8 release review](engineering/release-review.md) records the remaining wallet, data and archival checks.
**Review date** · 27 December 2026 · Stellar Hacks Full Orbit · [Manual testing and live results](engineering/manual-testing.md)

Keyvora lets a Stellar testnet account holder prove control of a post-quantum signing key while the account is accessible. A separate vault uses that record to decide whether to accept a later claim. The next product question is whether a wallet or issuer would rely on this evidence.

Each phase needs passing tests, a review of the evidence and explicit permission to start the next phase. The [review log](plan/14-phase-reviews.md) records these decisions.

The documentation chapters below supersede the earlier December 23 draft PRD. For scope, signing format and delivery order, use chapters 04, 07 and 12 respectively.

## Browse by topic

[Future platform and pricing proposal](product/platform-roadmap.md) · Deferred until separately approved.

| Start here | Guides |
|---|---|
| Integrate | [API](api/README.md), [learning](learning/README.md), [architecture](architecture/README.md) |
| Evaluate the opportunity | [Product](product/README.md), [research](research/README.md), [discussion](discussion/README.md) |
| Build and maintain | [Design](design/README.md), [engineering](engineering/README.md), [security](security/README.md), [operations](operations/README.md) |
| Track work | [Plan](plan/README.md), [decisions](decisions/README.md), [agent instructions](../AGENTS.md) |

Try the [API quickstart](api/quickstart.md), compare [integration options](discussion/integration-options.md) or review the [paid pilot proposal](product/business-model.md). The shared assets folder includes fonts used by the web build.

This is a topic-based docs-as-code structure. To reuse it, ask for “GitHub-friendly Markdown documentation under docs/ with a central index, a README in every topic folder, numbered ADRs, relative links, and a root AGENTS.md. Preserve existing content and verify all links.”

## Reading guide

| Review question | Document |
|---|---|
| What decision are we asking a user to make? | [01 · Product vision](product/01-product-vision.md) |
| What is known and what is still uncertain? | [02 · Research and competition](research/02-research.md) |
| Who would adopt this and how do we find out? | [03 · Market validation](product/03-market.md) |
| What exactly goes into the prototype? | [04 · Requirements and scope](product/04-requirements.md) |
| What will owners, integrators and judges see? | [05 · Experience and demo](design/05-experience.md) |
| How will the animated sphere lead into the recovery drill? | [Motion study and UI design](design/design.md) |
| How do the pieces fit together? | [06 · Architecture and stack](architecture/06-architecture.md) |
| How does a record become usable evidence? | [07 · Registry and drill design](architecture/07-contracts.md) |
| What lives in Neon and how is it read? | [08 · Data and interfaces](api/08-data.md) |
| What could go wrong? | [09 · Threat model](security/09-security.md) |
| What counts as proof of completion? | [10 · Verification plan](engineering/10-verification.md) |
| How will we deploy and stay within free limits? | [11 · Deployment and operations](operations/11-operations.md) |
| What happens after approval? | [12 · Delivery plan](plan/12-delivery.md) |
| How do we turn a prototype into a funded pilot? | [13 · Submission and funding](product/13-funding.md) |
| Which tests passed and what did the owner approve? | [14 · Phase reviews](plan/14-phase-reviews.md) |

## Decisions to review first

| Proposal | Reason | Consequence |
|---|---|---|
| Start with one wallet developer and one issuer workflow | A technical buyer can evaluate the evidence | Defer retail adoption campaigns |
| Use Stellar testnet and disposable keys only | Keep the experiment safe and repeatable | No real funds or mainnet readiness claims |
| Require a separate consuming contract | A registry alone cannot demonstrate a recovery decision | Prioritize the vault over a polished dashboard |
| Support ML-DSA-65 only initially | One interoperable proof is the technical gate | Benchmark alternatives only if needed |
| Use Neon for optional history and Vercel for web delivery | Keep infrastructure small and replaceable | Core proof and drill must work without a database |
| Deliver a CLI path before wallet UX | Preserve a reproducible judge path | Clearly disclose any unimplemented browser steps |

Start with [the release criteria](product/04-requirements.md) and [approval checklist](plan/12-delivery.md) for a short review. The supporting chapters explain tradeoffs and failure cases.
