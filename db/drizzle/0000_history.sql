CREATE SCHEMA IF NOT EXISTS keyvora;
--> statement-breakpoint
REVOKE ALL ON SCHEMA keyvora FROM PUBLIC;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS keyvora.deployments (
  contract text PRIMARY KEY CHECK (contract ~ '^C[A-Z2-7]{55}$'),
  network text NOT NULL CHECK (network = 'testnet'),
  kind text NOT NULL CHECK (kind IN ('registry','drill')),
  wasm_hash text NOT NULL CHECK (wasm_hash ~ '^[0-9a-f]{64}$'),
  first_ledger bigint NOT NULL CHECK (first_ledger > 0)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS keyvora.checkpoints (
  contract text PRIMARY KEY REFERENCES keyvora.deployments,
  through_ledger bigint NOT NULL,
  head bigint NOT NULL,
  gap boolean NOT NULL DEFAULT false,
  attempted_at timestamptz,
  imported_at timestamptz
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS keyvora.events (
  contract text NOT NULL REFERENCES keyvora.deployments,
  id text COLLATE "C" NOT NULL CHECK (id ~ '^[0-9]{19}-[0-9]{10}$'),
  ledger bigint NOT NULL CHECK (ledger>0),
  tx_hash text NOT NULL CHECK (tx_hash ~ '^[0-9a-f]{64}$'),
  closed_at timestamptz NOT NULL,
  kind text NOT NULL CHECK (kind IN ('bound','sealed','deposited','paid','frozen')),
  account text CHECK (account ~ '^G[A-Z2-7]{55}$'),
  revision numeric(20,0) CHECK (revision BETWEEN 1 AND 18446744073709551615),
  commitment text CHECK (commitment ~ '^[a-f0-9]{64}$'),
  details jsonb NOT NULL,
  PRIMARY KEY (contract,id),
  CHECK (kind NOT IN ('bound','sealed') OR
    (account IS NOT NULL AND revision IS NOT NULL AND commitment IS NOT NULL))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS account_history ON keyvora.events(contract,account,id DESC);
--> statement-breakpoint
CREATE OR REPLACE VIEW keyvora.latest_records AS
  SELECT DISTINCT ON (contract,account) * FROM keyvora.events
  WHERE kind IN ('bound','sealed') ORDER BY contract,account,id DESC;
--> statement-breakpoint
CREATE OR REPLACE VIEW keyvora.drill_receipts AS
  SELECT * FROM keyvora.events WHERE kind IN ('deposited','paid','frozen');
--> statement-breakpoint
GRANT USAGE ON SCHEMA keyvora TO keyvora_reader, keyvora_importer;
--> statement-breakpoint
GRANT SELECT ON ALL TABLES IN SCHEMA keyvora TO keyvora_reader, keyvora_importer;
--> statement-breakpoint
GRANT INSERT ON keyvora.events TO keyvora_importer;
--> statement-breakpoint
GRANT UPDATE ON keyvora.checkpoints TO keyvora_importer;
