export type Action = {
  kind: string;
  tx: string;
  ledger: number;
  time: number | null;
};
export type Position = {
  contract: string;
  state: string;
  amountStroops: string;
  remainingStroops: string;
  cutoff: number | null;
  recipient: string | null;
  deposit?: string;
  ledger?: number;
  time?: number | null;
  actions?: Action[] | null;
};

export function xlm(stroops: bigint) {
  const fraction = (stroops % 10000000n)
    .toString()
    .padStart(7, "0")
    .replace(/0+$/, "");
  return (
    (stroops / 10000000n).toLocaleString("en-US") +
    (fraction ? "." + fraction : "")
  );
}

export function totals(items: Position[]) {
  const amounts = { held: 0n, withdrawn: 0n, recovered: 0n, unclassified: 0n };
  for (const item of items) {
    const deposit = BigInt(item.amountStroops);
    const held = BigInt(item.remainingStroops);
    if (held < 0n || held > deposit) throw Error("Unexpected vault amount");
    amounts.held += held;
    if (item.state === "withdrawn" || item.state === "recovered")
      amounts[item.state] += deposit - held;
    else amounts.unclassified += deposit - held;
  }
  return amounts;
}

export function eligibility(v: Position, seal: number) {
  if (v.recipient || v.remainingStroops === "0")
    return v.state === "empty"
      ? "No deposit to recover."
      : "Settled. No further claim is available.";
  if (v.cutoff === null)
    return "Open. No recovery claim is needed. The owner can withdraw normally.";
  if (
    !Number.isSafeInteger(seal) ||
    seal < 1 ||
    !Number.isSafeInteger(v.cutoff) ||
    v.cutoff < 1
  )
    return "Timing unavailable. Refresh the vault.";
  return seal < v.cutoff
    ? "Timing qualifies, proof required. The vault decides the claim."
    : "Not eligible. The seal must precede the freeze.";
}
