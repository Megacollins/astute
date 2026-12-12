import "server-only";
import { cached } from "./cache";

/**
 * Recent graduates, read from the chain: every badge mint is a transaction on the
 * "Astute Graduates" collection. Nothing here is stored or invented.
 */
export type Graduate = { wallet: string; asset: string; signature: string; at: string };

const CLUSTER = process.env.BADGE_CLUSTER === "devnet" ? "devnet" : "mainnet";
const RPC =
  CLUSTER === "devnet"
    ? process.env.SOLANA_DEVNET_RPC_URL || "https://api.devnet.solana.com"
    : process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
const COLLECTION = CLUSTER === "devnet" ? process.env.BADGE_COLLECTION_DEVNET : process.env.BADGE_COLLECTION;
const CORE = "CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d";
/** Badges minted before this were the developer's own test claims, not graduates. */
const SINCE = Date.parse(process.env.BADGE_GRADUATES_SINCE || "2026-12-12T00:00:00Z");

async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const res = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  const j = (await res.json()) as { result?: T; error?: { message: string } };
  if (j.error) throw new Error(j.error.message);
  return j.result as T;
}

type Sig = { signature: string; blockTime: number | null; err: unknown };
type Tx = { transaction: { message: { instructions: Array<{ programId: string; accounts?: string[] }> } } } | null;

export async function recentGraduates(limit = 5): Promise<Graduate[]> {
  if (!COLLECTION) return [];
  const r = await cached("badge:recent", 60_000, async () => {
    const sigs = await rpc<Sig[]>("getSignaturesForAddress", [COLLECTION, { limit: 25 }]);
    const fresh = sigs.filter((s) => !s.err && s.blockTime && s.blockTime * 1000 >= SINCE).slice(0, limit * 2);
    const out: Graduate[] = [];
    for (const s of fresh) {
      const tx = await rpc<Tx>("getTransaction", [s.signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }]);
      // Metaplex Core "create": [asset, collection, authority, payer, owner, …]
      const ix = tx?.transaction.message.instructions.find((i) => i.programId === CORE && i.accounts?.[1] === COLLECTION);
      if (!ix?.accounts || ix.accounts.length < 5) continue;
      out.push({ asset: ix.accounts[0], wallet: ix.accounts[4], signature: s.signature, at: new Date(s.blockTime! * 1000).toISOString() });
      if (out.length >= limit) break;
    }
    return out;
  });
  return r.value;
}

export const GRADUATES_CLUSTER = CLUSTER;
