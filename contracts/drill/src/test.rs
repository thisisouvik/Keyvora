use super::*;
extern crate std;
use keyvora_registry::{Registry, RegistryClient as Enrollment};
use ml_dsa::{MlDsa65, SigningKey};
use soroban_sdk::testutils::{Address as _, Ledger};

// A controllable transfer failure exercises host rollback. The live drill uses the XLM SAC.
#[contract]
struct TestAsset;
#[contractimpl]
impl TestAsset {
    pub fn balance(e: Env, who: Address) -> i128 {
        e.storage().persistent().get(&who).unwrap_or(0)
    }
    pub fn set(e: Env, who: Address, amount: i128) {
        e.storage().persistent().set(&who, &amount);
    }
    pub fn transfer(e: Env, from: Address, to: Address, amount: i128) {
        from.require_auth();
        let src = Self::balance(e.clone(), from.clone());
        assert!(src >= amount);
        Self::set(e.clone(), from, src - amount);
        Self::set(e.clone(), to.clone(), Self::balance(e, to) + amount);
    }
}

fn owner(e: &Env, id: u8) -> Address {
    Address::from_payload(
        e,
        AddressPayload::AccountIdPublicKeyEd25519(BytesN::from_array(e, &[id; 32])),
    )
}
fn env() -> Env {
    let e = Env::default();
    let network = e
        .crypto()
        .sha256(&Bytes::from_slice(&e, b"Test SDF Network ; September 2015"))
        .to_bytes();
    e.ledger().set_network_id(network.to_array());
    e.ledger().set_sequence_number(100);
    e
}

#[test]
fn non_token_asset_cannot_create_a_deposit() {
    let e = env();
    let registry = e.register(Registry, ());
    let id = e.register(Drill, (registry.clone(), registry, owner(&e, 2)));
    let vault = DrillClient::new(&e, &id);
    e.mock_all_auths();
    assert!(vault.try_deposit(&owner(&e, 1), &10).is_err());
    assert_eq!(vault.config().next, 1);
    assert!(vault.get(&1).is_none());
}

#[test]
fn authorization_deposit_and_withdrawal() {
    let e = env();
    let who = owner(&e, 1);
    let asset = TestAssetClient::new(&e, &e.register(TestAsset, ()));
    let d = DrillClient::new(
        &e,
        &e.register(
            Drill,
            (Address::generate(&e), asset.address.clone(), owner(&e, 2)),
        ),
    );
    asset.set(&who, &20);
    assert!(d.try_freeze().is_err());
    assert!(d.try_deposit(&who, &10).is_err());
    e.mock_all_auths();
    assert_eq!(d.try_deposit(&who, &0), Err(Ok(Error::InvalidDeposit)));
    assert_eq!(d.try_deposit(&who, &-1), Err(Ok(Error::InvalidDeposit)));
    assert_eq!(
        d.try_deposit(&asset.address, &5),
        Err(Ok(Error::InvalidDeposit))
    );
    let id = d.deposit(&who, &10);
    assert_eq!(asset.balance(&who), 10);
    assert_eq!(asset.balance(&d.address), 10);
    d.withdraw(&id);
    assert_eq!(asset.balance(&who), 20);
    assert_eq!(asset.balance(&d.address), 0);
    assert_eq!(d.try_withdraw(&id), Err(Ok(Error::Paid)));
}

#[test]
fn cutoff_proofs_and_atomic_retry() {
    let e = env();
    e.mock_all_auths();
    let reg = Enrollment::new(&e, &e.register(Registry, ()));
    let asset = TestAssetClient::new(&e, &e.register(TestAsset, ()));
    let d = DrillClient::new(
        &e,
        &e.register(
            Drill,
            (reg.address.clone(), asset.address.clone(), owner(&e, 9)),
        ),
    );
    let to = owner(&e, 10);
    let key = SigningKey::<MlDsa65>::from_seed(&[17; 32].into());
    let pk: BytesN<1952> =
        BytesN::from_array(&e, key.expanded_key().verifying_key().encode().as_ref());
    let commitment = e.crypto().sha256(&pk.clone().into()).to_bytes();
    let sign = |msg: Bytes, ctx: &[u8]| -> BytesN<3309> {
        let s = key
            .expanded_key()
            .sign_deterministic(&msg.iter().collect::<std::vec::Vec<_>>(), ctx)
            .unwrap();
        BytesN::from_array(&e, s.encode().as_ref())
    };
    for i in 1..=5 {
        let who = owner(&e, i);
        asset.set(&who, &100);
        assert_eq!(d.deposit(&who, &100), i as u64);
        if i != 2 {
            reg.bind(&who, &commitment);
        }
    }
    let seal = |id| {
        let who = owner(&e, id);
        reg.activate(&who, &pk, &sign(reg.challenge(&who), b"keyvora:v1"));
    };
    seal(1);
    let dummy = BytesN::from_array(&e, &[0; 3309]);
    assert_eq!(
        d.try_claim(&1, &to, &pk, &dummy),
        Err(Ok(Error::BeforeCutoff))
    );
    e.ledger().set_sequence_number(101);
    assert_eq!(d.freeze(), 101);
    seal(4);
    e.ledger().set_sequence_number(102);
    seal(5);
    assert_eq!(d.try_freeze(), Err(Ok(Error::Frozen)));
    assert_eq!(d.try_withdraw(&1), Err(Ok(Error::Frozen)));
    assert_eq!(d.try_deposit(&to, &10), Err(Ok(Error::Frozen)));
    for (id, reason) in [
        (2, Error::NoSeal),
        (3, Error::NoSeal),
        (4, Error::TooLate),
        (5, Error::TooLate),
    ] {
        assert_eq!(d.try_claim(&id, &to, &pk, &dummy), Err(Ok(reason)));
        assert_eq!(asset.balance(&d.address), 500);
    }
    let vault = d.get(&1).unwrap();
    let c = d.config();
    let msg = e.as_contract(&d.address, || message(&e, &c, 1, &vault, &to, 101));
    let sig = sign(msg.clone(), b"keyvora:claim:v1");
    assert!(d
        .try_claim(&1, &to, &pk, &sign(msg, b"keyvora:v1"))
        .is_err());
    assert!(d.try_claim(&1, &owner(&e, 11), &pk, &sig).is_err());
    assert_eq!(asset.balance(&d.address), 500);
    asset.set(&d.address, &0);
    assert!(d.try_claim(&1, &to, &pk, &sig).is_err());
    assert_eq!(d.get(&1).unwrap(), vault);
    assert_eq!(asset.balance(&to), 0);
    asset.set(&d.address, &500);
    d.claim(&1, &to, &pk, &sig);
    assert_eq!(d.try_claim(&1, &to, &pk, &sig), Err(Ok(Error::Paid)));
    assert_eq!(asset.balance(&d.address), 400);
    assert_eq!(asset.balance(&to), 100);
}
