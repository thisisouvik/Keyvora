# Keyvora — Product Requirements Document

*A verified post-quantum key registry for existing Stellar accounts, with a live Q-Day Drill*

Version 0.1 · December 23, 2026 · Status: Draft for the hackathon build Target event: Stellar Hacks: Full Orbit (submissions close December 29, 2026, 20:00 UTC = December 30, 1:30 AM IST)

> Ecosystem facts below were researched on Dec 23, 2026 and are not exhaustive. Anything marked **\[VERIFY\]** is unconfirmed and must be checked before it goes into a README, pitch or grant proposal.

## 1. Summary

**One line:** Keyvora lets any existing Stellar account publish and *prove* a post-quantum (ML-DSA) key before a quantum break, creating a timestamped, on-chain record that protocols, issuers and wallets can query.

**What it is:**

- A Soroban **Registry contract** that binds a classic `G...` account to an ML-DSA key hash, then seals the binding only after the owner proves possession of the key using Stellar’s native ML-DSA verification (CAP-87).
- A **Q-Day Drill** contract that shows the records being used: a USDC vault that, after a simulated quantum break, honors only a PQ proof from the account’s sealed key.
- A **CLI, SDK and web app** so a person can register, check status and run the drill in minutes.

**What it is not:** it does not make Stellar post-quantum, does not protect funds by itself, and does not replace SDF’s Stage 2 native signers. It is evidence infrastructure and a recovery-policy sandbox.

## 2. Problem and opportunity

1. **Every classic Stellar account exposes its key.** A `G...` address is the public key itself, so there is no “hidden until first spend” protection.
2. **Stage 1 does not cover these accounts.** Protocol 30 (CAP-87) lets *contract accounts* verify ML-DSA, but fee payers and source accounts still sign with Ed25519. Most value sits in classic accounts.
3. **Stage 2 is not shipped.** SDF targets post-quantum signers for classic accounts in Q1 2027 and readiness to retire Ed25519 by Q2 2027, conditional on a community decision, with a recovery path for dormant accounts.
4. **Recovery needs evidence.** If signatures ever become forgeable, a legitimate owner and an attacker produce equally valid Ed25519 signatures. Only a record made *before* the break can tell them apart.
5. **Peers are moving.** Circle launched a PQ Registry for existing wallets on 27 EVM chains on Dec 18, 2026. It stores keys as submitted without validating them, and Stellar is not on its list. Bitcoin, Bitcoin Cash and Ethereum researchers have published commit-reveal or enrollment designs for the same idea.

**Opportunity:** be the first *verified* registry on Stellar, using a capability EVM chains lack natively (cheap on-chain ML-DSA verification), and make it genuinely usable through wallets, an SDK and a working recovery demo.

## 3. Vision, goals and non-goals

**Vision:** every long-lived Stellar account, treasury and issuer key has a verifiable, timestamped PQ key record long before it is needed.

### Goals (MVP, by Dec 28)

- G1. Deploy a working Registry on Stellar testnet with bind, activate (proof of possession verified on-chain), read, TTL bump.
- G2. Deploy the Q-Day Drill showing three outcomes: sealed owner recovers, unbound account loses, late binder (after cutoff) loses.
- G3. One-command reproducible demo, public repo, honest README and threat model.
- G4. A CLI plus a minimal web UI for non-developers.

### Goals (post-hackathon, 30-day Instaward-sized scope)

- G5. Mainnet deployment of the immutable Registry.
- G6. Wallet integration with at least one major Stellar wallet.
- G7. TypeScript SDK and public indexer API.
- G8. Pilot with at least one issuer or custodian; first independent review.

### Non-goals

- Changing consensus or transaction signing (that is SDF’s Stage 2/3 work).
- Moving or custodying user funds in the Registry.
- Guaranteeing recovery. Whether and how a record is honored is each consumer’s policy.
- Supporting Falcon or SLH-DSA in the MVP (the registry stores an algorithm ID so they can be added; ML-DSA is the only scheme with Soroban host functions today).
- Legal, tax or regulatory compliance features.

## 4. Users and personas

