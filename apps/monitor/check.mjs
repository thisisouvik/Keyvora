import { inspectAccount } from "@keyvora/sdk/inspect";
const [cutoff, ...accounts] = process.argv.slice(2);
if (!/^\d+$/.test(cutoff) || accounts.length < 1 || accounts.length > 20)
  throw Error("Supply one cutoff ledger and 1–20 public accounts");
for (const account of new Set(accounts)) {
  try {
    const record = await inspectAccount(account, Number(cutoff));
    console.log(JSON.stringify(record));
    if (record.timing !== "before") process.exitCode ||= 1;
  } catch {
    console.error(
      JSON.stringify({
        row: accounts.indexOf(account) + 1,
        state: "unavailable",
      }),
    );
    process.exitCode = 2;
  }
}
