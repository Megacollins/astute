import { connection, type NextRequest } from "next/server";
import { buildAllCases, buildDeck, deckFromSnapshot } from "@/lib/spot/cases";
import type { SpotDeck } from "@/lib/spot/types";
import snapshot from "@/data/snapshots/spot-deck.json";
import { edgeCache } from "@/lib/server/edge-cache";

export async function GET(req: NextRequest) {
  await connection();
  // Every buildable case, for refreshing the dated snapshot (scripts/snapshot.mjs). Local only:
  // it makes many API calls, so production never runs it.
  if (req.nextUrl.searchParams.get("all") === "1" && process.env.NODE_ENV !== "production") {
    return Response.json(await buildAllCases());
  }
  try {
    // The CDN serves the last deck instantly and rebuilds it in the background,
    // so visitors never wait for the ~10 s cold build.
    const deck = await buildDeck();
    return Response.json(deck, { headers: edgeCache(600, 86400) });
  } catch (e) {
    const snap = snapshot as unknown as SpotDeck | { cases: [] };
    if (snap.cases.length > 0) return Response.json(deckFromSnapshot(snap as SpotDeck) satisfies SpotDeck);
    return Response.json(
      { error: "Live market data is unavailable right now, and no recent example has been saved yet.", detail: (e as Error).message },
      { status: 503 },
    );
  }
}