| Persona | Job to be done | Pain today | How Keyvora helps |
| --- | --- | --- | --- |
| **Long-term holder / DAO treasurer** | Make sure my account’s PQ key choice is on record | Stage 2 is months away; no tool exists | Bind and seal now, check status later |
| **Wallet / custody team** | Offer “quantum-ready” as a feature | No registry or standard flow on Stellar | SDK and wallet-kit plugin, batch registration |
| **Asset issuer (tokenized funds, stablecoins)** | Decide how to treat holders after a break | No ownership evidence to query | `get(account)` as evidence input to a recovery policy |
| **Protocol developer** | Gate high-value actions on PQ readiness | Nothing to read on-chain | One cross-contract call |
| **SDF / ecosystem researcher** | Test dormant-account recovery designs | No sandbox | Drill contract as a reference policy |
| **Judge / reviewer (MVP)** | Verify it works quickly | Time-limited | One-command demo, contract IDs, tx hashes |

## 5. Uniqueness and competitive landscape

### What is different

1. **Verified, not just logged.** Activation requires an ML-DSA proof of possession checked on-chain via CAP-87. Circle’s registry explicitly does not validate keys.
2. **Stellar-first.** No Stellar equivalent was found. Circle’s launch chains are EVM.
3. **Built for existing classic accounts.** Most Stellar PQ work secures *new* contract accounts. Keyvora targets the accounts already holding value.
4. **A working consumer.** The Q-Day Drill demonstrates the records being used, answering “nobody consumes this.”
5. **Stellar-native depth:** Ed25519 G-address model and `require_auth`, CAP-87, Stellar Asset Contract (USDC), Soroban rent/TTL, events, compatibility with the upcoming Stage 2 `set_options` flow.
6. **Encryption-ready.** An optional ML-KEM key slot supports post-quantum encryption to an account, which signature-only projects ignore.

### Landscape

| Project | Where | Overlap | Limitation / difference |
| --- | --- | --- | --- |
| Circle PQ Registry | 27 EVM chains | Same core idea | Stores keys unvalidated; entries are not proof of ownership; no recovery commitment; Stellar unsupported |
| Ethereum enrollment research (arXiv) | Ethereum (research) | Registry with proof of possession | Needs protocol changes; not deployed |
| BCH CHIP-2026-12 | Bitcoin Cash (proposal) | Oldest commitment wins | Consensus change; not Stellar |
| Bitcoin commit-reveal proposals | Bitcoin (discussion) | Pre-commit to PQ migration | Early-stage discussion |
| Lifeboat | Stellar (same hackathon) | PQ recovery for tokenized assets | Keeps investor backup keys inside its own recovery contract; a product, not a public primitive. **Nearest competitor. Read its README and differentiate.** |
| Starseal, Bellwether, Manatee, Crossmint, BellVault, Scrub, QuasarPQ, Soundness Falcon, EgeKey | Stellar | Adjacent | Mostly secure *new* contract accounts, verifiers, wallets or treasuries rather than a registry for existing accounts |
| SDF Stage 2 | Stellar (planned Q1 2027) | Overlaps long-term | Native signers will supersede the migration-evidence use; Keyvora remains useful for dormant accounts, the pre-Stage-2 window, attestations and encryption keys |

> Positioning risk to state plainly: after Stage 2, the account’s own signer list may make part of this redundant. Keyvora’s durable value is dormant-account evidence, cross-contract queryability, attestation keys and ML-KEM keys. **\[VERIFY\]** whether SDF’s recovery design already specifies its own mechanism.

## 6. Product scope and requirements

Priority: **P0** must ship for the hackathon, **P1** should ship, **P2** later.

### Registry contract

| ID | Requirement | Priority |
| --- | --- | --- |
| R-1 | `bind(account, alg, pk_hash, kem_hash?)` creates a *pending* record; authorized by `account.require_auth()`; a pending record may be overwritten by the account | P0 |
| R-2 | `activate(account, pk, sig)` checks `sha256(pk) == pk_hash` and verifies the ML-DSA proof of possession on-chain, then *seals* the record with ledger number and timestamp | P0 |
| R-3 | A sealed record cannot be changed by Ed25519 authorization alone | P0 |
| R-4 | `get(account)` returns the record (state, alg, hashes, bound and sealed ledger/timestamp) | P0 |
| R-5 | Replay protection: per-account nonce, network ID and contract ID in the signed message | P0 |
| R-6 | Domain-separated message and an ML-DSA context string (`keyvora:v1`) | P0 |
| R-7 | TTL extended on every write; public `bump(account)` lets anyone pay to keep a record alive | P0 |
| R-8 | Events for Bound, Sealed, Rotated so indexers can rebuild history | P0 |
| R-9 | `rotate(...)` requires a signature from the *current* sealed PQ key over the new key; preserves the original `sealed_ledger` as the lineage root | P1 |
| R-10 | Support ML-DSA-44, -65 (default) and -87 through the `alg` field | P1 |
| R-11 | `bind_many` batch binding for institutions | P2 |
| R-12 | Immutable deployment: no admin, no upgrade, no pause | P0 |
| R-13 | Export mapping to Circle’s record schema **\[VERIFY schema\]** | P2 |

