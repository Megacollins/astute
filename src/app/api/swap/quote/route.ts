import { connection, type NextRequest } from "next/server";
import { getQuote, MINTS } from "@/lib/server/jupiter";
import { isBase58Address } from "@/lib/server/solana";

export type SwapQuoteResponse = {
  mint: string;
  sol: number;
  outRaw: string;
  /** Output of a tiny 0.01 SOL quote at the same moment: the "small trade" rate. */
  refOutRaw: string | null;
  /** Minimum received after 1% slippage protection. */
  minOutRaw: string;
  slippageBps: number;
  priceImpactPct: number | null;
  route: string[];
  source: string;
  asOf: string;
};

const SLIPPAGE_BPS = 100;
const REF_LAMPORTS = 10_000_000; // 0.01 SOL

/** A real Jupiter quote for swapping `sol` SOL into `mint`. Nothing is executed. */
export async function GET(req: NextRequest) {
  await connection();
  const q = req.nextUrl.searchParams;
  const mint = q.get("mint") ?? "";
  const sol = Number(q.get("sol"));
  if (!isBase58Address(mint)) return Response.json({ error: "Invalid mint" }, { status: 400 });
  if (![1, 5, 10, 25, 50].includes(sol)) return Response.json({ error: "Amount must be 1, 5, 10, 25 or 50 SOL" }, { status: 400 });

  try {
    const r = (await getQuote(MINTS.SOL, mint, String(sol * 1e9), SLIPPAGE_BPS)).value;
    const ref = await getQuote(MINTS.SOL, mint, String(REF_LAMPORTS), SLIPPAGE_BPS).then((x) => x.value, () => null);
    const body: SwapQuoteResponse = {
      mint,
      sol,
      outRaw: r.outAmount,
      refOutRaw: ref?.outAmount ?? null,
      minOutRaw: r.otherAmountThreshold,
      slippageBps: r.slippageBps,
      priceImpactPct: r.priceImpactPct,
      route: r.routeLabels,
      source: r.source,
      asOf: new Date().toISOString(),
    };
    return Response.json(body);
  } catch {
    return Response.json({ error: "Jupiter couldn't quote this swap right now." }, { status: 502 });
  }
}
