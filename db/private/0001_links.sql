CREATE SCHEMA keyvora_private;
REVOKE ALL ON SCHEMA keyvora_private FROM PUBLIC;
CREATE TABLE keyvora_private.links (
  owner uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  address text PRIMARY KEY CHECK(address ~ '^G[A-Z2-7]{55}$'),
  verified_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE keyvora_private.challenges (
  owner uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  session_id uuid PRIMARY KEY REFERENCES neon_auth.session(id) ON DELETE CASCADE,
  address text NOT NULL CHECK(address ~ '^G[A-Z2-7]{55}$'),
  digest text NOT NULL UNIQUE,
  expires timestamptz NOT NULL
);
GRANT USAGE ON SCHEMA keyvora_private TO keyvora_links;
GRANT SELECT, INSERT, DELETE ON keyvora_private.links,keyvora_private.challenges TO keyvora_links;
ALTER TABLE keyvora_private.links ENABLE ROW LEVEL SECURITY;
ALTER TABLE keyvora_private.challenges ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_links ON keyvora_private.links
  USING (owner=current_setting('keyvora.owner',true)::uuid);
CREATE POLICY own_proofs ON keyvora_private.challenges
  USING (owner=current_setting('keyvora.owner',true)::uuid);
