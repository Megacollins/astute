import { connection } from "next/server";
import { buildDeck } from "@/lib/spot/cases";
import type { SpotDeck } from "@/lib/spot/types";
import snapshot from "@/data/snapshots/spot-deck.json";

export async function GET() {
  await connection();
  try {
    const deck = await buildDeck();
    return Response.json(deck, { headers: { "cache-control": "public, s-maxage=120, stale-while-revalidate=600" } });
  } catch (e) {
    const snap = snapshot as unknown as SpotDeck | { cases: [] };
    if (snap.cases.length > 0) return Response.json({ ...(snap as SpotDeck), source: "snapshot" } satisfies SpotDeck);
    return Response.json(
      { error: "Live market data is unavailable right now, and no recent example has been saved yet.", detail: (e as Error).message },
      { status: 503 },
    );
  }
}
