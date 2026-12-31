"use client";
import { useEffect, useRef, useState } from "react";
import WalletLinks from "./wallet-links";

type User = { name: string; email: string; verified: boolean };
type Action = "signup" | "login" | "verify" | "send" | "logout";
const notices: Record<string, string> = {
  name: "Enter your name using at least one letter.",
  denied: "Check your details or try signing in with your existing account.",
  invalid: "Use a valid email and a password of 8 to 128 characters.",
  code: "Check your email and code, or request a new code.",
  rate_limited: "Too many attempts. Please wait a minute before retrying.",
  unavailable:
    "Account access is unavailable. You can still use the public dashboard.",
  origin: "Open the configured Keyvora address to use your account.",
};
async function current() {
  const res = await fetch("/api/profile", {
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (res.status === 401) return null;
  if (!res.ok) throw Error();
  return (await res.json()) as User;
}

export default function Profile() {
  const channelRef = useRef<BroadcastChannel | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [mode, setMode] = useState<"signup" | "login" | "verify">("signup");
  const [pending, setPending] = useState<Action>();
  const [name, setName] = useState("");
  const [visible, setVisible] = useState(false);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(true);
  const [message, say] = useState("");
  const [sent, setSent] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    const channel = new BroadcastChannel("keyvora-profile");
    channelRef.current = channel;
    channel.onmessage = () => location.reload();
    current()
      .then((u) => {
        if (active) {
          setUser(u);
          setReady(true);
        }
      })
      .catch(() => {
        if (active) say(notices.unavailable);
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      channel.close();
      active = false;
    };
  }, []);
  async function submit(action: Action, value?: string) {
    if (busy) return;
    let accepted = false;
    setPending(action);
    setBusy(true);
    say("");
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          name: action === "signup" ? name.trim() : undefined,
          email: action === "logout" ? undefined : (user?.email ?? email),
          password: ["signup", "login"].includes(action) ? value : undefined,
          code: action === "verify" ? value : undefined,
        }),
        signal: AbortSignal.timeout(25000),
      });
      const result = await res.json();
      if (result.error === "verify") {
        setMode("verify");
        say("Verify your email before signing in.");
        return;
      }
      if (!res.ok) {
        if (action === "send" || action === "verify") {
          say(
            res.status === 429
              ? notices.rate_limited
              : action === "send"
                ? "Could not send the code. Try again in a minute."
                : "Check the six-digit code or request a new one.",
          );
          return;
        }
        say(
          result.error === "denied" && action === "signup"
            ? "We couldn’t create your account. If you’ve already registered, sign in with this email."
            : (notices[result.error] ?? notices.unavailable),
        );
        return;
      }
      if (action === "send") {
        setSent(true);
        say("Check your inbox for a verification code.");
        return;
      }
      accepted = true;
      setSent(false);
      channelRef.current?.postMessage("changed");
      if (action === "logout") {
        setName("");
        setUser(null);
        setMode("login");
        setEmail("");
      }
      const session = await current();
      setUser(session);
      if (action === "logout") {
        say(session ? "Sign-out could not be confirmed." : "Signed out.");
        return;
      }
      if (!session) {
        if (action === "signup") {
          setMode("verify");
          say("Check your inbox. If you need a code, request one below.");
        } else {
          setMode("login");
          say(
            action === "verify"
              ? "Email verified. Sign in to continue."
              : "No active session. Allow cookies and try again.",
          );
        }
      } else {
        setMode("login");
        setEmail(session.email);
        if (action === "verify" && !session.verified) {
          setSent(true);
          say("Verification pending. Refresh to check your email status.");
        }
      }
    } catch {
      say(
        accepted
          ? "Your request went through. Refresh to check your session."
          : "Connection interrupted. Try again or open the dashboard.",
      );
    } finally {
      setBusy(false);
    }
  }
  const verifying = mode === "verify" && !user;
  const signup = mode === "signup" && !user;
  const title = verifying
    ? "Verify email"
    : user
      ? "Your profile"
      : signup
        ? "Create account"
        : "Sign in";
  const working = {
    signup: "Creating account…",
    login: "Signing in…",
    verify: "Verifying email…",
    send: "Sending code…",
    logout: "Signing out…",
  };
  function changeMode(next: typeof mode) {
    say("");
    setVisible(false);
    setMode(next);
  }
  return (
    <section aria-busy={busy}>
      <h1>{ready ? title : "Your account"}</h1>
      {ready && !user && !verifying && (
        <p>
          {signup
            ? "Use your email to set up a Keyvora profile."
            : "Welcome back. Enter your email and password."}
        </p>
      )}
      {user && !verifying && (
        <div className="identity">
          <strong dir="auto">{user.name}</strong>
          <p>{user.email}</p>
          <span>{user.verified ? "Email verified" : "Email unverified"}</span>
        </div>
      )}
      {verifying && <p>Enter the six-digit code sent to your email.</p>}

      {ready && (!user || verifying) && (
        <form
          key={mode}
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const fields = new FormData(form);
            const value = String(fields.get("value") ?? "");
            if (signup && !/\p{L}/u.test(name.trim())) {
              say(notices.name);
              form.querySelector<HTMLInputElement>("#profile-name")?.focus();
              return;
            }
            if (signup && fields.get("confirm") !== value) {
              say("Passwords don’t match. Re-enter the second password.");
              form.querySelector<HTMLInputElement>("#confirm")?.focus();
              return;
            }
            setVisible(false);
            void submit(mode, value);
          }}
        >
          {signup && (
            <label>
              Name
              <input
                id="profile-name"
                name="name"
                placeholder="Your name"
                required
                maxLength={80}
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          )}
          <label>
            Email address
            <input
              type="email"
              name="email"
              placeholder="you@example.com"
              autoComplete="email"
              required
              maxLength={254}
              readOnly={!!user}
              disabled={busy}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          {verifying ? (
            <label>
              Verification code
              <input
                required
                name="value"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
              />
            </label>
          ) : (
            <>
              <div className="pass-label">
                <label htmlFor="password">Password</label>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setVisible(!visible)}
                  aria-controls={signup ? "password confirm" : "password"}
                >
                  {visible ? "Hide" : "Show"}{" "}
                  {signup ? "passwords" : "password"}
                </button>
              </div>
              <input
                id="password"
                required
                name="value"
                type={visible ? "text" : "password"}
                autoComplete={signup ? "new-password" : "current-password"}
                minLength={8}
                maxLength={128}
                aria-describedby={signup ? "pass-help" : undefined}
              />
              {signup && (
                <>
                  <p id="pass-help">Use at least 8 characters.</p>
                  <label>
                    Confirm password
                    <input
                      id="confirm"
                      required
                      name="confirm"
                      type={visible ? "text" : "password"}
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={128}
                    />
                  </label>
                </>
              )}
            </>
          )}
          <button disabled={busy} type="submit" className="primary">
            {busy && pending === mode ? working[mode] : title}
          </button>
          {verifying && (
            <button
              className="secondary"
              disabled={busy || !email}
              type="button"
              onClick={() => submit("send")}
            >
              Send verification code
            </button>
          )}
        </form>
      )}
      {user && !user.verified && (
        <div className="email-verification">
          {!sent ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setEmail(user.email);
                void submit("send");
              }}
            >
              Send verification code
            </button>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const code = String(
                  new FormData(event.currentTarget).get("otp"),
                );
                void submit("verify", code);
              }}
            >
              <label>
                Six-digit email code
                <input
                  name="otp"
                  required
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                />
              </label>
              <button className="primary" type="submit" disabled={busy}>
                Verify email
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => submit("send")}
              >
                Resend code
              </button>
            </form>
          )}
        </div>
      )}
      {user && message && <p role="status">{message}</p>}
      {user && <WalletLinks key={user.email} />}
      {user && !verifying && (
        <details>
          <summary>Account deletion</summary>
          <p>
            Your links and alerts will be removed immediately. An administrator
            will finish deleting your account. Your Stellar deposits stay
            on-chain.
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget;
              if (
                !window.confirm(
                  "Remove links and alerts and request permanent account deletion?",
                )
              )
                return;
              form.reset();
              setBusy(true);
              say("");
              try {
                const response = await fetch("/api/profile", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "delete" }),
                });
                if (!response.ok) throw Error();
                channelRef.current?.postMessage("changed");
                const result = await response.json();
                if (result.pending) {
                  if (result.signedOut) setUser(null);
                  setMode("login");
                  setEmail("");
                  setReady(true);
                  say(
                    result.signedOut
                      ? "Deletion requested. You are signed out."
                      : "Deletion requested. Sign out again to end your session.",
                  );
                }
              } catch {
                say(
                  "Could not confirm your request. Refresh and check your profile.",
                );
                setBusy(false);
              }
            }}
          >
            <button disabled={busy} type="submit" className="secondary">
              Request account deletion
            </button>
          </form>
        </details>
      )}
      {user && !verifying && (
        <a className="secondary" href="/dashboard">
          Open dashboard
        </a>
      )}
      {user && (
        <button
          className="secondary"
          type="button"
          disabled={busy}
          onClick={() => submit("logout")}
        >
          Sign out
        </button>
      )}
      <p role="status">
        {busy
          ? !pending
            ? "Checking your session…"
            : pending === mode
              ? ""
              : working[pending]
          : user
            ? ""
            : message}
      </p>
      {!ready && !busy && (
        <button
          className="secondary"
          type="button"
          onClick={() => location.reload()}
        >
          Try again
        </button>
      )}
      {ready && !user && (
        <p className="profile-switch">
          {mode === "login" ? "New to Keyvora?" : "Already registered?"}{" "}
          <button
            disabled={busy}
            type="button"
            onClick={() => changeMode(mode === "login" ? "signup" : "login")}
          >
            {mode === "login" ? "Create an account" : "Sign in"}
          </button>
        </p>
      )}
    </section>
  );
}
