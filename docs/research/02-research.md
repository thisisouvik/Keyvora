# 02 · Research and competition

[Review index](../README.md) / Evidence · Checked 24 December 2026

## Findings and design consequences

| Finding | Evidence | Implication |
|---|---|---|
| Soroban contracts can verify ML-DSA under Protocol 30 | [Stellar quantum readiness](https://stellar.org/quantum-readiness) and [Bell announcement](https://stellar.org/blog/developers/introducing-bell-protocol-30-on-stellar) | Test native verification first. Actual fees and resource usage remain unknown. |
| Native classic-account support is targeted for Q1 2027. Readiness to retire Ed25519 is targeted for Q2. Activation depends on later decisions. | [Stellar preparedness update](https://stellar.org/blog/foundation-news/stellars-quantum-preparedness-update) | Reassess the registry against native signers before proposing long-term funding. |
| The dormant-account recovery policy is unsettled | [Stellar roadmap](https://stellar.org/quantum-readiness) | Never imply that SDF will honor a Keyvora receipt. An already unreachable owner cannot newly enroll. |
| Circle describes wallet-linked registration and a separate log on Arc. Neither checks the submitted post-quantum key. | [Circle registry announcement](https://www.circle.com/blog/introducing-pq-registry-a-post-quantum-key-record-for-existing-wallets) | Demonstrate proof of possession and reuse by another contract. Avoid claiming that non-EVM records are impossible elsewhere. |
| ML-DSA is a standardized digital signature scheme | [NIST FIPS 204](https://csrc.nist.gov/pubs/fips/204/final) | Use established implementations. Document exact encoding, context and version. Standardization does not validate this application. |

## Comparable approaches

| Alternative | What it does well | Question Keyvora must answer |
|---|---|---|
| Native signer configuration | Standard account authorization and wallet support | Does the issuer need historical evidence beyond the account history? |
| A vault's private enrollment table | Simple scope and one policy owner | Will a second consumer actually reuse the same evidence? |
| A wallet's internal recovery service | Familiar onboarding and support | Is public verifiability worth disclosure and rent? |
| Circle PQ Registry | Familiar registration path for existing wallets | Does checking possession justify the extra signing step? |
| Soundness | Prior SCF work on Falcon verification | Can Keyvora demonstrate useful policy and UX beyond signature verification? |

## Prior funding and competition search

The [Raven MCP](https://raven.stellar.org/) Lumenloop funding search for “quantum” returned these selected records. The [Soundness submission](https://communityfund.stellar.org/submissions/receJ5whfzBRWXFdW) was reported as awarded USD 150,000 in round 40. Two Quantum-Proof Stellar Wallet submissions in rounds 41 and 42 and Post-Quantum Private Payments on Soroban in round 46 were listed as not awarded. Q-Asset in round 46 had an unknown status. These are directory observations, without reviewer explanations. They do not predict award size or probability.

Raven Scout searched 1,493 indexed hackathon builds for the keyword “quantum” in its December 23 snapshot. It returned an unrelated exchange. The “Lifeboat” lookup returned no matching build. This has limited coverage of active submissions. The original PRD's Lifeboat description and other named competitors remain leads for manual verification. Do not claim exclusivity.

## Research still required

| Question | How to resolve it | Decision affected |
|---|---|---|
| Is there an equivalent Full Orbit submission? | Recheck the [event](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail), linked repos and actual features before submission | Pitch and differentiation |
| Can a wallet sign the proposed Soroban auth flow? | Test one current wallet version on testnet and capture results | Browser enrollment scope |
| Does Stage 2 expose sufficient historical evidence? | Compare current specifications with an issuer's written policy | Continue, narrow or retire registry |
| Are integrations willing to honor prior evidence? | Run [structured interviews](../product/03-market.md) and a cold integration exercise | Funding rationale |

Refresh dated statements before publishing. Keep a dated URL, observation, confidence and resulting decision for each update.
