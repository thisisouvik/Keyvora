CREATE TABLE keyvora_private.subscriptions (
  address text PRIMARY KEY REFERENCES keyvora_private.links(address) ON DELETE CASCADE,
  owner uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  baseline bigint NOT NULL CHECK (baseline > 0),
  email_enabled boolean NOT NULL DEFAULT false,
  subscribed_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE keyvora_private.inbox (
  address text NOT NULL REFERENCES keyvora_private.subscriptions(address) ON DELETE CASCADE,
  owner uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  contract text NOT NULL,
  event_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('sealed','deposited','frozen','withdrawn','recovered')),
  ledger bigint NOT NULL,
  tx text NOT NULL CHECK (tx ~ '^[a-f0-9]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz,
  PRIMARY KEY(address,contract,event_id)
);
CREATE TABLE keyvora_private.outbox (
  address text NOT NULL,
  contract text NOT NULL,
  event_id text NOT NULL,
  channel text NOT NULL CHECK (channel='email'),
  state text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued','sending','sent','failed','canceled')),
  attempts integer NOT NULL DEFAULT 0,
  retry_at timestamptz NOT NULL DEFAULT now(),
  delivered_at timestamptz,
  PRIMARY KEY(address,contract,event_id,channel),
  FOREIGN KEY(address,contract,event_id) REFERENCES keyvora_private.inbox ON DELETE CASCADE
);
ALTER TABLE keyvora_private.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE keyvora_private.inbox ENABLE ROW LEVEL SECURITY;
CREATE POLICY subscriptions_owner ON keyvora_private.subscriptions TO keyvora_links
  USING (owner=current_setting('keyvora.owner',true)::uuid);
CREATE POLICY inbox_owner ON keyvora_private.inbox TO keyvora_links
  USING (owner=current_setting('keyvora.owner',true)::uuid);
CREATE POLICY delivery_read ON keyvora_private.subscriptions FOR SELECT TO keyvora_delivery USING (true);
CREATE POLICY delivery_insert ON keyvora_private.inbox FOR INSERT TO keyvora_delivery WITH CHECK (true);
CREATE POLICY delivery_inbox ON keyvora_private.inbox FOR SELECT TO keyvora_delivery USING (true);
GRANT USAGE ON SCHEMA keyvora_private,keyvora TO keyvora_delivery;
GRANT SELECT ON keyvora.events,keyvora.vault_activity,keyvora.checkpoints,keyvora.vault_scan TO keyvora_delivery;
GRANT SELECT ON keyvora_private.subscriptions TO keyvora_delivery;
GRANT SELECT,INSERT ON keyvora_private.inbox TO keyvora_delivery;
GRANT SELECT,INSERT,UPDATE ON keyvora_private.outbox TO keyvora_delivery;
GRANT SELECT,INSERT,DELETE ON keyvora_private.subscriptions TO keyvora_links;
GRANT UPDATE(email_enabled) ON keyvora_private.subscriptions TO keyvora_links;
GRANT SELECT ON keyvora_private.inbox TO keyvora_links;
GRANT UPDATE(read_at) ON keyvora_private.inbox TO keyvora_links;
