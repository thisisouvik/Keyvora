import { getCloudflareContext } from "@opennextjs/cloudflare";
import { createNeonAuth } from "@neon/auth/next/server";
import { throttle } from "../v1/limits";

const reply = (status: number, data: object) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
  });
const fail = (status: number, error: string) => reply(status, { error });

async function profile(request: Request) {
  const write = request.method === "POST";
  try {
    const origin = new URL(request.url).origin;
    const allowed = process.env.KEYVORA_AUTH_ORIGIN;
    if (
      !allowed ||
      !process.env.NEON_AUTH_BASE_URL ||
      !process.env.NEON_AUTH_COOKIE_SECRET
    )
      return fail(503, "unavailable");
    if (
      origin !== allowed ||
      request.headers.get("host") !== new URL(allowed).host ||
      (write && request.headers.get("origin") !== allowed)
    )
      return fail(403, "origin");
    const limited = await throttle(request, write ? "INVALID" : "READ");
    if (limited) return limited;
    const auth = createNeonAuth({
      baseUrl: process.env.NEON_AUTH_BASE_URL,
      cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET },
      logLevel: "silent",
    });
    if (!write) {
      const result = await auth.getSession({
        query: { disableCookieCache: "true" },
      });
      if (result.error) return fail(503, "unavailable");
      const user = result.data?.user;
      return user
        ? reply(200, {
            name: user.name,
            email: user.email,
            verified: user.emailVerified,
          })
        : fail(401, "signed_out");
    }
    if (
      request.headers.get("content-type") !== "application/json" ||
      Number(request.headers.get("content-length") ?? Infinity) > 4096
    )
      return fail(400, "invalid");
    const body = await request.json().catch(() => null);
    if (!body) return fail(400, "invalid");
    const { action, password, code } = body;
    if (action === "wallet") {
      const { data, error } = await auth.getSession({
        query: { disableCookieCache: "true" },
      });
      if (error || !data?.user?.id || !data.session?.id)
        return fail(401, "signed_out");
      const local = allowed === "http://localhost:3117";
      const token = process.env.KEYVORA_LINK_TOKEN;
      if (local && !token) return fail(503, "unavailable");
      const options: RequestInit = {
        method: "POST",
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(20000),
        headers: local
          ? {
              "Content-Type": "application/json",
              Authorization: "Bearer " + token,
            }
          : { "Content-Type": "application/json" },
        body: JSON.stringify({
          owner: data.user.id,
          session: data.session.id,
          action: body.operation,
          address: body.address,
          signed: body.signed,
        }),
      };
      const upstream = local
        ? await fetch("http://127.0.0.1:3118/", options)
        : await (
            getCloudflareContext().env as unknown as {
              LINKS: { fetch: typeof fetch };
            }
          ).LINKS.fetch("https://links.internal/", options);
      return reply(upstream.status, await upstream.json());
    }
    if (action === "delete") {
      if (typeof password !== "string" || !password || password.length > 128)
        return fail(400, "invalid");
      const { data } = await auth.getSession({
        query: { disableCookieCache: "true" },
      });
      if (!data?.user) return fail(401, "signed_out");
      const result = await auth.deleteUser({ password });
      if (result.error) {
        return fail(400, "deletion");
      }
      const session = await auth.getSession({
        query: { disableCookieCache: "true" },
      });
      return session.error || session.data?.user
        ? fail(409, "deletion")
        : reply(200, { ok: true });
    }
    if (action === "logout") {
      const result = await auth.signOut();
      return result.error ? fail(503, "unavailable") : reply(200, { ok: true });
    }
    const email = typeof body.email === "string" ? body.email.trim() : "";
    if (email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
      return fail(400, "invalid");
    if (action === "send" || action === "verify") {
      if (
        action === "verify" &&
        (typeof code !== "string" || !/^\d{6}$/.test(code))
      )
        return fail(400, "code");
      const result =
        action === "verify"
          ? await auth.emailOtp.verifyEmail({ email, otp: code })
          : await auth.emailOtp.sendVerificationOtp({
              email,
              type: "email-verification",
            });
      if (result.error?.status === 429) return fail(429, "rate_limited");
      return result.error ? fail(400, "code") : reply(200, { ok: true });
    }
    if (
      !["signup", "login"].includes(action) ||
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 128
    )
      return fail(400, "invalid");
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (
      action === "signup" &&
      (name.length > 80 || !/\p{L}/u.test(name) || /\p{Cc}/u.test(name))
    )
      return fail(400, "name");
    const result =
      action === "signup"
        ? await auth.signUp.email({ email, password, name })
        : await auth.signIn.email({ email, password });
    if (result.error) {
      if (result.error.status === 429) return fail(429, "rate_limited");
      if (result.error.code === "EMAIL_NOT_VERIFIED")
        return fail(403, "verify");
      return fail(400, "denied");
    }
    return reply(200, { ok: true });
  } catch {
    return fail(503, "unavailable");
  }
}
export const GET = profile;
export const POST = profile;
