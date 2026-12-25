# 03 · Market validation and adoption

[Review index](../README.md) / Customer discovery

## First market

Start with teams building Stellar wallets and issuer-controlled vaults. The wallet distributes enrollment. The issuer decides whether to accept a proof. A wallet engineer can validate onboarding but cannot speak for an issuer's recovery policy. Recruit one of each.

The initial use case is a **testnet migration rehearsal**. This avoids asking an institution to trust an unaudited recovery path with funds. The potential economic buyer is an engineering or security lead who already budgets time for migration testing. Willingness to pay remains untested.

## Interview plan

Recruit two wallet engineers, two issuer or custody engineers and one protocol maintainer through public developer channels or the local Ambassador Chapter. Ask for a 20-minute walkthrough. Contact requires separate authorization. Record role and consent, omit personal identifiers from public notes.

1. Describe the last signer migration or recovery exercise you ran. How was authorization checked?
2. What would your incident policy accept as evidence from before a cutoff?
3. Can you reconstruct that evidence from Stellar history now? Show the path if possible.
4. Who can authorize a change when the registered key is lost or compromised?
5. After trying the demo, which step would prevent integration? What would you need to test this in your own sandbox?

## Experiments and thresholds

These are proposed decision thresholds. No customer results have been collected.

| Experiment | Evidence | Advance if | Otherwise |
|---|---|---|---|
| Problem interviews | Anonymized notes on current workflows | At least two teams describe the same missing evidence | Narrow the problem or drop registry work |
| Owner usability | Five first-time users with disposable accounts | Four complete without help and correctly explain the limitation | Redesign status and warnings |
| Independent integration | External team's own repository or recorded walkthrough | One team reads a seal and applies a policy without our UI | Simplify the interface and improve the example |
| Continued interest | Follow-up from pilot owner | One named team agrees on a specific next milestone | Defer production funding request |

## Measurement definitions

- **Activation rate** — distinct accounts sealed within 24 hours of first binding divided by accounts first bound in the same cohort. Wait a full 24 hours. Report test fixtures separately.
- **Completion time** — elapsed time from starting enrollment to confirmed seal. Report median, sample size and abandoned attempts.
- **Repeatability** — clean drill runs with all expected outcomes divided by all attempts, including failed setup.
- **Integration cost** — engineer hours from clean checkout to independent policy decision, plus steps requiring maintainer help.

Avoid invented market-size projections. Estimate a reachable market only after listing active teams, confirming the need and recording how many will trial the workflow. Compare the cost of maintaining a registry with a consumer reading history directly.

## Distribution and sustainability

Publish a short integration guide, reproducible test vectors and a three-outcome video after review. Demonstrate to one chapter and invite a wallet team to own the next integration. Keep public verification and local tooling free. Explore funded integration support only after demand is measured and hosting terms are reviewed.
