import { getCloudflareContext } from "@opennextjs/cloudflare";
import { createHash } from "node:crypto";

const budgets = { READ: 60, VAULT: 12, HEALTH: 30, INVALID: 30 };
type Group = keyof typeof budgets;
type Binding = { limit(input: { key: string }): Promise<{ success: boolean }> };
const local = new Map<Group, number>();
let reset = 0;

export async function throttle(request: Request, group: Group) {
  let env: Record<string, Binding> | undefined;
  try {
    env = getCloudflareContext().env as unknown as Record<string, Binding>;
  } catch {
    // Next start and Docker run outside Workers. Ignore spoofable client headers.
    if (
      process.env.NEXT_RUNTIME === "edge" ||
      globalThis.navigator?.userAgent === "Cloudflare-Workers"
    )
      throw Error("Worker context unavailable");
  }
  let wait = 60;
  if (env) {
    const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
    const key = createHash("sha256")
      .update("keyvora:" + ip)
      .digest("hex");
    if ((await env[group + "_LIMIT"].limit({ key })).success) return;
  } else {
    const now = Date.now();
    if (now >= reset) {
      reset = now + 60000;
      local.clear();
    }
    const count = (local.get(group) ?? 0) + 1;
    local.set(group, count);
    if (count <= budgets[group]) return;
    wait = Math.ceil((reset - now) / 1000);
  }
  return Response.json(
    { error: "rate_limited" },
    {
      status: 429,
      headers: { "Cache-Control": "no-store", "Retry-After": String(wait) },
    },
  );
}
