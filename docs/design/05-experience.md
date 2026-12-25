# 05 · Experience and demo

[Review index](../README.md) / User journeys

## Information architecture

| Screen | Main question | Primary action |
|---|---|---|
| Overview | What does this record prove? | Inspect a sample drill |
| Account lookup | Has this address enrolled on this network? | Check a public account |
| Enrollment | Do I have the right account and key backup? | Bind, then prove possession |
| Proof receipt | How can someone else check this? | Inspect the contract and transaction |
| Q-Day Drill | Why did each claim succeed or fail? | Compare the cutoff and seal ledgers |

The first web milestone combines overview, receipts and drill results into one page. Live wallet enrollment and open address lookup are optional extensions. Never render inactive controls that imply signing is available.

## Owner journey

1. Show **Stellar testnet** and the selected account before any approval. Explain that only the demonstration vault applies the policy.
2. Generate a disposable key on the user's device. Explain backup and loss. Do not accept secret phrases, Stellar seeds or uploaded private keys on a web server.
3. Present the commitment fingerprint and wallet approval request. After confirmation show **Pending** with a link to resume.
4. Read the pending record, reconstruct and compare the challenge locally, sign, then submit activation. Wait for a confirmed ledger.
5. Display **Sealed**, the full public fingerprint on request, ledger, UTC time and transaction references. Prompt the user to verify the receipt independently.

## State vocabulary

| State | Copy | Recovery action |
|---|---|---|
| Missing | No enrollment found on this network | Check address and network |
| Pending | Account approved. Key possession still needs verification. | Resume with the matching key or replace while pending |
| Sealed | Key possession verified at ledger N | View receipt and check vault policy |
| Late | This seal came at or after the drill cutoff | Inspect cutoff. Do not promise retroactive enrollment. |
| Unavailable | The record could not be verified | Retry or view clearly dated cached history |
| Fixture | Example data, no transaction submitted | Enter the live testnet path when available |

Show rejection, expired approval and pending confirmation separately. Disable repeated submissions while a transaction is outstanding. On refresh reconcile against the chain before allowing another action.

## Two-minute judge walkthrough

| Time | Show | Explain |
|---|---|---|
| 0–15 s | Two accounts with different histories | An issuer wants evidence from before a pause |
| 15–45 s | Owner authorization, ML-DSA verification and receipt | The account approved the commitment and the key holder demonstrated possession |
| 45–65 s | Test vault balance and cutoff | Only the incident is simulated |
| 65–95 s | Early, absent and late cases | Compare the exact ledger numbers and destination balance |
| 95–110 s | Independent registry read and second claim rejection | A second application can evaluate the same evidence |
| 110–120 s | Limitations and integration request | Invite one wallet or issuer to try the reference flow |

## Example for design review

At cutoff ledger 500, Alice sealed at 480 and supplies a valid fresh claim. Her test vault pays once. Bob never enrolled and cannot claim. Chen sealed at 500 and fails because equality is too late. These numbers are illustrative. Do not present them as transactions.

## Accessibility and trust

Keep network and data provenance visible on small screens. Use text and icons in addition to color. Ensure keyboard navigation, visible focus, readable wrapping of long identifiers, explicit copy feedback and reduced motion. Announce transaction results to screen readers. Never truncate a destination on the final confirmation screen.
