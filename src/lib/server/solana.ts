import "server-only";
import { cached, TTL } from "./cache";

const RPC = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";

export type AccountKind = "wallet" | "token-mint" | "token-account" | "program" | "other-program-account" | "unused";

const SYSTEM_PROGRAM = "11111111111111111111111111111111";
const TOKEN_PROGRAMS = new Set([
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
  "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
]);

type AccountInfo = {
  owner: string;
  executable: boolean;
  lamports: number;
  data: { program?: string; parsed?: { type?: string } } | unknown;
} | null;

async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const res = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  const j = (await res.json()) as { result?: T; error?: { message: string } };
  if (j.error) throw new Error(j.error.message);
  return j.result as T;
}

/** Classifies an address so Send Safely can tell a wallet from a token mint. */
export function classifyAddress(address: string) {
  return cached<{ kind: AccountKind; owner: string | null }>(`sol:${address}`, TTL.account, async () => {
    const r = await rpc<{ value: AccountInfo }>("getAccountInfo", [address, { encoding: "jsonParsed" }]);
    const v = r.value;
    if (!v) return { kind: "unused", owner: null };
    if (v.executable) return { kind: "program", owner: v.owner };
    if (v.owner === SYSTEM_PROGRAM) return { kind: "wallet", owner: v.owner };
    if (TOKEN_PROGRAMS.has(v.owner)) {
      const t = (v.data as { parsed?: { type?: string } })?.parsed?.type;
      return { kind: t === "mint" ? "token-mint" : "token-account", owner: v.owner };
    }
    return { kind: "other-program-account", owner: v.owner };
  });
}

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const isBase58Address = (s: string) => BASE58.test(s);
