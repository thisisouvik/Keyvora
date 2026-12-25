# 01 · Product vision

[Review index](../README.md) / Strategy

## The decision Keyvora supports

An issuer pauses ordinary withdrawals during a simulated incident. Two people claim the same account. Which key could the issuer have independently verified before the pause?

Keyvora proposes a public record linking a classic Stellar account to a post-quantum public key commitment. Enrollment requires both account authorization and proof that someone controls the corresponding signing key. An issuer can enforce an enrollment deadline and require a new signature over a particular claim.

A seal shows that these conditions held at enrollment. It cannot establish legal identity, guarantee continuous custody, determine when an actual compromise occurred, or repair a previously lost account.

## Who benefits

| Person | Job | Successful outcome |
|---|---|---|
| Wallet integration engineer | Add enrollment and a receipt to an existing wallet | Can independently read and explain an enrollment |
| Issuer or vault engineer | Evaluate which evidence to accept during a pause | Can reproduce an allow or deny decision using a second contract |
| Account owner | Prepare while they still control the account | Can identify the registered key and demonstrate possession again |
| Reviewer | Distinguish the real transaction from the hypothetical incident | Can verify the registry and vault calls without trusting our UI |

## Product thesis

An issuer may need to know **which key had been demonstrated before a particular ledger**. A current signer list alone may be insufficient for its historical policy. An interoperable receipt could save wallet teams from implementing separate enrollment flows for every issuer.

The strongest alternative is a native Stellar signer plus existing ledger history. If that satisfies prospective users, focus on historical verification and policy testing, or stop developing a standalone registry. Test this before investing in production infrastructure.

## Scope over time

- **Prototype** — demonstrate independent verification with one registry, one test vault and three controlled outcomes.
- **Pilot** — let a separate team consume the record in its own application. Observe where integration fails.
- **Production decision** — require external review, a documented key lifecycle, maintenance funding and a named integration owner before considering mainnet.

## Product scorecard

The primary outcome is the number of **independent applications that read a seal and use it in a documented decision**. Exclude our demo, forks maintained by the team and scripted load tests. A first external integration is the pilot target.

Supporting measures include completion time, successful repeat claims in fresh drills, abandoned pending records and cost per enrollment. A record count alone does not establish adoption. See [market tests](03-market.md).

## Public description

> Keyvora lets Stellar users register a post-quantum key while they can still authorize their account. A test vault shows how an application could use that earlier proof during a simulated recovery event.

Avoid phrases such as “protects all Stellar funds”, “quantum-proof wallet”, “official recovery standard” and “first on Stellar”.
