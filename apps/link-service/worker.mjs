import { Keypair } from "@stellar/stellar-sdk";
import { createLinks } from "./links.mjs";
export default {
  async fetch(request, env) {
    const reply = (status, data = {}) =>
      Response.json(data, {
        status,
        headers: { "Cache-Control": "private, no-store" },
      });
    if (request.method !== "POST" || request.url !== "https://links.internal/")
      return reply(403);
    try {
      const handle = createLinks(
        env.LINK_DATABASE_URL,
        "keyvora-preview.souvikmandals10.workers.dev",
        Keypair.fromSecret(env.LINK_SIGNER),
      );
      return await handle(await request.json(), reply);
    } catch {
      return reply(503);
    }
  },
};
