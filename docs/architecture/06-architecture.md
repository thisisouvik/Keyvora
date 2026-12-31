# Keyvora architecture on Stellar testnet

[Documentation](../README.md) · [Contract specification](07-contracts.md) · [Watch the drill](https://youtu.be/Iqd21uXSAc0)

The registry answers when an account proved control of a backup key. The vault holds the deposit, applies its own freeze policy and checks a new signature before releasing the funds. The dashboard helps a user find evidence for both decisions.

## What moves on Stellar

The video follows one disposable owner, one vault and one recipient. The owner doubles as the operator in this rehearsal. Each operation below uses Stellar testnet. The diagram omits RPC transport and fee payments for clarity.

```mermaid
sequenceDiagram
    autonumber
    actor User as Owner browser
    participant Vault as Soroban vault
    participant Registry as Key registry
    participant Token as Stellar Asset Contract
    actor Target as Recipient
    User->>Vault: Deposit 1 test XLM
    Vault->>Token: Transfer from owner to vault
    User->>Registry: Bind public key commitment
    Registry-->>User: Challenge for this binding
    User->>Registry: Prove key possession
    Registry-->>User: Sealed at 6,542,745
    User->>Vault: Freeze as operator
    Vault-->>User: Cutoff at 6,542,746
    User->>Vault: Claim with fresh destination proof
    Vault->>Registry: Read the owner's seal
    alt Earlier seal, valid signature and unpaid deposit
        Vault->>Token: Release 1 test XLM
        Token-->>Target: Credit at 6,542,747
        Vault-->>User: Recorded destination
    else Ineligible or invalid claim
        Vault-->>User: Reject without a transfer
    end
```

[Deposit](https://stellar.expert/explorer/testnet/tx/adf2eda36e73ff6b7a55e12e5895c6b23cc4ebdc22bcfe244f89e2fbd724cde8) · [Seal](https://stellar.expert/explorer/testnet/tx/2280d0125d746937bc6a200afad08548f1ca98df1009585f8978df5d73f0d67a) · [Freeze](https://stellar.expert/explorer/testnet/tx/d1725a4f5266ff2d173e7cfc2b0b177ad06899ab68a01c2e08504905ba513a03) · [Payout](https://stellar.expert/explorer/testnet/tx/30ca7c8b06c0b8e8ec73c4e656ccc25845912984b7e0a3eb932b08c6621eb705)

The operator’s freeze is permanent in the prototype. The vault compares **ledger sequence numbers**. A seal in the same ledger as the freeze fails even if both operations appear in the opposite order within that ledger. The seal proves possession at a point in time. It cannot establish who controlled a compromised account before enrollment.

## Signing and settlement

| Boundary | Responsibility | Evidence |
|---|---|---|
| Browser or CLI | Generate an ML-DSA-65 key and sign locally. The disposable drill keeps its key in memory. Personal enrollment uses an encrypted backup and a local wallet. | [Drill client](../../apps/web/app/live-session.ts) · [Enrollment](../engineering/browser-enrollment.md) |
| Registry | Require account authorization to bind the key commitment. Verify possession before recording the seal. A pending binding can change. A sealed one is final in this version. | [Rust registry](../../contracts/registry/src/lib.rs) |
| Vault | Hold the deposit, allow owner withdrawal before the freeze and check an eligible seal plus a new proof after it. Record settlement and transfer once. | [Rust vault](../../contracts/drill/src/lib.rs) · [Tests](../../contracts/drill/src/test.rs) |
| Stellar RPC | Read current state, simulate, submit and check transaction outcomes. Resolve an uncertain submission before retrying. | [Shared SDK](../../packages/sdk) |

The claim signature covers the network, vault, registry, deposit ID, owner, asset, amount, destination, cutoff and version. Changing the destination changes the signed message. A third party may cover a transaction fee without choosing where the deposit goes.

## How the dashboard finds a deposit

```mermaid
flowchart LR
  RPC[Stellar RPC] -->|Public events| Import[Scheduled importer]
  Import --> History[(Neon history)]
  History -->|Discover candidates| Read[Web read API]
  Read -->|Verify current state| RPC
  Read --> Dashboard[Dashboard]
  History -->|Eligible events| Notify[Notification Worker]
  Notify --> Inbox[(Private inbox)]
  Inbox --> Service[Wallet link Worker]
  Service -->|Private binding| Profile[Signed-in profile]
```

1. A scheduled importer tracks public registry and vault events. It records coverage and checkpoints. A gap can leave a deposit undiscovered.
2. The web API reads the index with a restricted role. Current registry and vault reads determine what the dashboard can verify. Totals apply to verified positions in the displayed result. A user can inspect a contract address directly.
3. Optional Neon Auth sessions identify profiles. A signed wallet challenge links an address to a profile. Only subscribed addresses receive inbox entries. The notification Worker processes seals, deposits, freezes, withdrawals and recoveries every three minutes. Indexing delays affect delivery.
4. A private service binding gives the web Worker access to wallet links and inbox operations. Email sign-in, a wallet link and an alert confer no authority to release a vault deposit.

## Operating the preview

The Next.js site runs through OpenNext on Cloudflare Workers. The importer, link service and notifications use separate credentials. The public app needs no database owner connection. Personal enrollment and vault transaction signing require localhost. The hosted disposable drill operates with temporary testnet accounts.

[Data and history](../api/08-data.md) · [Deployment and rollback](../operations/cloudflare.md) · [Threat model](../security/09-security.md) · [Source layout](../../README.md#repository-map)
