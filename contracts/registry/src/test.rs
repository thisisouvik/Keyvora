extern crate std;
use super::*;
use ml_dsa::{MlDsa65, SigningKey};
use soroban_sdk::testutils::Ledger;

fn account(e: &Env) -> Address {
    Address::from_payload(
        e,
        AddressPayload::AccountIdPublicKeyEd25519(BytesN::from_array(e, &[1; 32])),
    )
}

#[test]
fn unrelated_authorization_cannot_bind_the_owner() {
    use soroban_sdk::{
        testutils::{Address as _, MockAuth, MockAuthInvoke},
        IntoVal,
    };
    let e = Env::default();
    let id = e.register(Registry, ());
    let client = RegistryClient::new(&e, &id);
    let owner = account(&e);
    // MockAuth registers its signer as a test contract.
    let other = Address::generate(&e);
    let hash = BytesN::from_array(&e, &[2; 32]);
    let call = MockAuthInvoke {
        contract: &id,
        fn_name: "bind",
        args: (owner.clone(), hash.clone()).into_val(&e),
        sub_invokes: &[],
    };
    assert!(client
        .mock_auths(&[MockAuth {
            address: &other,
            invoke: &call
        }])
        .try_bind(&owner, &hash)
        .is_err());
    assert!(client.get(&owner).is_none());
    assert!(client.get(&other).is_none());
}

#[test]
fn authorization_and_address_kind() {
    let e = Env::default();
    let id = e.register(Registry, ());
    let c = RegistryClient::new(&e, &id);
    let a = account(&e);
    let h = BytesN::from_array(&e, &[2; 32]);
    assert_eq!(c.get(&a), None);
    assert_eq!(c.try_bump(&a), Err(Ok(Error::Missing)));
    assert!(c.try_bind(&a, &h).is_err());
    e.mock_all_auths();
    assert_eq!(c.try_bind(&id, &h), Err(Ok(Error::ClassicOnly)));
    assert_eq!(c.bind(&a, &h).nonce, 1);
    assert_eq!(e.auths()[0].0, a);
    c.bump(&a);
    assert_eq!(c.bind(&a, &h).nonce, 2);
    let pk = BytesN::from_array(&e, &[0; 1952]);
    let sig = BytesN::from_array(&e, &[0; 3309]);
    assert_eq!(c.try_activate(&a, &pk, &sig), Err(Ok(Error::KeyMismatch)));
}

#[test]
fn proof_is_scoped_and_seal_is_final() {
    let e = Env::default();
    e.mock_all_auths();
    e.ledger().set_sequence_number(40);
    let a = account(&e);
    let c = RegistryClient::new(&e, &e.register(Registry, ()));
    let other = RegistryClient::new(&e, &e.register(Registry, ()));
    // Public repeatable test vector. Never use this seed outside tests.
    let key = SigningKey::<MlDsa65>::from_seed(&[42; 32].into());
    let pk: BytesN<1952> =
        BytesN::from_array(&e, key.expanded_key().verifying_key().encode().as_ref());
    let h = e.crypto().sha256(&pk.clone().into()).to_bytes();
    c.bind(&a, &h);
    other.bind(&a, &h);
    let sign = |m: Bytes| -> BytesN<3309> {
        let s = key
            .expanded_key()
            .sign_deterministic(&m.iter().collect::<std::vec::Vec<_>>(), b"keyvora:v1")
            .unwrap();
        BytesN::from_array(&e, s.encode().as_ref())
    };
    let s = sign(c.challenge(&a));
    assert!(other.try_activate(&a, &pk, &s).is_err());
    c.bind(&a, &h);
    assert!(c.try_activate(&a, &pk, &s).is_err());
    assert!(matches!(c.get(&a).unwrap().sealed, SealState::Pending));
    let proof = sign(c.challenge(&a));
    e.ledger().set_sequence_number(42);
    let sealed = c.activate(&a, &pk, &proof);
    assert!(matches!(&sealed.sealed, SealState::Sealed(s) if s.ledger == 42));
    assert_eq!(c.try_bind(&a, &h), Err(Ok(Error::AlreadySealed)));
    assert_eq!(
        c.try_activate(&a, &pk, &proof),
        Err(Ok(Error::AlreadySealed))
    );
    assert_eq!(c.get(&a), Some(sealed));

    // The host restores expired persistent entries when a transaction accesses them.
    use soroban_sdk::testutils::storage::{Instance, Persistent};
    let ttl = || {
        e.as_contract(&c.address, || {
            (
                e.storage().persistent().get_ttl(&a),
                e.storage().instance().get_ttl(),
            )
        })
    };
    let original = c.get(&a).unwrap();
    let (initial, _) = ttl();
    e.ledger().set_sequence_number(100);
    assert!(ttl().0 < initial);
    c.bump(&a);
    assert!(e.auths().is_empty());
    let (extended, instance) = ttl();
    assert!(extended >= initial);
    assert!(instance >= extended);
    assert_eq!(c.get(&a), Some(original.clone()));
    e.ledger().set_min_persistent_entry_ttl(128);
    e.ledger().set_sequence_number(100 + extended + 1);
    assert_eq!(c.get(&a), Some(original.clone()));
    assert_eq!(ttl().0, 127);
    c.bump(&a);
    assert!(ttl().0 > 127);
    assert_eq!(c.get(&a), Some(original));
    assert_eq!(c.try_bind(&a, &h), Err(Ok(Error::AlreadySealed)));
}
