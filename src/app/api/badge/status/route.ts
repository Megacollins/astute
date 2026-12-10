import { connection, type NextRequest } from "next/server";
import { badgeConfig, findBadgeOnChain, mintedOnChain } from "@/lib/server/badge";
import { getRecord } from "@/lib/server/badge-store";
import { isBase58Address } from "@/lib/server/solana";

export type BadgeStatus = {
  enabled: boolean;
  cluster: string;
  remaining: number | null;
  claimed: { asset: string; at: string } | null;
};

export async function GET(req: NextRequest) {
  await connection();
  const cfg = badgeConfig();
  const wallet = req.nextUrl.searchParams.get("wallet");
  let claimed: BadgeStatus["claimed"] = null;
  let remaining: number | null = null;
  try {
    if (wallet && isBase58Address(wallet)) {
      const r = await getRecord(wallet);
      if (r) claimed = { asset: r.asset, at: r.at };
      else if (cfg.configured) {
        const asset = await findBadgeOnChain(wallet);
        if (asset) claimed = { asset, at: "" };
      }
    }
    if (cfg.configured) remaining = Math.max(0, cfg.maxMints - (await mintedOnChain()));
  } catch {
    /* store not reachable: report as disabled */
  }
  return Response.json({ enabled: cfg.configured, cluster: cfg.cluster, remaining, claimed } satisfies BadgeStatus);
}
