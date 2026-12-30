CREATE TABLE keyvora.vault_scan (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 first_ledger integer, through_ledger integer, head integer, gap boolean NOT NULL DEFAULT false,
 imported_at timestamptz,
 CHECK(first_ledger <= through_ledger AND through_ledger <= head)
);
--> statement-breakpoint
INSERT INTO keyvora.vault_scan DEFAULT VALUES;
--> statement-breakpoint
CREATE TABLE keyvora.vault_activity (
 contract text NOT NULL CHECK(contract ~ '^C[A-Z2-7]{55}$'),
 id text NOT NULL, ledger integer NOT NULL CHECK(ledger > 0),
 tx text NOT NULL CHECK(tx ~ '^[0-9a-f]{64}$'),
 kind text NOT NULL CHECK(kind IN ('deposited','frozen','withdrawn','recovered','unknown')),
 owner text NOT NULL CHECK(owner ~ '^G[A-Z2-7]{55}$'),
 position bigint NOT NULL DEFAULT 1 CHECK(position=1),
 PRIMARY KEY(contract,id)
);
--> statement-breakpoint
CREATE UNIQUE INDEX vault_deposit ON keyvora.vault_activity(contract) WHERE kind='deposited';
--> statement-breakpoint
CREATE INDEX vault_by_owner ON keyvora.vault_activity(owner,id DESC);
--> statement-breakpoint
GRANT SELECT ON keyvora.vault_activity,keyvora.vault_scan TO keyvora_reader,keyvora_importer;
--> statement-breakpoint
GRANT INSERT ON keyvora.vault_activity TO keyvora_importer;
--> statement-breakpoint
GRANT UPDATE ON keyvora.vault_scan TO keyvora_importer;
