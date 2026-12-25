# 0001 · Separate registry evidence from recovery policy

**Status** · Implemented in the testnet prototype. This records existing behavior.

## Context

A wallet needs to check when a key was proven. A vault must additionally decide which proof qualifies and where funds can move.

## Decision

Keep the commitment, revision and seal in the registry. Let each consuming contract enforce its own policy. The demonstration vault requires an earlier seal and a fresh destination-specific proof. Neon supplies searchable history. It has no authority over payouts.

## Alternatives and consequences

Embedding a single recovery rule in the registry would couple every consumer to one incident policy. Deciding from an off-chain index would make lag and coverage gaps affect authorization. With separate contracts, integrators must verify the deployment and apply their own policy. A registry lookup alone cannot recover a wallet.

[Contract design](../architecture/07-contracts.md) · [Recorded drill](../../evidence/phase4/README.md)
