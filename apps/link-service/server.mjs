import { createServer } from "node:http";
import { Keypair } from "@stellar/stellar-sdk";
import { createLinks } from "./links.mjs";
const { KEYVORA_LINK_TOKEN: token, LINK_DATABASE_URL: url } = process.env;
if (!token || token.length < 64) throw Error("Link service not configured");
const handle = createLinks(
  url,
  "localhost:3117",
  Keypair.random(),
  Number(process.env.LINK_TTL_SECONDS ?? 180),
);
createServer(async (req, res) => {
  const reply = (status, data = {}) => {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(data));
  };
  if (
    req.method !== "POST" ||
    req.url !== "/" ||
    req.headers.authorization !== "Bearer " + token
  )
    return reply(403);
  try {
    let body = "";
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 5000) return reply(413);
    }
    await handle(JSON.parse(body), reply);
  } catch {
    reply(503);
  }
}).listen(3118, "127.0.0.1", () =>
  console.log("Local wallet link service ready"),
);
