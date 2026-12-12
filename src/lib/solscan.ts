/** Where anyone can check a Solana address or transaction for themselves. */
export function solscan(address: string, opts: { cluster?: "devnet"; kind?: "token" | "account" | "tx" } = {}) {
  const path = opts.kind === "tx" ? "tx" : opts.kind === "account" ? "account" : "token";
  return `https://solscan.io/${path}/${address}${opts.cluster === "devnet" ? "?cluster=devnet" : ""}`;
}
