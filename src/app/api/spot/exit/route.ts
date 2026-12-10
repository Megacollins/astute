import { connection, type NextRequest } from "next/server";
import { getQuote, MINTS } from "@/lib/server/jupiter";
import { isBase58Address } from "@/lib/server/solana";
import type { ExitQuote } from "@/lib/spot/types";

/**
 * "What would have happened", from real Jupiter quotes. Nothing is executed.
 *  - mode=buy:     spend $usd of USDC on the token, then sell all of it straight back.
 *  - mode=receive: you were "paid" `tokens` of this token; what do they sell for?
 */
export async function GET(req: NextRequest) {
  await connection();
  const q = req.nextUrl.searchParams;
  const mint = q.get("mint") ?? "";
  const mode = q.get("mode") === "receive" ? "receive" : "buy";
  const usd = Math.min(500, Math.max(1, Number(q.get("usd")) || 50));
  const tokens = Math.min(1e9, Math.max(0, Number(q.get("tokens")) || 0));
  const decimals = Math.min(18, Math.max(0, Math.round(Number(q.get("decimals")) || 0)));
  if (!isBase58Address(mint)) return Response.json({ error: "Invalid mint" }, { status: 400 });

  const out: ExitQuote = {
    mode,
    spentUsd: mode === "buy" ? usd : 0,
    tokens: mode === "receive" ? tokens : null,
    buy: { ok: false, tokensRaw: null, priceImpactPct: null },
    sell: { ok: false, backUsd: null, priceImpactPct: null },
    source: null,
    asOf: new Date().toISOString(),
  };

  if (mint === MINTS.USDC) {
    // The genuine USDC: nothing to swap, it is worth what it says.
    out.buy = { ok: true, tokensRaw: String(Math.round((mode === "buy" ? usd : tokens) * 1e6)), priceImpactPct: 0 };
    out.sell = { ok: true, backUsd: mode === "buy" ? usd : tokens, priceImpactPct: 0 };
    return Response.json(out);
  }

  let sellAmount: string | null = null;
  if (mode === "buy") {
    try {
      const buy = (await getQuote(MINTS.USDC, mint, String(Math.round(usd * 1e6)), 100)).value;
      out.buy = { ok: true, tokensRaw: buy.outAmount, priceImpactPct: buy.priceImpactPct };
      out.source = buy.source;
      sellAmount = buy.outAmount;
    } catch {
      return Response.json(out); // no route in
    }
  } else {
    if (!tokens || !q.get("decimals")) return Response.json({ error: "tokens and decimals are required" }, { status: 400 });
    sellAmount = BigInt(Math.round(tokens * 10 ** Math.min(decimals, 9))).toString() + "0".repeat(Math.max(0, decimals - 9));
    out.buy = { ok: true, tokensRaw: sellAmount, priceImpactPct: null };
  }

  try {
    const sell = (await getQuote(mint, MINTS.USDC, sellAmount, 100)).value;
    out.sell = { ok: true, backUsd: Number(sell.outAmount) / 1e6, priceImpactPct: sell.priceImpactPct };
    out.source ??= sell.source;
  } catch {
    /* no route back: it can't be sold through Jupiter right now */
  }
  return Response.json(out);
}
