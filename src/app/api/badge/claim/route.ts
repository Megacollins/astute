import { connection, type NextRequest } from "next/server";
import { claimBadge, ClaimError, CLUSTER, verifySignedClaim } from "@/lib/server/badge";
import { isBase58Address } from "@/lib/server/solana";

export type ClaimResponse =
  | { ok: true; asset: string; signature: string; cluster: string; already: boolean; explorer: string }
  | { ok: false; code: string; error: string };

const explorer = (asset: string) => `https://solscan.io/token/${asset}${CLUSTER === "devnet" ? "?cluster=devnet" : ""}`;

/**
 * Claim a graduation badge. The learner proves they own the wallet by signing a
 * plain message (free, can't move funds). One badge per wallet, hard-capped.
 */
export async function POST(req: NextRequest) {
  await connection();
  let body: { wallet?: string; message?: string; signature?: string };
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, code: "bad_request", error: "Invalid request." } satisfies ClaimResponse, { status: 400 });
  }
  const { wallet = "", message = "", signature = "" } = body;
  if (!isBase58Address(wallet) || !message || !signature)
    return Response.json({ ok: false, code: "bad_request", error: "Missing wallet, message or signature." } satisfies ClaimResponse, { status: 400 });

  try {
    verifySignedClaim(wallet, message, signature);
    const site = (process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin).replace(/\/$/, "");
    const r = await claimBadge(wallet, `${site}/api/badge/metadata`);
    return Response.json({
      ok: true,
      asset: r.asset,
      signature: r.signature,
      cluster: r.cluster,
      already: Boolean(r.already),
      explorer: explorer(r.asset),
    } satisfies ClaimResponse);
  } catch (e) {
    if (e instanceof ClaimError) return Response.json({ ok: false, code: e.code, error: e.message } satisfies ClaimResponse, { status: e.status });
    console.error("[badge] claim failed", e);
    return Response.json({ ok: false, code: "mint_failed", error: "Minting didn't go through. Please try again in a minute." } satisfies ClaimResponse, { status: 502 });
  }
}
