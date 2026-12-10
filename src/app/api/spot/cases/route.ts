import { connection } from "next/server";
import { buildDeck } from "@/lib/spot/cases";
import type { SpotDeck } from "@/lib/spot/types";
import snapshot from "@/data/snapshots/spot-deck.json";

export async function GET() {
  await connection();
  try {
    // The CDN serves the last deck instantly and rebuilds it in the background,
    // so visitors never wait for the ~10 s cold build.
    const deck = await buildDeck();
    return Response.json(deck, { headers: { "cache-control": "public, s-maxage=600, stale-while-revalidate=86400" } });
  } catch (e) {
    const snap = snapshot as unknown as SpotDeck | { cases: [] };
    if (snap.cases.length > 0) return Response.json({ ...(snap as SpotDeck), source: "snapshot" } satisfies SpotDeck);
    return Response.json(
      { error: "Live market data is unavailable right now, and no recent example has been saved yet.", detail: (e as Error).message },
      { status: 503 },
    );
  }
}
