#![no_std]

use soroban_sdk::{
    address_payload::AddressPayload, contract, contracterror, contractevent, contractimpl,
    contracttype, xdr::ToXdr, Address, Bytes, BytesN, Env,
};

#[contract]
pub struct Registry;

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct Seal {
    pub ledger: u32,
    pub time: u64,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub enum SealState {
    Pending,
    Sealed(Seal),
}

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct Record {
    pub key_hash: BytesN<32>,
    pub nonce: u64,
    pub bound: Seal,
    pub sealed: SealState,
}

#[contractevent]
pub struct Bound {
    #[topic]
    pub owner: Address,
    pub record: Record,
}

#[contractevent]
pub struct Sealed {
    #[topic]
    pub owner: Address,
    pub record: Record,
}

#[contracterror]
#[derive(Copy, Clone, Debug, PartialEq, Eq)]
#[repr(u32)]
pub enum Error {
    ClassicOnly = 1,
    Missing = 2,
    AlreadySealed = 3,
    KeyMismatch = 4,
    NonceExhausted = 5,
}

fn now(e: &Env) -> Seal {
    Seal {
        ledger: e.ledger().sequence(),
        time: e.ledger().timestamp(),
    }
}

fn renew(e: &Env, owner: &Address, explicit: bool) {
    let target = e.storage().max_ttl().min(518_400);
    // A sponsor can renew early. Ordinary writes amortize instance rent.
    let threshold = if explicit { target } else { target / 2 };
    e.storage()
        .persistent()
        .extend_ttl(owner, threshold, target);
    e.storage().instance().extend_ttl(threshold, target);
}

fn pending(e: &Env, owner: &Address) -> Result<Record, Error> {
    let r: Record = e.storage().persistent().get(owner).ok_or(Error::Missing)?;
    if matches!(r.sealed, SealState::Sealed(_)) {
        return Err(Error::AlreadySealed);
    }
    Ok(r)
}

fn message(e: &Env, owner: &Address, r: &Record) -> Bytes {
    (
        e.ledger().network_id(),
        e.current_contract_address(),
        owner.clone(),
        r.key_hash.clone(),
        r.nonce,
    )
        .to_xdr(e)
}

#[contractimpl]
impl Registry {
    pub fn get(e: Env, owner: Address) -> Option<Record> {
        e.storage().persistent().get(&owner)
    }

    pub fn bind(e: Env, owner: Address, key_hash: BytesN<32>) -> Result<Record, Error> {
        // Only inspect the address kind. Stellar evaluates signer weights and thresholds.
        if !matches!(
            owner.to_payload(),
            Some(AddressPayload::AccountIdPublicKeyEd25519(_))
        ) {
            return Err(Error::ClassicOnly);
        }
        owner.require_auth();
        let nonce = match pending(&e, &owner) {
            Ok(previous) => previous.nonce.checked_add(1).ok_or(Error::NonceExhausted)?,
            Err(Error::Missing) => 1,
            Err(other) => return Err(other),
        };
        let r = Record {
            key_hash,
            nonce,
            bound: now(&e),
            sealed: SealState::Pending,
        };
        e.storage().persistent().set(&owner, &r);
        renew(&e, &owner, false);
        Bound {
            owner,
            record: r.clone(),
        }
        .publish(&e);
        Ok(r)
    }

    pub fn challenge(e: Env, owner: Address) -> Result<Bytes, Error> {
        let r = pending(&e, &owner)?;
        Ok(message(&e, &owner, &r))
    }

    pub fn activate(
        e: Env,
        owner: Address,
        pk: BytesN<1952>,
        sig: BytesN<3309>,
    ) -> Result<Record, Error> {
        let mut r = pending(&e, &owner)?;
        if e.crypto().sha256(&pk.clone().into()).to_bytes() != r.key_hash {
            return Err(Error::KeyMismatch);
        }
        e.crypto().ml_dsa_65_verify(
            &pk,
            &message(&e, &owner, &r),
            &sig,
            &Bytes::from_slice(&e, b"keyvora:v1"),
        );
        r.sealed = SealState::Sealed(now(&e));
        e.storage().persistent().set(&owner, &r);
        renew(&e, &owner, false);
        Sealed {
            owner,
            record: r.clone(),
        }
        .publish(&e);
        Ok(r)
    }

    pub fn bump(e: Env, owner: Address) -> Result<(), Error> {
        if !e.storage().persistent().has(&owner) {
            return Err(Error::Missing);
        }
        renew(&e, &owner, true);
        Ok(())
    }
}

#[cfg(test)]
mod test;
