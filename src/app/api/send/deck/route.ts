import { connection } from "next/server";
import { getCoin } from "@/lib/server/coingecko";
import spotSnapshot from "@/data/snapshots/spot-deck.json";
import { edgeCache } from "@/lib/server/edge-cache";

export type SendDeckData = {
  /** A real, well-known token mint used for the "sent to a token address" mistake. */
  mint: { coinId: string; name: string; symbol: string; address: string; imageUrl: string | null };
  asOf: string;
  source: "live" | "snapshot";
};

export async function GET() {
  await connection();
  try {
    const r = await getCoin("bonk");
    const c = r.value;
    const address = c.platforms?.solana;
    if (!address) throw new Error("No Solana address listed");
    const body: SendDeckData = {
      mint: { coinId: c.id, name: c.name, symbol: c.symbol.toUpperCase(), address, imageUrl: c.image?.large ?? null },
      asOf: new Date(r.storedAt).toISOString(),
      source: "live",
    };
    return Response.json(body, { headers: edgeCache(3600, 86400) });
  } catch {
    const bonk = (spotSnapshot as { cases: Array<{ coinId: string; coinName: string; symbol: string; official: { address: string; imageUrl: string | null }; asOf: string }> }).cases.find((c) => c.coinId === "bonk");
    if (!bonk) return Response.json({ error: "Market data unavailable" }, { status: 503 });
    const body: SendDeckData = {
      mint: { coinId: bonk.coinId, name: bonk.coinName, symbol: bonk.symbol, address: bonk.official.address, imageUrl: bonk.official.imageUrl },
      asOf: bonk.asOf,
      source: "snapshot",
    };
    return Response.json(body);
  }
}
