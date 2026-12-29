"use client";
import { useEffect, useRef, useState } from "react";
import {
  registry,
  RegistryClient,
  hex,
  type Binding,
} from "@keyvora/sdk/registry";
import { createBackup, fileSize } from "./backup";
import {
  prepareEnrollment,
  confirmEnrollment,
  verifyBackup,
  fingerprint,
  EnrollmentNotice,
} from "./operations";
import { connect, authorize, checkWallet, Notice } from "./wallet";

const client = new RegistryClient();

const pendingKey = (owner: string) => `keyvora:testnet:${owner}`;
export default function Enrollment() {
  const [local, setLocal] = useState(false);
  const [selection, setSelection] = useState("");
  useEffect(() => {
    setSelection(location.hash);
    setLocal(
      window.isSecureContext &&
        ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname),
    );
  }, []);
  const [replace, setReplace] = useState(false);
  const [verified, setVerified] = useState(false);
  const [owner, setOwner] = useState("");
  const [record, setRecord] = useState<Binding | null>(null);
  const [expected, setExpected] = useState("");
  const [key, setKey] = useState<Uint8Array>();
  const [backup, setBackup] = useState<Uint8Array<ArrayBuffer>>();
  const [message, say] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [waiting, setWaiting] = useState("");
  const [tx, setTx] = useState("");
  async function run(task: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    say("Checking testnet…");
    try {
      await task();
    } catch (e) {
      say(
        e instanceof Notice || e instanceof EnrollmentNotice
          ? e.message
          : "Could not confirm testnet state. Check your connection and funded account, then refresh before retrying.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function checkSession(address: string) {
    const selected = selection;
    if (selected !== location.hash)
      throw new Notice("Account selection changed. Reload before continuing.");
    if (
      selected &&
      (selected !== `#account/${address}` ||
        sessionStorage.getItem("keyvora:wallet:testnet") !==
          `varial/${address}`)
    )
      throw new Notice(
        "The dashboard account changed. Return to the dashboard and reconnect Varial.",
      );
    await checkWallet(address);
  }
  async function refresh(address: string) {
    await checkSession(address);
    await client.checkDeployment();
    const { record: live, ledger } = await client.lookup(address);
    const pending = localStorage.getItem(pendingKey(address));
    let unresolved = "";
    if (pending) {
      const [id, expires] = pending.split("/");
      const result = await client.server.getTransaction(id);
      if (
        (result.status === "NOT_FOUND" &&
          Number(expires) >= result.latestLedgerCloseTime) ||
        (result.status === "SUCCESS" && result.ledger > ledger)
      )
        unresolved = id;
      else localStorage.removeItem(pendingKey(address));
      setTx(id);
    }
    setWaiting(unresolved);
    setRecord(live);
    setOwner(address);
    if (live?.sealed || live?.nonce !== record?.nonce) {
      setReplace(false);
      setVerified(false);
      setExpected("");
    }
    if (
      live?.sealed ||
      (live && key && fingerprint(key) !== hex(live.commitment))
    ) {
      setKey(undefined);
      setBackup(undefined);
    }
    say(
      unresolved
        ? "Confirmation pending. Refresh before retrying."
        : live?.sealed
          ? "Sealed on Stellar testnet."
          : live
            ? "Pending binding found."
            : "No binding yet.",
    );
  }
  async function generate(password: string) {
    if (password.trim().length < 12)
      throw new Notice(
        "Use at least 12 characters, excluding surrounding spaces.",
      );
    await checkSession(owner);
    say("Encrypting locally…");
    const { file, publicKey } = await createBackup(owner, password);
    setExpected(fingerprint(publicKey));
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([file], { type: "application/octet-stream" }),
    );
    link.download = `keyvora-${owner.slice(0, 8)}.kvbackup`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    say("Open the downloaded file below to verify your backup.");
  }
  async function restore(file: File, password: string) {
    if (file.size !== fileSize) throw new Notice("Choose a Keyvora backup.");
    await checkSession(owner);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const target = record && !replace ? hex(record.commitment) : expected;
    setVerified(false);
    const pk = await verifyBackup(owner, bytes, password, target);
    if (record?.sealed) {
      await client.checkDeployment();
      const { record: live } = await client.lookup(owner);
      if (
        !live?.sealed ||
        live.nonce !== record.nonce ||
        hex(live.commitment) !== fingerprint(pk)
      )
        throw new Notice("The registry changed. Refresh status.");
      setVerified(true);
      say("Backup verified locally against the sealed key.");
      return;
    }
    setKey(pk);
    setBackup(bytes);
    say("Backup verified locally.");
  }
  async function submit(password: string) {
    if (!key || !backup) return;
    await navigator.locks.request(
      pendingKey(owner),
      { ifAvailable: true },
      async (held) => {
        if (!held || localStorage.getItem(pendingKey(owner)))
          throw new Notice(
            "Another submission may be pending. Refresh status.",
          );
        await checkSession(owner);
        const sealing = !!record && !replace;
        const prepared = await prepareEnrollment(
          client,
          owner,
          record,
          key,
          backup,
          password,
          replace,
        );
        say(`Review the ${sealing ? "seal" : "binding"} and fee in Varial.`);
        const signed = await authorize(owner, prepared);
        await checkSession(owner);
        const id = hex(signed.hash());
        localStorage.setItem(
          pendingKey(owner),
          `${id}/${signed.timeBounds?.maxTime}`,
        );
        setTx(id);
        setWaiting(id);
        say("Waiting for ledger confirmation…");
        const receipt = await client.submit(signed);
        await confirmEnrollment(client, owner, receipt, key, record, sealing);
        await refresh(owner);
      },
    );
  }
  const sealed = record?.sealed;
  const step = sealed
    ? 4
    : record && key && !replace
      ? 3
      : key
        ? 2
        : owner
          ? 1
          : 0;
  const target =
    record && !replace
      ? hex(record.commitment)
      : key
        ? fingerprint(key)
        : expected;
  return (
    <div className="enroll-card">
      <small>
        {
          ["01 · Connect", "02 · Backup", "03 · Bind", "04 · Seal", "Receipt"][
            step
          ]
        }
      </small>
      <h2>
        {
          [
            "Connect your wallet",
            "Verify a backup",
            replace ? "Replace pending key" : "Bind your key",
            "Seal your proof",
            "Key sealed",
          ][step]
        }
      </h2>
      {!local ? (
        <p>
          Signing is restricted to local review. You can still check public
          receipts.
        </p>
      ) : (
        <>
          {selection && !owner && (
            <p>
              Dashboard account<code>{selection.slice(9)}</code>
            </p>
          )}
          {!owner ? (
            <button
              type="button"
              disabled={busy}
              className="primary"
              onClick={() => run(async () => refresh(await connect()))}
            >
              {selection ? "Confirm Varial account" : "Connect Varial"} →
            </button>
          ) : (
            <>
              <p>
                Wallet account<code>{owner}</code>
              </p>
              <details>
                <summary>Testnet registry</summary>
                <code>{registry.contract}</code>
              </details>
              {target && (
                <p>
                  {replace ? "New fingerprint" : "Public fingerprint"}
                  <code>{target}</code>
                </p>
              )}
              {replace && record && (
                <p>
                  Current pending fingerprint
                  <code>{hex(record.commitment)}</code>
                </p>
              )}
              <fieldset disabled={busy}>
                {replace && !waiting && (
                  <button
                    type="button"
                    className="link"
                    onClick={() => {
                      setReplace(false);
                      setExpected("");
                      setKey(undefined);
                      setBackup(undefined);
                      say("Replacement cancelled.");
                    }}
                  >
                    Cancel replacement
                  </button>
                )}
                {!waiting && !key && (
                  <>
                    {record && !sealed && !replace && (
                      <button
                        type="button"
                        className="link"
                        onClick={() => {
                          setReplace(true);
                          say(
                            "Create a new backup to replace the pending key.",
                          );
                        }}
                      >
                        Replace pending key
                      </button>
                    )}
                    {replace && (
                      <p>
                        The previous backup will no longer match this binding.
                        The current binding remains pending until the new
                        binding is confirmed.
                      </p>
                    )}
                    {(!record || replace) && !expected && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const form = e.currentTarget;
                          const password = form.pass.value;
                          form.reset();
                          run(() => generate(password));
                        }}
                      >
                        <label>
                          New backup password · 12+ characters
                          <input
                            type="password"
                            name="pass"
                            autoComplete="new-password"
                            minLength={12}
                            required
                          />
                        </label>
                        <button type="submit" className="primary">
                          Create encrypted backup ↓
                        </button>
                      </form>
                    )}
                    {(!replace || expected) && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const form = e.currentTarget;
                          const file = form.backup.files[0];
                          const password = form.pass.value;
                          form.pass.value = "";
                          run(() => restore(file, password));
                        }}
                      >
                        <label>
                          {sealed
                            ? "Check a .kvbackup file"
                            : "Restore a .kvbackup file"}
                          <input
                            type="file"
                            name="backup"
                            accept=".kvbackup"
                            required
                          />
                        </label>
                        <label>
                          Backup password
                          <input
                            type="password"
                            name="pass"
                            autoComplete="off"
                            required
                          />
                        </label>
                        <button type="submit" className="primary">
                          {sealed ? "Verify backup" : "Restore locally"} →
                        </button>
                      </form>
                    )}
                  </>
                )}
                {!waiting && !sealed && key && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const form = e.currentTarget;
                      const password = form.pass?.value ?? "";
                      form.reset();
                      run(() => submit(password));
                    }}
                  >
                    {record && !replace ? (
                      <>
                        <p>
                          Sealing publishes your public key and proof. A sealed
                          key cannot be replaced. Losing the backup or password
                          prevents future proofs.
                        </p>
                        <label>
                          Backup password
                          <input
                            type="password"
                            name="pass"
                            autoComplete="off"
                            required
                          />
                        </label>
                        <label>
                          <input type="checkbox" required /> I understand the
                          seal is permanent.
                        </label>
                      </>
                    ) : (
                      <p>
                        Check the account and fingerprint before approving the
                        binding.
                      </p>
                    )}
                    {replace && (
                      <label>
                        <input type="checkbox" required /> I understand this
                        replaces my pending key.
                      </label>
                    )}
                    <button type="submit" className="primary">
                      {replace
                        ? "Replace binding"
                        : record
                          ? "Seal proof"
                          : "Bind key"}{" "}
                      →
                    </button>
                  </form>
                )}
                {sealed ? (
                  <>
                    {verified && <p>Backup matches the sealed fingerprint.</p>}
                    <p>
                      Revision {String(record.nonce)} · Ledger {sealed.ledger}
                    </p>
                    <a className="primary" href={`/#account/${owner}`}>
                      Open shareable receipt →
                    </a>
                  </>
                ) : (
                  <button
                    type="button"
                    className="link"
                    onClick={() => run(() => refresh(owner))}
                  >
                    Refresh status
                  </button>
                )}
                <button
                  type="button"
                  className="link"
                  onClick={() => location.reload()}
                >
                  Start over
                </button>
                <a className="link" href="/dashboard">
                  Back to dashboard
                </a>
              </fieldset>
              {tx && (
                <a
                  href={`https://stellar.expert/explorer/testnet/tx/${tx}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Inspect transaction ↗
                </a>
              )}
            </>
          )}
          <output aria-live="polite">{message}</output>
        </>
      )}
    </div>
  );
}
