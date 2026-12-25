# A paid recovery rehearsal for Stellar teams

**Commercial hypothesis** · No customer commitment, revenue or production readiness is established.

## Buyer and outcome

Start with an issuer or vault operator preparing a signer migration or emergency freeze. Its engineering lead needs to know which accounts can meet a proposed cutoff rule, why others fail and whether an engineer can independently reproduce the result. A wallet developer can distribute the enrollment experience. Ask who owns the budget separately.

**Pilot pitch** — “Give us one testnet recovery policy. We’ll run it against early, missing and late proofs, then give your engineers reproducible receipts and a list of exceptions before your next migration.”

## What to charge for

| Offer | Deliverable | Evidence to request |
|---|---|---|
| Self-service evaluation | A local read API, example account and recorded drill | A developer can reproduce one decision with the [quickstart](../api/quickstart.md) |
| Fixed-fee pilot | One integration workshop, one testnet policy, a rehearsal and handoff report | A budget owner agrees to scope and price before custom work |
| Recurring service, if justified | Scheduled rehearsals, change reports, coverage alerts and support per team | A pilot team requests a second run and names the trigger and frequency |

Start with a quote based on delivery hours, infrastructure and support. Record the actual cost and margin. Compare with what the buyer spends on manual checks. Avoid a subscription until a repeat job exists. Hosted operations, custom reporting and service guarantees are proposed work.

## Validation before expansion

1. Interview the five roles in the [market plan](03-market.md). Ask for an actual migration checklist and the last failure they debugged.
2. Have an external engineer check a seal without opening Keyvora's UI. Time the first successful request. Record any help needed.
3. Compare their current process with the rehearsal using the same three cases. Measure review time, unexplained outcomes and whether the engineer can rerun it.
4. Ask for a scoped paid pilot. If teams already solve this with direct RPC and a short script, identify the costly step they still own. Stop expansion if none exists.

The buyer pays for integration work, repeatability and support. Keep the public evidence independently verifiable. Decide licensing, data retention and hosting terms before distribution. See [integration options](../discussion/integration-options.md).
