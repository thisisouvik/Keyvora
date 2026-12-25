# 07 · Registry and drill design

[Review index](../README.md) / Proposed protocol v1

## Registry lifecycle

**Absent → Pending → Sealed**. A pending record can be replaced with a higher nonce. A seal is final in this version. No registry admin, upgrade, deletion, rotation or override is proposed. Before deployment review whether irreversible loss is acceptable even for a pilot.

| Operation | Preconditions | Effect |
|---|---|---|
| Bind | Classic G-address and account authorization through Stellar. Record absent or pending. | Store a 32-byte commitment, nonce starting at 1, current ledger and time. Emit Bound. |
| Challenge | Pending record exists | Return deterministic bytes for comparison with the client's independent encoding |
| Activate | Matching key, current pending revision and valid ML-DSA-65 proof | Set seal ledger and time atomically. Emit Sealed. Any relayer may submit the proof. |
| Get | Public read | Return absence or the complete record, including revision |
| Bump | Existing record | Extend eligible storage lifetimes without changing the evidence |

Bind must use Stellar's configured account authorization, including multisignature rules. The address payload is insufficient to determine the active signers. A successful seal demonstrates account authorization and possession of the committed key. Different parties could have cooperated.

## Proposed interoperability contract

| Item | Definition for review |
|---|---|
| Algorithm | Fixed ML-DSA-65 for v1 per [FIPS 204](https://csrc.nist.gov/pubs/fips/204/final) |
| Key commitment | SHA-256 of the raw 1,952-byte public key. Exclude wrappers, text encoding and private material. |
| Signature | Raw 3,309 bytes. Validate size before submission. |
| Enrollment context | UTF-8 bytes of `keyvora:v1` passed as the ML-DSA context |
| Message | Soroban XDR serialization of one ScVal vector with the ordered elements below. Sign these bytes directly. |
| Ordered elements | Network ID as Bytes32, registry as Address, owner as Address, commitment as Bytes32, revision as unsigned 64-bit integer |
| Nonce | Increment on every pending replacement, including identical commitments. Reject overflow. |

Freeze the wire format only after the TypeScript client and Soroban host agree on a public test vector. Include network, contract, owner, commitment, nonce, context, encoded message, public key and signature. Never include a live secret. Treat any change to ordering, context or algorithm as a version change.

## Storage and archival

Use persistent per-owner records. Bind and activate refresh storage lifetime. A permissionless bump should cover the entry and associated instance and code lifetimes where supported. Select thresholds from live ledger limits and measured fees. Test archival restoration before claiming durability. See [Stellar storage guidance](https://developers.stellar.org/docs/build/guides/storage/choosing-the-right-storage).

## Separate drill vault

Pin the registry, test asset and operator at initialization. Identify each deposit by a unique vault ID. Require owner authorization and a positive amount. Reject further deposits after the cutoff. Each vault has one terminal payout, either an ordinary withdrawal or a successful recovery claim.

1. **Before cutoff** — ordinary owner-authorized withdrawal is available. A drill claim is premature.
2. **Declaration** — the operator can freeze exactly once at the contract's current ledger. The operator has no payout or destination override.
3. **After cutoff** — ordinary withdrawals are disabled. Read the pinned registry for the vault owner. Require a seal strictly earlier than cutoff, a matching public key and an unused claim.
4. **Fresh proof** — use the context `keyvora:claim:v1`. Serialize one Soroban ScVal vector in this order. Network ID is Bytes32, drill and registry are Addresses, vault ID is U64, owner and asset are Addresses, amount is I128, destination is an Address, cutoff is U32 and claim nonce is U64. The nonce starts at 1 and increments on settlement.
5. **Settlement** — mark the claim consumed and transfer the exact test amount within one atomic call. A failed transfer must roll back consumption. Emit a public success receipt. Rejected calls need external test logs because reverted events cannot be relied on.

Use independent disposable vaults for demonstrations. A missing key, missing seal or late seal can leave test tokens permanently inaccessible. Never use real assets. A new deployment or drill instance starts another scenario without rewriting a previous cutoff.

## Boundary examples

| Seal ledger | Cutoff | Additional condition | Decision |
|---:|---:|---|---|
| 499 | 500 | Fresh valid proof | Allow once |
| 500 | 500 | Fresh valid proof | Deny |
| 501 | 500 | Fresh valid proof | Deny |
| None | 500 | Pending or absent | Deny |
| 499 | 500 | Wrong destination or already paid | Deny |

This is one application policy. The base network and other issuers have no obligation to apply it.
