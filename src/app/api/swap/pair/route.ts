import { connection } from "next/server";
import { getSwapPair, type SwapPair } from "@/lib/swap/pair";
import snapshot from "@/data/snapshots/swap-pair.json";
import { edgeCache } from "@/lib/server/edge-cache";

export type SwapPairResponse = SwapPair & { source: "live" | "snapshot" };

export async function GET() {
  await connection();
  try {
    const pair = await getSwapPair();
    return Response.json({ ...pair, source: "live" } satisfies SwapPairResponse, {
      // The CDN serves the last pair instantly and refreshes it in the background.
      headers: edgeCache(1800, 86400),
    });
  } catch (e) {
    const snap = snapshot as unknown as Partial<SwapPair>;
    if (snap.deep && snap.thin) return Response.json({ ...(snap as SwapPair), source: "snapshot" } satisfies SwapPairResponse);
    return Response.json({ error: "Live market data is unavailable right now.", detail: (e as Error).message }, { status: 503 });
  }
}
