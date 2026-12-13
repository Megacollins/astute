import { connection } from "next/server";
import { GRADUATES_CLUSTER, recentGraduates, type Graduate } from "@/lib/server/graduates";
import { edgeCache } from "@/lib/server/edge-cache";

export type RecentGraduates = { cluster: string; graduates: Graduate[] };

/** The latest badges minted, straight from the chain. Empty until someone graduates. */
export async function GET() {
  await connection();
  try {
    const graduates = await recentGraduates(5);
    return Response.json({ cluster: GRADUATES_CLUSTER, graduates } satisfies RecentGraduates, {
      headers: edgeCache(60, 300),
    });
  } catch {
    // The RPC didn't answer: show nothing rather than something made up.
    return Response.json({ cluster: GRADUATES_CLUSTER, graduates: [] } satisfies RecentGraduates);
  }
}
