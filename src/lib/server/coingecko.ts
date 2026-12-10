import "server-only";
import { cached, TTL } from "./cache";

/**
 * The only module that reads the Coingecko key. It never reaches the browser:
 * "server-only" makes any client import a build error.
 */
const KEY = process.env.COINGECKO_API_KEY;
const BASE = process.env.COINGECKO_API_BASE || "https://pro-api.coingecko.com/api/v3";

export class CoingeckoError extends Error {
  constructor(public status: number, public path: string, message: string) {
    super(message);
  }
}

export function hasCoingeckoKey() {
  return Boolean(KEY);
}

/** Raw call. Returns parsed JSON or throws CoingeckoError. */
export async function cgFetch<T = unknown>(path: string): Promise<T> {
  if (!KEY) throw new CoingeckoError(0, path, "COINGECKO_API_KEY is not set");
  const res = await fetch(BASE + path, {
    headers: { accept: "application/json", "x-cg-pro-api-key": KEY },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  const text = await res.text();
  if (!res.ok) throw new CoingeckoError(res.status, path, text.slice(0, 300));
  return JSON.parse(text) as T;
}

export function cgCached<T>(path: string, ttl: number) {
  return cached<T>(`cg:${path}`, ttl, () => cgFetch<T>(path));
}

/* ───────────── Typed helpers (shapes from docs.coingecko.com, verified by scripts/verify-apis.mjs) ───────────── */

export type CoinDetail = {
  id: string;
  symbol: string;
  name: string;
  image?: { thumb?: string; small?: string; large?: string };
  platforms?: Record<string, string | null>;
  detail_platforms?: Record<string, { decimal_place: number | null; contract_address: string }>;
  market_data?: {
    current_price?: Record<string, number>;
    market_cap?: Record<string, number>;
  };
};

export function getCoin(id: string) {
  return cgCached<CoinDetail>(
    `/coins/${encodeURIComponent(id)}?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false&sparkline=false`,
    TTL.coin,
  );
}

export type SimplePrice = Record<string, Record<string, number>>;

export function getSimplePrice(ids: string[], vs: string[]) {
  return cgCached<SimplePrice>(
    `/simple/price?ids=${ids.join(",")}&vs_currencies=${vs.join(",")}&include_24hr_change=true&include_last_updated_at=true`,
    TTL.price,
  );
}

export type JsonApiRef = { id: string; type: string };

export type PoolAttributes = {
  name: string;
  address: string;
  pool_created_at: string | null;
  reserve_in_usd: string | null;
  base_token_price_usd?: string | null;
  fdv_usd?: string | null;
  market_cap_usd?: string | null;
  volume_usd?: Record<string, string | null>;
  transactions?: Record<string, { buys: number; sells: number; buyers?: number; sellers?: number }>;
};

export type Pool = {
  id: string;
  type: "pool";
  attributes: PoolAttributes;
  relationships?: {
    base_token?: { data: JsonApiRef };
    quote_token?: { data: JsonApiRef };
    dex?: { data: JsonApiRef };
  };
};

export type IncludedToken = {
  id: string;
  type: "token";
  attributes: {
    address: string;
    name: string;
    symbol: string;
    decimals?: number;
    image_url?: string | null;
    coingecko_coin_id?: string | null;
  };
};

export type IncludedDex = { id: string; type: "dex"; attributes: { name: string } };

export type PoolList = { data: Pool[]; included?: Array<IncludedToken | IncludedDex> };

export function searchSolanaPools(query: string, page = 1) {
  return cgCached<PoolList>(
    `/onchain/search/pools?query=${encodeURIComponent(query)}&network=solana&include=base_token,quote_token,dex&page=${page}`,
    TTL.pools,
  );
}

export function getTrendingSolanaPools() {
  return cgCached<PoolList>(`/onchain/networks/solana/trending_pools?include=base_token,quote_token,dex&duration=24h`, TTL.pools);
}

export function getTokenPools(address: string) {
  return cgCached<PoolList>(
    `/onchain/networks/solana/tokens/${address}/pools?include=base_token,quote_token,dex`,
    TTL.pools,
  );
}

export type TokenData = {
  data: {
    id: string;
    attributes: {
      address: string;
      name: string;
      symbol: string;
      decimals?: number;
      image_url?: string | null;
      coingecko_coin_id?: string | null;
      price_usd?: string | null;
      total_reserve_in_usd?: string | null;
      market_cap_usd?: string | null;
      fdv_usd?: string | null;
      volume_usd?: { h24?: string | null };
    };
    relationships?: { top_pools?: { data: JsonApiRef[] } };
  };
  included?: Pool[];
};

export function getTokenData(address: string) {
  return cgCached<TokenData>(`/onchain/networks/solana/tokens/${address}?include=top_pools`, TTL.pools);
}

export type TokenInfo = {
  data: {
    attributes: {
      address: string;
      name: string;
      symbol: string;
      image_url?: string | null;
      coingecko_coin_id?: string | null;
      gt_verified?: boolean;
      holders?: {
        count?: number | null;
        distribution_percentage?: Record<string, string | number | null>;
        last_updated?: string | null;
      } | null;
      mint_authority?: string | null;
      freeze_authority?: string | null;
      websites?: string[];
      twitter_handle?: string | null;
    };
  };
};

export function getTokenInfo(address: string) {
  return cgCached<TokenInfo>(`/onchain/networks/solana/tokens/${address}/info`, TTL.tokenInfo);
}

export type TopHolders = {
  data: {
    attributes: {
      last_updated_at?: string;
      holders: Array<{ rank: number; address: string; label: string | null; amount: string; percentage: string; value: string }>;
    };
  };
};

export function getTopHolders(address: string) {
  return cgCached<TopHolders>(`/onchain/networks/solana/tokens/${address}/top_holders?holders=40`, TTL.tokenInfo);
}

export const num = (v: string | number | null | undefined) => {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
};
