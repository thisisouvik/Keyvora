CREATE TABLE keyvora_private.deletion_requests (
  owner uuid PRIMARY KEY REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  requested_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE keyvora_private.deletion_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_request ON keyvora_private.deletion_requests TO keyvora_links
  USING (owner=current_setting('keyvora.owner',true)::uuid);
GRANT SELECT, INSERT ON keyvora_private.deletion_requests TO keyvora_links;
