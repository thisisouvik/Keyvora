import { neon } from "@neondatabase/serverless";
import { WebAuth, Networks, StrKey } from "@stellar/stellar-sdk";

export function createLinks(url, domain, serverKey, ttl = 180) {
  if (new URL(url).username !== "keyvora_links")
    throw Error("Invalid service role");
  const sql = neon(url);
  const signer = serverKey.publicKey(),
    network = Networks.TESTNET;
  if (!Number.isInteger(ttl) || ttl < 5 || ttl > 180)
    throw Error("Invalid challenge lifetime");

  async function activeSigner(address) {
    const response = await fetch(
      "https://horizon-testnet.stellar.org/accounts/" + address,
      { signal: AbortSignal.timeout(9000), redirect: "error" },
    );
    if (response.status === 404) return false;
    if (!response.ok) throw Error();
    const account = await response.json();
    const master = account.signers.find(
      (s) => s.key === address && s.type === "ed25519_public_key",
    );
    return (
      account.account_id === address &&
      master?.weight >= Math.max(1, account.thresholds.med_threshold)
    );
  }

  async function handle({ owner, session, address, action, signed }, reply) {
    const scoped = async (...queries) => {
      const results = await sql.transaction([
        sql`select set_config('keyvora.owner',${owner},true)`,
        sql`select pg_advisory_xact_lock(hashtextextended(${owner},0))`,
        sql`delete from keyvora_private.challenges where expires<=clock_timestamp()`,
        ...queries,
      ]);
      return results.at(-1);
    };
    if (action === "delete") {
      await scoped(
        sql`insert into keyvora_private.deletion_requests(owner) values(${owner}) on conflict do nothing`,
        sql`delete from keyvora_private.challenges`,
        sql`delete from keyvora_private.links`,
      );
      return reply(202, { pending: true });
    }
    const pending = await scoped(
      sql`select requested_at from keyvora_private.deletion_requests`,
    );
    if (pending.length) return reply(409, { pending: true });
    if (action === "inbox") {
      const messages = await scoped(
        sql`select address,kind,ledger,tx,contract,event_id,read_at from keyvora_private.inbox order by ledger desc,event_id desc limit 50`,
      );
      return reply(200, { messages });
    }
    if (action === "list") {
      const links = await scoped(
        sql`select l.address,l.verified_at,s.baseline is not null as subscribed from keyvora_private.links l left join keyvora_private.subscriptions s on s.address=l.address order by l.verified_at desc`,
      );
      return reply(200, { links });
    }
    if (typeof address !== "string" || !StrKey.isValidEd25519PublicKey(address))
      return reply(400);
    if (action === "subscribe") {
      const response = await fetch(
        "https://horizon-testnet.stellar.org/ledgers?order=desc&limit=1",
        { signal: AbortSignal.timeout(9000), redirect: "error" },
      );
      if (!response.ok) return reply(503);
      const baseline = (await response.json())._embedded.records[0].sequence;
      if (!Number.isSafeInteger(baseline) || baseline < 1) return reply(503);
      const rows =
        await scoped(sql`insert into keyvora_private.subscriptions(address,owner,baseline)
        select address,owner,${baseline} from keyvora_private.links where address=${address}
        on conflict do nothing returning address`);
      return reply(rows.length ? 200 : 409);
    }
    if (action === "unsubscribe") {
      await scoped(
        sql`delete from keyvora_private.subscriptions where address=${address}`,
      );
      return reply(200);
    }
    if (action === "read") {
      await scoped(
        sql`update keyvora_private.inbox set read_at=now() where address=${address} and read_at is null`,
      );
      return reply(200);
    }
    if (action === "unlink") {
      const rows = await scoped(
        sql`delete from keyvora_private.challenges where address=${address}`,
        sql`delete from keyvora_private.links where address=${address} returning address`,
      );
      return reply(rows.length ? 200 : 404);
    }
    if (action === "cancel") {
      await scoped(
        sql`delete from keyvora_private.challenges where session_id=${session} and address=${address}`,
      );
      return reply(200);
    }
    if (action === "challenge") {
      if (!(await activeSigner(address))) return reply(422);
      const challenge = WebAuth.buildChallengeTx(
        serverKey,
        address,
        domain,
        ttl,
        network,
        domain,
      );
      const { tx } = WebAuth.readChallengeTx(
        challenge,
        signer,
        network,
        domain,
        domain,
      );
      await scoped(
        sql`delete from keyvora_private.challenges where session_id=${session}`,
        sql`insert into keyvora_private.challenges(owner,session_id,address,digest,expires) select ${owner},${session},${address},${tx.hash().toString("hex")},to_timestamp(${tx.timeBounds.maxTime}) where not exists(select 1 from keyvora_private.deletion_requests)`,
      );
      return reply(200, { challenge, signer });
    }
    if (
      action !== "verify" ||
      typeof signed !== "string" ||
      signed.length > 3000
    )
      return reply(400);
    let digest;
    try {
      const { tx, clientAccountID } = WebAuth.readChallengeTx(
        signed,
        signer,
        network,
        domain,
        domain,
      );
      if (
        clientAccountID !== address ||
        tx.signatures.length !== 2 ||
        tx.operations.length !== 2
      )
        return reply(403);
      const verified = WebAuth.verifyChallengeTxSigners(
        signed,
        signer,
        network,
        [address],
        domain,
        domain,
      );
      if (!verified.includes(address)) return reply(403);
      digest = tx.hash().toString("hex");
    } catch {
      return reply(403);
    }
    if (!(await activeSigner(address))) return reply(422);
    const rows = await scoped(sql`with consumed as (
 delete from keyvora_private.challenges where session_id=${session} and address=${address}
 and digest=${digest} and expires>clock_timestamp() returning owner,address)
 insert into keyvora_private.links(owner,address) select owner,address from consumed
 on conflict do nothing returning address`);
    return reply(rows.length ? 200 : 409);
  }

  return handle;
}
