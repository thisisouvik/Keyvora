"use client";
import { useEffect, useRef, useState } from "react";
import { hash } from "@stellar/stellar-sdk";
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { enrollmentContext } from "@keyvora/sdk/enrollment";
import {
  activationOperation,
  bindOperation,
  registry,
  RegistryClient,
  hex,
  type Binding,
} from "@keyvora/sdk/registry";
import { createBackup, withBackup, fileSize } from "./backup";
import { connect, authorize, checkWallet, Notice } from "./wallet";

const client = new RegistryClient();
const fingerprint = (key: Uint8Array) => hex(hash(key));
const pendingKey = (owner: string) => `keyvora:testnet:${owner}`;
export default function Enrollment() {
  const [local, setLocal] = useState(false);
  useEffect(
    () =>
      setLocal(
        window.isSecureContext &&
          ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname),
      ),
    [],
  );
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
        e instanceof Notice
          ? e.message
          : "Could not confirm testnet state. Check your connection and funded account, then refresh before retrying.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function refresh(address: string) {
    await checkWallet(address);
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
    if (live && key && fingerprint(key) !== hex(live.commitment)) {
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
    const bytes = new Uint8Array(await file.arrayBuffer());
    const pk = await withBackup(owner, bytes, password, (pk) => pk).catch(
      () => {
        throw new Notice("Check the password, backup file and wallet account.");
      },
    );
    const target = record ? hex(record.commitment) : expected;
    if (target && target !== fingerprint(pk))
      throw new Notice("This key does not match the expected fingerprint.");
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
        await checkWallet(owner);
        await client.checkDeployment();
        const { record: live } = await client.lookup(owner);
        if (
          live?.sealed ||
          live?.nonce !== record?.nonce ||
          (live && hex(live.commitment) !== fingerprint(key))
        )
          throw new Notice("The registry changed. Refresh status.");
        let op: ReturnType<typeof bindOperation>;
        if (live) {
          const bytes = await client.challenge(owner, live, key);
          const proof = await withBackup(owner, backup, password, (_, sk) =>
            ml_dsa65.sign(bytes, sk, { context: enrollmentContext }),
          ).catch(() => {
            throw new Notice("Check your backup password.");
          });
          op = activationOperation(owner, live, key, proof);
        } else op = bindOperation(owner, key);
        const prepared = await client.prepare(owner, op);
        say(`Review the ${live ? "seal" : "binding"} and fee in Varial.`);
        const signed = await authorize(owner, prepared);
        const id = hex(signed.hash());
        localStorage.setItem(
          pendingKey(owner),
          `${id}/${signed.timeBounds?.maxTime}`,
        );
        setTx(id);
        setWaiting(id);
        say("Waiting for ledger confirmation…");
        await client.submit(signed);
        await refresh(owner);
      },
    );
  }
  const sealed = record?.sealed;
  const step = sealed ? 4 : record && key ? 3 : key ? 2 : owner ? 1 : 0;
  const target = record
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
            "Bind your key",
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
          {!owner ? (
            <button
              type="button"
              disabled={busy}
              className="primary"
              onClick={() => run(async () => refresh(await connect()))}
            >
              Connect Varial →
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
                  Public fingerprint<code>{target}</code>
                </p>
              )}
              <fieldset disabled={busy}>
                {!waiting && !sealed && !key && (
                  <>
                    {!record && !expected && (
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
                        Restore a .kvbackup file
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
                        Restore locally →
                      </button>
                    </form>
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
                    {record ? (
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
                    <button type="submit" className="primary">
                      {record ? "Seal proof" : "Bind key"} →
                    </button>
                  </form>
                )}
                {sealed ? (
                  <>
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
