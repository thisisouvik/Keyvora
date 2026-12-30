const key = (owner: string) => "keyvora:observed:testnet:" + owner;
export function forget(owner: string) {
  try {
    localStorage.removeItem(key(owner));
    return true;
  } catch {
    return false;
  }
}
export function remembered(owner: string): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(key(owner)) ?? "[]");
    return Array.isArray(list)
      ? list
          .filter((id) => typeof id === "string" && /^C[A-Z2-7]{55}$/.test(id))
          .slice(0, 5)
      : [];
  } catch {
    return [];
  }
}
// Hints only. The dashboard checks every address again before showing it.
export function remember(owner: string, contract: string) {
  try {
    localStorage.setItem(
      key(owner),
      JSON.stringify(
        [...new Set([contract, ...remembered(owner)])].slice(0, 5),
      ),
    );
    return true;
  } catch {
    return false;
  }
}
