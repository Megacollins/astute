import "server-only";
import { getTokenData, getTrendingSolanaPools, num, type IncludedToken } from "@/lib/server/coingecko";
import { cached } from "@/lib/server/cache";
import { MINTS } from "@/lib/server/jupiter";

export type SwapToken = {
  address: string;
  name: string;
  symbol: string;
  imageUrl: string | null;
  decimals: number;
  priceUsd: number;
  liquidityUsd: number;
  topPool: { name: string; createdAt: string | null } | null;
  coingeckoCoinId: string | null;
};

export type SwapPair = { deep: SwapToken; thin: SwapToken; asOf: string };

/** The deep side: a widely traded token with millions in liquidity. */
const DEEP = "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm"; // dogwifhat (WIF), per Coingecko

async function describe(address: string): Promise<SwapToken | null> {
  const d = (await getTokenData(address)).value;
  const a = d.data.attributes;
  const price = num(a.price_usd);
  const liq = num(a.total_reserve_in_usd);
  if (!price || !liq || a.decimals == null) return null;
  const top = d.included?.[0];
  return {
    address: a.address,
    name: a.name,
    symbol: a.symbol.replace(/^\$/, ""),
    imageUrl: a.image_url && !a.image_url.includes("missing") ? a.image_url : null,
    decimals: a.decimals,
    priceUsd: price,
    liquidityUsd: liq,
    topPool: top ? { name: top.attributes.name, createdAt: top.attributes.pool_created_at } : null,
    coingeckoCoinId: a.coingecko_coin_id ?? null,
  };
}

/**
 * The thin side: a real token from today's trending Solana pools that is
 * listed on Coingecko, trades against SOL, has an established pool (30+ days)
 * and modest liquidity ($40k–$300k). Thin, not fake: the lesson is about cost.
 */
async function pickThin(): Promise<SwapToken | null> {
  const list = (await getTrendingSolanaPools()).value;
  const tokens = new Map<string, IncludedToken>();
  for (const inc of list.included ?? []) if (inc.type === "token") tokens.set(inc.id, inc as IncludedToken);

  const candidates = (list.data ?? [])
    .map((p) => {
      const base = tokens.get(p.relationships?.base_token?.data?.id ?? "");
      const quote = p.relationships?.quote_token?.data?.id;
      const reserve = num(p.attributes.reserve_in_usd) ?? 0;
      const ageDays = p.attributes.pool_created_at ? (Date.now() - Date.parse(p.attributes.pool_created_at)) / 864e5 : 0;
      return { base, quote, reserve, ageDays };
    })
    .filter(
      (c) =>
        c.base &&
        c.base.attributes.coingecko_coin_id &&
        c.quote === `solana_${MINTS.SOL}` &&
        c.reserve >= 40_000 &&
        c.reserve <= 300_000 &&
        c.ageDays >= 30,
    )
    .sort((x, y) => x.reserve - y.reserve);

  for (const c of candidates) {
    const t = await describe(c.base!.attributes.address).catch(() => null);
    if (t && t.liquidityUsd <= 400_000) return t;
  }
  return null;
}

export async function getSwapPair(): Promise<SwapPair> {
  const r = await cached<SwapPair>("swap:pair", 30 * 60_000, async () => {
    const [deep, thin] = await Promise.all([describe(DEEP), pickThin()]);
    if (!deep || !thin) throw new Error("Could not find a deep and a thin token right now");
    return { deep, thin, asOf: new Date().toISOString() };
  });
  return r.value;
}
