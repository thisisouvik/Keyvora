import { neon } from "@neondatabase/serverless";
import { importEvents } from "./import.mjs";

export default {
  async scheduled(_event, env) {
    const url = env.IMPORT_DATABASE_URL;
    if (!url || new URL(url).username !== "keyvora_importer")
      throw Error("Restricted importer connection required");
    try {
      await importEvents(neon(url), env.VAULT_DISCOVERY === "enabled");
    } catch {
      // Never forward database or RPC errors containing request metadata.
      throw Error("Stellar event import failed");
    }
  },
};