### Q-Day Drill contract (demo, explicitly a simulation)

| ID | Requirement | Priority |
| --- | --- | --- |
| D-1 | `create_vault(owner, usdc_sac, amount)` locks testnet USDC via the Stellar Asset Contract | P0 |
| D-2 | Before the simulated break, the owner can withdraw with normal Ed25519 auth | P0 |
| D-3 | `declare_qday(cutoff_ledger)` (operator-only, demo-only) disables Ed25519-only withdrawal | P0 |
| D-4 | `claim(vault, destination, pk, sig)` pays out only if the owner’s Registry record was **sealed before `cutoff_ledger`** and the signature over (vault, destination, nonce) verifies against that key | P0 |
| D-5 | Three scripted outcomes: sealed owner recovers; unbound account’s funds are takeable by a forged-key attacker; late-sealed binding (after cutoff) is rejected | P0 |

### Clients

| ID | Requirement | Priority |
| --- | --- | --- |
| C-1 | CLI: `keygen`, `bind`, `activate`, `status`, `bump`, `drill` | P0 |
| C-2 | Web UI: connect wallet, generate key in browser, bind, activate, view proof page with tx hashes | P1 |
| C-3 | Encrypted key backup download and clear loss warnings | P1 |
| C-4 | TypeScript SDK (`@keyvora/sdk`) wrapping signing, message building and contract calls | P1 |
| C-5 | Public proof page and read-only lookup by address | P1 |
| C-6 | Wallet-kit plugin and fee-sponsored onboarding | P2 |
| C-7 | Indexer and REST API with OpenAPI spec | P2 |

### Non-functional requirements

- **Security:** audited-style tests (forgery, tamper, replay, cross-network replay); threat model published.
- **Performance:** `activate` fits inside Soroban’s per-transaction CPU limit with margin; measured and documented **\[VERIFY exact numbers on testnet\]**.
- **Reliability:** records survive archival through TTL management.
- **Usability:** a non-developer can register in about 3 minutes and 5 or fewer clicks.
- **Openness:** permissive licence (Apache-2.0), full reproducibility, no required secrets.

## 7. User workflows

### A. Owner registers a key (web)

1. Open Keyvora and connect a Stellar wallet **\[VERIFY wallet support\]**.
2. The app generates an ML-DSA-65 key pair in the browser (or imports one from custody).
3. The user downloads an encrypted backup and confirms they stored it.
4. **Tx 1 – Bind:** wallet signs `bind(account, alg, pk_hash)`. Status: *Pending*.
5. The app builds the proof-of-possession message and signs it with the PQ key locally.
6. **Tx 2 – Activate:** contract verifies the signature on-chain. Status: *Sealed at ledger N*.
7. The user gets a shareable proof page with both tx hashes.

### B. Verifier queries a record

An issuer, protocol or auditor looks up an address in the UI, SDK or a cross-contract call and reads the state, algorithm, key hash and seal time. The consumer applies its own policy.

### C. Q-Day Drill (the demo)

1. Alice, with a sealed binding, and Bob, with none, each fund a USDC vault.
2. The operator declares a simulated break at a cutoff ledger.
3. A “mallory” attacker holding forged Ed25519 authority tries to drain both vaults.
4. Alice’s vault releases only to a destination signed by her sealed PQ key. Bob’s funds are lost, which shows why early registration matters.
5. A third account that binds after the cutoff is rejected.

### D. Key rotation (P1)

The current PQ key signs the new key. The lineage keeps the original seal time, and Ed25519 alone cannot rotate.

### E. Institution batch registration (P2)

A custodian registers hundreds of accounts via `bind_many` and a sponsored-fee relayer.

## 8. Architecture

### Components

