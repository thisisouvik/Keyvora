# 11 · Deployment and operating plan

[Review index](../README.md) / Proposed hosting

## Zero-cost starting point

| Service | Intended use | Boundary |
|---|---|---|
| [Vercel Hobby](https://vercel.com/pricing) | Personal, non-commercial prototype if eligible | Review the actual team and funding arrangement. A free Hobby deployment is conditional. |
| [Neon Free](https://neon.com/pricing) | Optional public event history | At review, 100 CU-hours monthly per project, 1 GB storage and 5 GB egress per project. Recheck before setup. |
| Stellar testnet | Contract deployment and disposable assets | No real funds. Keep a reproducible deployment manifest in case of network resets. |
| Local machine | Build, integration tests and manual import | No permanent worker, paid scheduler or hosted signer |

The design targets zero recurring infrastructure spend for a small rehearsal. Quotas, eligibility and service availability can change. If hosting is ineligible or limits are reached, keep the demo local and provide a recorded walkthrough. No paid plan or infrastructure purchase is authorized by this proposal.

## Environments

| Environment | Network and data | Access |
|---|---|---|
| Local | Fixtures by default, explicit testnet mode, Neon optional | Developer only |
| Preview | Public fixture set or isolated testnet data | Reviewer preview, no importer credentials |
| Published demo | Reviewed testnet manifest, sanitized history | Public read path after separate release approval |

## Configuration inventory

Public settings include the network label, RPC endpoint if public, registry and drill IDs, asset identity, deployment ledger and explorer base URL. Pin these together in a reviewed manifest. Validate network identity before enabling a write. Do not allow arbitrary contract IDs from URL parameters.

Server-only settings include the read-only Neon connection string and any provider credential. Keep migration and importer credentials separate from the web runtime. Local deployment authority stays with the operator. Never expose server secrets through a public frontend environment variable.

## Release sequence after approval

1. Confirm environment eligibility, toolchain versions, testnet health and a clean reproducible build.
2. Deploy and independently verify the registry first. Confirm the drill references the correct registry, asset and operator. Record artifact hashes and deployment receipts.
3. If history is approved, initialize Neon in an appropriate region. Apply reviewed migrations, create limited roles, import a bounded range and compare records to RPC.
4. Build a Vercel preview with isolated settings. Verify links, network labels, fallback behavior, accessibility and browser bundle contents.
5. Run the [acceptance matrix](../engineering/10-verification.md). Obtain release authorization before publishing the site or submitting to DoraHacks.
6. Save dated evidence before testnet resets. Remove temporary access and review retention after judging.

## Monitoring and recovery

| Signal | Response |
|---|---|
| Indexed coverage falls behind RPC | Show the last indexed ledger and switch to direct reads |
| Neon reaches 70% of a free allowance | Review storage and egress, reduce import frequency and suspend optional history before exhaustion |
| Vercel usage approaches the plan limit | Serve static receipts and disable optional dynamic work |
| Testnet resets or contract identity differs | Disable writes, preserve prior evidence by deployment and refresh the manifest after review |
| Web release breaks | Restore the last compatible deployment and repeat smoke checks |
| Contract bug | Disable affected workflows and identify the obsolete deployment. Web rollback cannot reverse ledger state. |

Start with a manually triggered bounded import before demonstrations. Consider scheduling only after measuring demand. Avoid continuous polling that prevents database scale-to-zero.
