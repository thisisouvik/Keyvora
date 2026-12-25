import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { hex } from "@keyvora/sdk/registry";
import { connection, deployments, main } from "./config.mjs";
import { readPage, statements, pinned, interval } from "./import.mjs";

await main(async () => {
  const db = connection("IMPORT_DATABASE_URL");
  const reader = connection("DATABASE_URL");
  const client = await pinned();
  await assert.rejects(
    reader.query("UPDATE keyvora.checkpoints SET gap=true WHERE false"),
    { code: "42501" },
  );
  await assert.rejects(db.query("DELETE FROM keyvora.events WHERE false"), {
    code: "42501",
  });
  assert.deepEqual(interval(500, 502, 510), {
    start: 502,
    end: 511,
    gap: true,
  });
  assert.equal(interval(500, 501, 510).gap, false);
  assert.throws(() => interval(500, 400, 490));
  const streams = [];
  for (const d of deployments) {
    const snapshot = async () =>
      (
        await db.query(
          "SELECT through_ledger,gap,imported_at FROM keyvora.checkpoints WHERE contract=$1",
          [d.contract],
        )
      )[0];
    const before = await snapshot();
    const page = await readPage(db, client, d);
    assert.ok(page);
    // Check the gap inside a doomed transaction. Neither branch can commit.
    await assert.rejects(
      db.transaction([
        ...statements(db, { ...page, gap: true }),
        db.query(
          "SELECT CASE WHEN gap THEN 1/(through_ledger-through_ledger) ELSE contract::bigint END FROM keyvora.checkpoints WHERE contract=$1",
          [d.contract],
        ),
        db.query("SELECT 'rollback'::integer"),
      ]),
      { code: "22012" },
    );
    assert.deepEqual(await snapshot(), before);
    const races = await Promise.all(
      [1, 2].map(() => db.transaction(statements(db, page))),
    );
    assert.equal(races.flatMap((r) => r[2]).length, 1);
    const after = await snapshot();
    assert.equal(Number(after.through_ledger), page.through);
    assert.equal(after.gap, false);
    const replay = await readPage(db, client, d, true);
    assert.ok(!replay.gap && replay.rows.length);
    const events = () =>
      reader.query(
        "SELECT id FROM keyvora.events WHERE contract=$1 ORDER BY id",
        [d.contract],
      );
    const ids = await events();
    const projection = () =>
      reader.query(
        "SELECT account,id,revision,commitment FROM keyvora.latest_records WHERE contract=$1 ORDER BY account",
        [d.contract],
      );
    const original = await projection();
    await db.transaction(
      statements(db, { ...replay, rows: replay.rows.toReversed() }),
    );
    assert.deepEqual(await projection(), original);
    assert.deepEqual(await events(), ids);
    await db.transaction(statements(db, replay));
    assert.deepEqual(await events(), ids);
    assert.deepEqual(await snapshot(), after);
    assert.ok(replay.rows.every((row) => ids.some((i) => i.id === row.id)));
    streams.push({
      kind: d.kind,
      through: page.through,
      events: ids.length,
      replayed: replay.rows.length,
      gap: after.gap,
    });
    console.log(d.kind, "rollback, race and replay passed");
  }
  const accounts = await reader.query(
    "SELECT * FROM keyvora.latest_records ORDER BY account LIMIT 10",
  );
  assert.ok(accounts.length);
  for (const a of accounts) {
    const { record } = await client.lookup(a.account);
    assert.equal(hex(record.commitment), a.commitment);
    assert.equal(String(record.nonce), a.revision);
    const stamp = (s) => ({ ledger: s.ledger, time: String(s.time) });
    assert.deepEqual(
      {
        bound: stamp(record.bound),
        sealed: record.sealed && stamp(record.sealed),
      },
      a.details,
    );
  }
  const [usage] = await reader.query(
    "SELECT sum(pg_total_relation_size(oid))::int AS bytes FROM pg_class WHERE relnamespace='keyvora'::regnamespace AND relkind='r'",
  );
  const report = {
    checkedAt: new Date(),
    streams,
    accountsMatched: accounts.length,
    tableAndIndexBytes: usage.bytes,
    passed: [
      "reader write denied",
      "importer delete denied",
      "retention and reset boundaries",
      "transaction rollback",
      "concurrent retry",
      "duplicate replay",
      "reversed page preserves projection",
      "registry comparison",
    ],
  };
  writeFileSync(
    "evidence/phase5/verification.json",
    `${JSON.stringify(report, null, 2)}\n`,
  );
  console.log(report);
});
