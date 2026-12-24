#![no_std]
use soroban_sdk::{
    address_payload::AddressPayload, contract, contractclient, contracterror, contractevent,
    contractimpl, contracttype, token, xdr::ToXdr, Address, Bytes, BytesN, Env, Symbol,
};

// The wire schema is fixed by the independently deployed Phase 3 registry.
#[contracttype]
#[derive(Clone)]
pub struct Seal {
    pub ledger: u32,
    pub time: u64,
}
#[contracttype]
#[derive(Clone)]
pub enum SealState {
    Pending,
    Sealed(Seal),
}
#[contracttype]
#[derive(Clone)]
pub struct Record {
    pub bound: Seal,
    pub key_hash: BytesN<32>,
    pub nonce: u64,
    pub sealed: SealState,
}
#[contractclient(name = "RegistryClient")]
pub trait RegistryRead {
    fn get(e: Env, owner: Address) -> Option<Record>;
}

#[contracttype]
#[derive(Clone)]
pub struct Config {
    pub registry: Address,
    pub asset: Address,
    pub operator: Address,
    pub cutoff: Option<u32>,
    pub next: u64,
}
#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct Vault {
    pub owner: Address,
    pub amount: i128,
    pub nonce: u64,
    pub paid_to: Option<Address>,
}

#[contractevent]
pub struct Paid {
    #[topic]
    pub id: u64,
    pub destination: Address,
    pub amount: i128,
}
#[contractevent]
pub struct Frozen {
    pub cutoff: u32,
}
#[contractevent]
pub struct Deposited {
    #[topic]
    pub id: u64,
    pub owner: Address,
    pub amount: i128,
}

#[contracterror]
#[derive(Copy, Clone, Debug, PartialEq, Eq)]
#[repr(u32)]
pub enum Error {
    InvalidDeposit = 1,
    Frozen = 2,
    Missing = 3,
    Paid = 4,
    BeforeCutoff = 5,
    NoSeal = 6,
    TooLate = 7,
    WrongKey = 8,
    InvalidDestination = 9,
    WrongNetwork = 10,
}

#[contract]
pub struct Drill;
fn save(e: &Env, c: &Config) {
    e.storage().instance().set(&Symbol::new(e, "config"), c);
}
fn active(e: &Env, id: u64) -> Result<Vault, Error> {
    let v = Drill::get(e.clone(), id).ok_or(Error::Missing)?;
    if v.paid_to.is_some() {
        return Err(Error::Paid);
    }
    Ok(v)
}
fn settle(e: &Env, c: &Config, id: u64, mut vault: Vault, to: Address) -> Result<(), Error> {
    if to == e.current_contract_address() {
        return Err(Error::InvalidDestination);
    }
    vault.paid_to = Some(to.clone());
    vault.nonce += 1;
    e.storage().persistent().set(&id, &vault);
    // A failed transfer rolls the preceding state change back atomically.
    token::TokenClient::new(e, &c.asset).transfer(
        &e.current_contract_address(),
        &to,
        &vault.amount,
    );
    Paid {
        id,
        destination: to,
        amount: vault.amount,
    }
    .publish(e);
    Ok(())
}
fn message(e: &Env, c: &Config, id: u64, v: &Vault, to: &Address, cutoff: u32) -> Bytes {
    (
        e.ledger().network_id(),
        e.current_contract_address(),
        c.registry.clone(),
        id,
        v.owner.clone(),
        c.asset.clone(),
        v.amount,
        to.clone(),
        cutoff,
        v.nonce,
    )
        .to_xdr(e)
}
#[contractimpl]
impl Drill {
    pub fn __constructor(
        e: Env,
        registry: Address,
        asset: Address,
        operator: Address,
    ) -> Result<(), Error> {
        let network = e
            .crypto()
            .sha256(&Bytes::from_slice(&e, b"Test SDF Network ; September 2015"))
            .to_bytes();
        if e.ledger().network_id() != network {
            return Err(Error::WrongNetwork);
        }
        save(
            &e,
            &Config {
                registry,
                asset,
                operator,
                cutoff: None,
                next: 1,
            },
        );
        Ok(())
    }
    pub fn config(e: Env) -> Config {
        e.storage()
            .instance()
            .get(&Symbol::new(&e, "config"))
            .unwrap()
    }
    pub fn get(e: Env, id: u64) -> Option<Vault> {
        e.storage().persistent().get(&id)
    }
    pub fn deposit(e: Env, owner: Address, amount: i128) -> Result<u64, Error> {
        let mut c = Self::config(e.clone());
        if c.cutoff.is_some() {
            return Err(Error::Frozen);
        }
        if amount <= 0
            || !matches!(
                owner.to_payload(),
                Some(AddressPayload::AccountIdPublicKeyEd25519(_))
            )
        {
            return Err(Error::InvalidDeposit);
        }
        owner.require_auth();
        let id = c.next;
        c.next += 1;
        save(&e, &c);
        token::TokenClient::new(&e, &c.asset).transfer(
            &owner,
            &e.current_contract_address(),
            &amount,
        );
        e.storage().persistent().set(
            &id,
            &Vault {
                owner: owner.clone(),
                amount,
                nonce: 1,
                paid_to: None,
            },
        );
        Deposited { id, owner, amount }.publish(&e);
        Ok(id)
    }
    pub fn withdraw(e: Env, id: u64) -> Result<(), Error> {
        let c = Self::config(e.clone());
        if c.cutoff.is_some() {
            return Err(Error::Frozen);
        }
        let v = active(&e, id)?;
        v.owner.require_auth();
        let to = v.owner.clone();
        settle(&e, &c, id, v, to)
    }
    pub fn freeze(e: Env) -> Result<u32, Error> {
        let mut c = Self::config(e.clone());
        if c.cutoff.is_some() {
            return Err(Error::Frozen);
        }
        c.operator.require_auth();
        let cutoff = e.ledger().sequence();
        c.cutoff = Some(cutoff);
        save(&e, &c);
        Frozen { cutoff }.publish(&e);
        Ok(cutoff)
    }
    pub fn claim(
        e: Env,
        id: u64,
        to: Address,
        pk: BytesN<1952>,
        sig: BytesN<3309>,
    ) -> Result<(), Error> {
        let c = Self::config(e.clone());
        let cutoff = c.cutoff.ok_or(Error::BeforeCutoff)?;
        let v = active(&e, id)?;
        let record = RegistryClient::new(&e, &c.registry)
            .get(&v.owner)
            .ok_or(Error::NoSeal)?;
        let SealState::Sealed(seal) = record.sealed else {
            return Err(Error::NoSeal);
        };
        if seal.ledger >= cutoff {
            return Err(Error::TooLate);
        }
        if e.crypto().sha256(&pk.clone().into()).to_bytes() != record.key_hash {
            return Err(Error::WrongKey);
        }
        e.crypto().ml_dsa_65_verify(
            &pk,
            &message(&e, &c, id, &v, &to, cutoff),
            &sig,
            &Bytes::from_slice(&e, b"keyvora:claim:v1"),
        );
        settle(&e, &c, id, v, to)
    }
}
#[cfg(test)]
mod test;