- **Registry contract (Soroban/Rust):** per-account records in persistent storage keyed by `account`; stores hashes, not 1,952-byte keys, to keep rent low.
- **Drill contract (Soroban/Rust):** reads the Registry by cross-contract call; holds USDC through the SAC.
- **Client libraries (TypeScript):** key generation and signing with `@noble/post-quantum`; message construction; transaction building with `@stellar/stellar-sdk`.
- **Web app (React):** wallet connection, browser key generation, proof pages.
- **CLI (Node/TS):** scripted flows and CI/e2e tests.
- **Indexer + API (production phase):** consumes Stellar RPC events into Postgres, serves history and lookups.

### Data model

```
Record {
  alg:           u32            // 1=ML-DSA-44, 2=-65, 3=-87 (extensible)
  pk_hash:       BytesN<32>     // sha256 of encoded public key
  kem_hash:      Option<BytesN<32>>  // optional ML-KEM key hash
  state:         Pending | Sealed
  bound_ledger:  u32
  sealed_ledger: Option<u32>
  sealed_ts:     Option<u64>
  nonce:         u64
}
```

### Proof-of-possession message

```
msg = sha256(
  "KEYVORA-v1" || network_id || registry_contract_id ||
  account || alg || pk_hash || nonce
)
signature = ML-DSA.Sign(sk, msg, ctx = "keyvora:v1")
```

The contract recomputes `msg`, checks `sha256(pk) == pk_hash`, and calls the CAP-87 verify host function for the chosen parameter set. **\[VERIFY exact soroban-sdk 30 function signature and context handling.\]**

### Key design rules

1. **Hash on chain, key at activation.** The key is revealed only in the activation call.
2. **Seal is the trust boundary.** Pending records are cheap and overwritable; sealed records need a PQ signature to change.
3. **Ordering is by sealed ledger**, so consumers can ask “was it sealed before ledger X?”
4. **No admin keys** on the Registry. The Drill’s `declare_qday` is demo-only and labelled as such.
5. **Evidence, not policy.** The Registry never decides recovery.

### Flow

```
Owner (Ed25519) --bind--> Registry --Pending--+
Owner (PQ key)  --activate(pk,sig)--> Registry verifies via CAP-87 --> Sealed
Consumer / Drill --get(account)--> Registry --> policy decision
Indexer <-- Stellar RPC events <-- Registry   (production phase)
```

## 9. Security and threat model

| Threat | Mitigation | Residual risk |
| --- | --- | --- |
| Forged or stolen PQ signature | On-chain ML-DSA verification; tests with tampered signatures | Depends on ML-DSA security |
| Replay (same or another network/contract) | Nonce, network ID, contract ID in signed message | Low |
| Attacker with a stolen Ed25519 key binds first (before the owner) | None possible at registry level | **Fundamental:** a record is only as strong as key secrecy at bind time |
| Post-break attacker overwrites a record | Sealed records require a PQ signature to change | Owners who never sealed remain exposed |
| Binding squatting by third parties | `require_auth(account)`; only the account writes its record | Low |
| PQ private key lost | Encrypted backup prompts; rotation needs the old key | **Open design question:** no recovery for lost PQ keys in MVP |
| Evidence expires through Soroban archival | TTL extension on write; public `bump`; events as a second anchor | Needs a keeper or integrator to bump long-term |
| Contract bug | Immutable and small; cross-check signatures against an independent Rust ML-DSA implementation | Needs an independent review before mainnet value |
| Misleading marketing | Prominent “evidence, not protection” language | Reputation risk if overstated |

## 10. Technology stack

### MVP (hackathon)

| Layer | Choice | Why |
| --- | --- | --- |
| Contracts | Rust, `soroban-sdk` 30.x, Stellar CLI 30.0.1+, `wasm32v1-none` target | Required for CAP-87 host functions |
| PQ crypto (client) | `@noble/post-quantum` (`ml_dsa65`) | Pure JS, documented in Stellar’s own ML-DSA example |
| PQ crypto (tests) | Rust `ml-dsa` crate | Independent implementation for cross-checks |
| Stellar client | `@stellar/stellar-sdk` (v17.x in recent projects) **\[VERIFY\]** | Auth entries, simulation, RPC |
| Frontend | React + Vite + TypeScript + Tailwind | Fast to build, easy to review |
| Wallet | Stellar Wallets Kit with Varial/Freighter **\[VERIFY\]**; CLI fallback | Real accounts without custom signers |
| Network | Stellar testnet RPC and Friendbot; USDC via SAC | Public, verifiable |
| Quality | `cargo test`, Vitest, a scripted e2e on testnet, GitHub Actions | Judges can rerun it |
| Licence | Apache-2.0 | Open-source requirement |

