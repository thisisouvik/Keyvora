import { neon } from "@neondatabase/serverless";

export async function collect(url) {
  if (new URL(url).username !== "keyvora_delivery")
    throw Error("Delivery role required");
  const sql = neon(url);
  const [events, queued] = await sql.transaction([
    sql`WITH changes AS (
      SELECT account AS address,contract,id,kind,ledger,tx_hash AS tx
        FROM keyvora.events WHERE kind='sealed'
      UNION ALL
      SELECT owner,contract,id,kind,ledger,tx
        FROM keyvora.vault_activity WHERE kind IN ('deposited','frozen','withdrawn','recovered')
    )
    INSERT INTO keyvora_private.inbox(address,owner,contract,event_id,kind,ledger,tx)
    SELECT s.address,s.owner,c.contract,c.id,c.kind,c.ledger,c.tx
      FROM keyvora_private.subscriptions s
      JOIN changes c ON c.address=s.address AND c.ledger>s.baseline
    ON CONFLICT DO NOTHING RETURNING kind`,
    sql`INSERT INTO keyvora_private.outbox(address,contract,event_id,channel)
    SELECT i.address,i.contract,i.event_id,'email'
      FROM keyvora_private.inbox i
      JOIN keyvora_private.subscriptions s ON s.address=i.address AND s.owner=i.owner
      WHERE s.email_enabled AND i.created_at>=s.subscribed_at
    ON CONFLICT DO NOTHING RETURNING channel`,
  ]);
  return { events: events.map((row) => row.kind), queued: queued.length };
}

export default {
  async scheduled(_event, env) {
    await collect(env.DELIVERY_DATABASE_URL);
  },
};
