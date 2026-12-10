import "server-only";
import { cached, TTL } from "./cache";

const KEY = process.env.JUPITER_API_KEY;

export type Quote = {
  source: "jupiter-v1-quote" | "jupiter-v2-order";
  inputMint: string;
  outputMint: string;
  inAmount: string;
  outAmount: string;
  /** Minimum received after slippage (v1). Equals outAmount on v2 RFQ routes. */
  otherAmountThreshold: string;
  slippageBps: number;
  priceImpactPct: number | null;
  routeLabels: string[];
};

type RawRoute = { swapInfo?: { label?: string } };
type RawQuote = {
  inputMint: string;
  outputMint: string;
  inAmount: string;
  outAmount: string;
  otherAmountThreshold: string;
  slippageBps: number;
  priceImpactPct?: string | null;
  routePlan?: RawRoute[];
  error?: string;
  errorCode?: string;
};

/**
 * Keyless Jupiter allows 0.5 requests/second (1/s with a free key). All quote
 * calls go through this queue so bursts wait their turn instead of failing.
 */
const MIN_GAP_MS = KEY ? 1_050 : 2_050;
let nextSlot = 0;
function slot() {
  const now = Date.now();
  const at = Math.max(now, nextSlot);
  nextSlot = at + MIN_GAP_MS;
  return new Promise((r) => setTimeout(r, at - now));
}

async function call(url: string): Promise<RawQuote> {
  await slot();
  const res = await fetch(url, {
    headers: KEY ? { "x-api-key": KEY } : {},
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  const j = (await res.json().catch(() => ({}))) as RawQuote;
  if (!res.ok || j.error || !j.outAmount) throw new Error(j.error || j.errorCode || `Jupiter ${res.status}`);
  return j;
}

function shape(j: RawQuote, source: Quote["source"]): Quote {
  return {
    source,
    inputMint: j.inputMint,
    outputMint: j.outputMint,
    inAmount: j.inAmount,
    outAmount: j.outAmount,
    otherAmountThreshold: j.otherAmountThreshold,
    slippageBps: j.slippageBps,
    priceImpactPct: j.priceImpactPct == null ? null : Number(j.priceImpactPct),
    routeLabels: (j.routePlan || []).map((r) => r.swapInfo?.label).filter(Boolean) as string[],
  };
}

/**
 * Jupiter quote. v1 /quote is "no longer actively maintained" but is the only
 * endpoint that applies a fixed slippage and returns a meaningful minimum
 * received (otherAmountThreshold). Falls back to v2 /order.
 */
export function getQuote(inputMint: string, outputMint: string, amount: string, slippageBps = 100) {
  const key = `jup:${inputMint}:${outputMint}:${amount}:${slippageBps}`;
  return cached<Quote>(key, TTL.quote, async () => {
    const q = `inputMint=${inputMint}&outputMint=${outputMint}&amount=${amount}`;
    try {
      return shape(await call(`https://api.jup.ag/swap/v1/quote?${q}&slippageBps=${slippageBps}`), "jupiter-v1-quote");
    } catch (e) {
      try {
        return shape(await call(`https://api.jup.ag/swap/v2/order?${q}`), "jupiter-v2-order");
      } catch {
        throw e;
      }
    }
  });
}

export const MINTS = {
  SOL: "So11111111111111111111111111111111111111112",
  USDC: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
} as const;