### Production (scale)

| Need | Choice | Why |
| --- | --- | --- |
| History and lookups | Own indexer (TypeScript or Rust) reading Stellar RPC events into Postgres | RPC event retention is limited **\[VERIFY\]**; evidence must outlive it |
| API | REST with OpenAPI (e.g., Fastify or Axum) | Easy for wallets and issuers |
| Caching | Redis or CDN edge cache for proof pages | Public read traffic |
| SDKs | TypeScript first, then Rust and Python | Where Stellar builders work |
| Institutional key custody | HSM or open-source custody with ML-DSA support (OpenBao was referenced by another Stellar project) **\[VERIFY support\]** | Treasuries won’t use browser keys |
| Fee onboarding | Fee-bump sponsorship or relayer (e.g., OpenZeppelin Relayer) **\[VERIFY fit\]** | New users shouldn’t need extra XLM |
| Observability | OpenTelemetry, Prometheus, Grafana | Indexer health and drift |
| Docs | Docusaurus or mdBook | Integration guides |
| Assurance | Independent audit (check SCF Audit Bank eligibility **\[VERIFY\]**) and a public bug bounty | Needed before real value depends on it |

## 11. Scaling plan

| Phase | Scope | Exit criteria |
| --- | --- | --- |
| **0. Hackathon MVP (Dec 23–28)** | Registry, Drill, CLI, minimal UI, testnet | Judges can rerun the demo from the README |
| **1. Instaward sprint (\~30 days)** | Mainnet Registry, SDK, wallet integration talks, indexer v1, proof pages | A wallet or custodian commits to integrate; first mainnet bindings |
| **2. Beta** | Wallet-kit plugin, sponsored fees, `bind_many`, rotation, independent review | Pilot with an issuer or custodian; bindings growing weekly |
| **3. Stage 2 alignment** | Read native PQ signers once live; reconcile with registry records; migration guides | Documented interplay with SDF’s design |
| **4. Interoperability** | Circle-compatible export, cross-chain attestation reads | Auditors cite Keyvora records across ecosystems |

**Cost and size notes:** ML-DSA-65 keys are 1,952 bytes and signatures about 3.3 KB (FIPS 204), so storing hashes and sending the key only at activation controls rent. Splitting `activate` and the drill claim into separate transactions keeps each inside the CPU limit **\[VERIFY measured numbers\]**.

## 12. Success metrics

**Hackathon:** one-command demo passes; all P0 tests green; contract IDs and tx hashes in the README; deadline met.

**Product (post-launch):**

- Sealed bindings (primary on-chain metric for SCF)
- Activation rate: sealed ÷ bound
- Distinct integrators querying `get`
- Wallets and custodians integrated
- Drill runs and documentation visits
- Percentage of records with TTL > 6 months

## 13. Go-to-market, SCF and Instaward path

1. **Hackathon:** ship the MVP, publish a short demo video and technical note.
2. **Feedback:** ask SDF, the Stellar Developers Discord and Raven whether dormant-account recovery wants a registry, and request an integration conversation with wallet teams. A quote from a maintainer is worth more than features.
3. **Instaward:** contact your regional Ambassador Chapter Lead. Instawards are chapter-led, scoped as roughly 30-day sprints, and typically start at $1,000–$5,000 in XLM. Proposed scope: mainnet deploy, SDK, indexer v1, one wallet or custodian pilot, and a security review plan.
4. **SCF Build:** later, via the Open or Integration track once there is traction and a committed on-chain metric (sealed bindings). Verify the current rules on hackathon double-funding **\[VERIFY\]**.
5. **Partner narrative:** SDF (Quantum Preparedness Plan), Circle (USDC issuer with its own registry), wallet teams, tokenized-asset issuers.

**Optional future consumer (P3):** a freelancer invoicing app with PQ-signed receipts and ML-KEM-encrypted invoice data, using the Registry as its key directory.

## 14. Hackathon execution plan and judging map

| Day | Work | Gate |
| --- | --- | --- |
| Dec 23 | Fresh repo; spike: verify one ML-DSA-65 proof of possession on testnet, measure CPU; scan DoraHacks BUIDLs for overlap; read Lifeboat | **Go/no-go tonight** |
| Dec 24 | Registry contract and unit tests | Forgery and replay tests pass |
| Dec 25 | Drill contract with SAC USDC and the three outcomes | Scripted drill passes |
| Dec 26 | CLI, then web UI (cut to a static page if behind) | Register in under 5 clicks |
| Dec 27 | README, `THREAT_MODEL.md`, `AGENTS.md`, deploy, record contract IDs and tx hashes, demo video | Fresh-clone run works |
| Dec 28 | Buffer and submit | Submitted before the evening |

**Scope cuts, in order:** web UI polish → ML-KEM slot → rotation → multi-algorithm support. Never cut the on-chain proof of possession, the drill, the tests or the README.

| Judging criterion (points) | How Keyvora addresses it |
| --- | --- |
| Working product (30) | One-command testnet demo with verifiable tx hashes |
| Innovation (25) | Verified proof of possession, Stellar-first, working consumer |
| Market fit (25) | Named personas, SDF recovery alignment, honest positioning against Stage 2 |
| Code quality (20) | Immutable minimal contracts, cross-implementation tests, threat model, CI |

**Honest odds (gut estimate, not data):** roughly 15–25% for a paid top-10 place if executed well, 5–8% for top 3, and 2–4% to win, against 280+ builds as of Dec 16 and several other PQ entries. Prizes are paid in XLM and the winner pool is $10,000 in total.

## 15. Risks and mitigations

| Risk | Likelihood | Mitigation |
| --- | --- | --- |
| ML-DSA verification does not fit the CPU budget or the SDK API differs | Medium | Day-1 spike; fall back to ML-DSA-44; split transactions |
| SDF Stage 2 makes the idea look redundant | High | Position on dormant accounts, queryability, attestations and encryption keys |
| Overlap with Lifeboat or others | Medium | Differentiate as a general public primitive; offer integration |
| Wallet integration unavailable | Medium | CLI fallback; web flow via any supported wallet kit |
| Six-day timeline | High | Ruthless P0 scope; cut list above |
| Overclaiming security | Medium | “Evidence, not protection” in every public surface |
| Rules misreading (what work counts, double funding) | Low–Medium | Read the Official Rules today |

## 16. Open questions

- Does SDF’s dormant-account recovery design already specify a mechanism?
- Which exact soroban-sdk 30 function signature and context rules apply to ML-DSA verification?
- What is the measured CPU and fee cost of `activate` for ML-DSA-44, -65 and -87?
- Which wallets can sign the required auth entries today?
- Should a lost PQ key have any recovery path, such as a time-delayed override?
- Should records be mirrored or exportable to Circle’s schema?
- What are the current SCF rules on hackathon and grant overlap?

## 17. Disclaimers and out of scope

This is a research and planning document, not legal, financial or security advice. The Q-Day Drill is a simulation, no quantum computer is claimed to be able to break Ed25519 today, and no part of the MVP is audited. Regulatory and tax questions (including for any Indian users) are out of scope.

## Appendix A. Test matrix (P0)

| Case | Expected |
| --- | --- |
| Valid ML-DSA proof of possession | Seals; `get` shows Sealed with ledger and timestamp |
| Flipped bit in signature | Reverts |
| `pk` does not hash to `pk_hash` | Reverts |
| Replayed signature (same nonce) | Reverts |
| Signature made for another network or contract ID | Reverts |
| Re-bind while Pending (account auth) | Allowed |
| Re-bind with Ed25519 only after Sealed | Reverts |
| Another account tries to bind someone else’s address | Reverts (`require_auth`) |
| `bump` by a stranger | Extends TTL |
| Drill: sealed owner claims after cutoff | Pays out to the signed destination |
| Drill: unbound account is attacked | Funds taken (demonstrates the risk) |
| Drill: binding sealed after cutoff | Claim rejected |

## Appendix B. README checklist (judging requirements)

- What it does, who it is for, how to run it
- One command that starts the demo
- Contract IDs and sample transaction hashes
- Environment variables (no secrets)
- Explicit list of what is mocked or simulated (Q-Day, operator toggle) and what is unfinished
- Link to `THREAT_MODEL.md` and `AGENTS.md`
- Demo video link (optional)
