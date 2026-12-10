import "server-only";
import {
  getCoin,
  getTokenData,
  getTokenInfo,
  getTokenPools,
  num,
  searchSolanaPools,
  type IncludedToken,
  type PoolList,
} from "@/lib/server/coingecko";
import { cached } from "@/lib/server/cache";
import type { SpotCase, SpotDeck, SpotToken } from "./types";

/**
 * Candidate coins, in teaching order (checked against live search on 10 Dec 2026).
 * A case is only built when Coingecko's live search returns at least one real
 * same-ticker token with a different mint. Look-alikes are never invented.
 * "{n}" in the ask is replaced by the number of tokens shown.
 */
const CATALOG: Array<{ coinId: string; symbol: string; query: string[]; scenario: SpotCase["scenario"] }> = [
  {
    coinId: "dogwifcoin",
    symbol: "WIF",
    query: ["WIF", "dogwifhat"],
    scenario: {
      from: "A message in a group chat",
      message: "WIF is about to run again. Grab some before everyone else does. Search WIF in your wallet and buy.",
      ask: "Your wallet search shows {n} tokens called WIF. Which one is the real dogwifhat?",
      consequence: { kind: "buy", usd: 50 },
    },
  },
  {
    coinId: "bonk",
    symbol: "BONK",
    query: ["BONK", "bonk"],
    scenario: {
      from: "A reply under a popular post",
      message: "BONK is the dog coin of Solana. Here's the token, buy the dip.",
      ask: "{n} tokens are called BONK. Which one is the real Bonk?",
      consequence: { kind: "buy", usd: 50 },
    },
  },
  {
    coinId: "usd-coin",
    symbol: "USDC",
    query: ["USDC", "usd coin"],
    scenario: {
      from: "Someone buying your old phone",
      message: "I've sent you 150 USDC. Check your wallet, it's there. Please post the phone today.",
      ask: "Your wallet could show {n} different tokens called USDC. Only one is the real USD Coin. Which one?",
      consequence: { kind: "receive", tokens: 150 },
    },
  },
  {
    coinId: "popcat",
    symbol: "POPCAT",
    query: ["POPCAT"],
    scenario: {
      from: "A video in your feed",
      message: "POPCAT is the cat coin everyone's talking about. Link in bio, buy before it pops.",
      ask: "{n} tokens are called POPCAT. Which one is the real Popcat?",
      consequence: { kind: "buy", usd: 50 },
    },
  },
  {
    coinId: "pudgy-penguins",
    symbol: "PENGU",
    query: ["PENGU", "pudgy penguins"],
    scenario: {
      from: "A friend",
      message: "Everyone is buying PENGU. Just search it and buy, it takes a minute.",
      ask: "{n} tokens are called PENGU. Which one is Pudgy Penguins?",
      consequence: { kind: "buy", usd: 50 },
    },
  },
  {
    coinId: "official-trump",
    symbol: "TRUMP",
    query: ["TRUMP", "official trump"],
    scenario: {
      from: "A sponsored post",
      message: "The Official TRUMP token is live on Solana. Don't miss it. Paste the token into your favourite swap app.",
      ask: "{n} tokens use the TRUMP ticker. Which is the coin Coingecko lists as Official Trump?",
      consequence: { kind: "buy", usd: 50 },
    },
  },
];

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const normalise = (s: string) => s.replace(/^$/, "").trim().toUpperCase();
const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Token names are user-generated. Never show slurs or abuse to a learner. */
const OFFENSIVE = /(jew|nigg|n1gg|fag|retard|nazi|hitler|kike|chink|spic|tranny|rape|porn|cum|sex)/i;

type Candidate = { token: IncludedToken; bestReserve: number; createdAt: string | null };

function lookAlikesFrom(lists: PoolList[], symbol: string, officialMint: string, coinId: string) {
  const found = new Map<string, Candidate>();
  for (const list of lists) {
    const tokens = new Map<string, IncludedToken>();
    for (const inc of list.included ?? []) if (inc.type === "token") tokens.set(inc.id, inc as IncludedToken);
    for (const pool of list.data ?? []) {
      const ref = pool.relationships?.base_token?.data?.id;
      const t = ref ? tokens.get(ref) : undefined;
      if (!t) continue;
      const a = t.attributes;
      if (a.address === officialMint || a.coingecko_coin_id === coinId) continue;
      if (normalise(a.symbol) !== symbol) continue;
      if (OFFENSIVE.test(a.name) || OFFENSIVE.test(a.symbol)) continue;
      const reserve = num(pool.attributes.reserve_in_usd) ?? 0;
      const prev = found.get(a.address);
      if (!prev || reserve > prev.bestReserve) found.set(a.address, { token: t, bestReserve: reserve, createdAt: pool.attributes.pool_created_at });
    }
  }
  return [...found.values()];
}

/**
 * Picks up to two impostors that teach something:
 *  1. the most convincing: copies the coin's name, ranked by reported liquidity;
 *  2. a fresh copy: the newest remaining token with some trading activity.
 */
function pickLookAlikes(all: Candidate[], coinName: string) {
  const target = squash(coinName);
  const copiesName = (c: Candidate) => {
    const n = squash(c.token.attributes.name);
    return n === target || n.includes(target) || target.includes(n);
  };
  const byReserve = [...all].sort((x, y) => Number(copiesName(y)) - Number(copiesName(x)) || y.bestReserve - x.bestReserve);
  const first = byReserve[0];
  if (!first) return [];
  const rest = all.filter((c) => c !== first && c.bestReserve >= 500);
  const fresh = rest.sort((x, y) => (y.createdAt ?? "").localeCompare(x.createdAt ?? ""))[0];
  return fresh ? [first, fresh] : [first];
}

async function describeToken(address: string, genuine: boolean, fallback: IncludedToken["attributes"] | null): Promise<Omit<SpotToken, "label">> {
  const [data, info, more] = await Promise.allSettled([getTokenData(address), getTokenInfo(address), getTokenPools(address)]);
  const d = data.status === "fulfilled" ? data.value.value : null;
  const i = info.status === "fulfilled" ? info.value.value.data.attributes : null;
  const a = d?.data.attributes;

  const pools = d?.included ?? [];
  const allPools = [...pools, ...(more.status === "fulfilled" ? more.value.value.data ?? [] : [])];
  const created = allPools.map((p) => p.attributes.pool_created_at).filter((x): x is string => Boolean(x)).sort();
  const top = pools[0];
  const dexId = top?.relationships?.dex?.data?.id ?? null;

  const dist = i?.holders?.distribution_percentage ?? null;

  return {
    address,
    genuine,
    name: a?.name ?? i?.name ?? fallback?.name ?? "Unknown",
    symbol: a?.symbol ?? i?.symbol ?? fallback?.symbol ?? "?",
    imageUrl: i?.image_url ?? a?.image_url ?? fallback?.image_url ?? null,
    decimals: a?.decimals ?? fallback?.decimals ?? null,
    coingeckoCoinId: a?.coingecko_coin_id ?? i?.coingecko_coin_id ?? null,
    liquidityUsd: num(a?.total_reserve_in_usd),
    volume24hUsd: num(a?.volume_usd?.h24),
    oldestPoolCreatedAt: created[0] ?? null,
    topPool: top ? { name: top.attributes.name, dex: dexId ? dexId.replace(/[-_]/g, " ") : null } : null,
    holdersCount: num(i?.holders?.count ?? null),
    top10Pct: dist ? num(dist["top_10"] ?? null) : null,
    mintAuthority: i?.mint_authority ?? null,
    freezeAuthority: i?.freeze_authority ?? null,
  };
}

/** Deterministic shuffle so the genuine token is not always in the same column. */
function shuffle<T>(arr: T[], seed: number) {
  const out = [...arr];
  let s = seed;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

async function buildCase(entry: (typeof CATALOG)[number], seed: number): Promise<SpotCase | null> {
  const coin = (await getCoin(entry.coinId)).value;
  const official = coin.platforms?.solana || coin.detail_platforms?.solana?.contract_address;
  if (!official) return null;

  const lists: PoolList[] = [];
  for (const q of entry.query) {
    const pages = await Promise.allSettled([1, 2, 3].map((page) => searchSolanaPools(q, page)));
    for (const r of pages) if (r.status === "fulfilled") lists.push(r.value.value);
    if (lookAlikesFrom(lists, entry.symbol, official, entry.coinId).length >= 6) break;
  }

  const lookAlikes = pickLookAlikes(lookAlikesFrom(lists, entry.symbol, official, entry.coinId), coin.name);
  if (lookAlikes.length < 1) return null;

  const tokens = await Promise.all([
    describeToken(official, true, null),
    ...lookAlikes.map((c) => describeToken(c.token.attributes.address, false, c.token.attributes)),
  ]);

  const labelled = shuffle(tokens, seed).map((t, i) => ({ ...t, label: `Token ${"ABC"[i]}` }));

  return {
    coinId: entry.coinId,
    symbol: entry.symbol,
    coinName: coin.name,
    scenario: { ...entry.scenario, ask: capitalise(entry.scenario.ask.replace("{n}", tokens.length === 2 ? "two" : "three")) },
    official: { address: official, imageUrl: coin.image?.large ?? coin.image?.small ?? null, priceUsd: coin.market_data?.current_price?.usd ?? null },
    tokens: labelled,
    asOf: new Date().toISOString(),
  };
}

export async function buildDeck(size = 3): Promise<SpotDeck> {
  const r = await cached<SpotDeck>("spot:deck", 10 * 60_000, async () => {
    const day = Math.floor(Date.now() / 86_400_000);
    const cases: SpotCase[] = [];
    for (let i = 0; i < CATALOG.length && cases.length < size; i++) {
      try {
        const c = await buildCase(CATALOG[i], day + i * 7);
        if (c) cases.push(c);
      } catch (e) {
        console.warn(`[spot] could not build case for ${CATALOG[i].coinId}:`, (e as Error).message);
      }
    }
    if (cases.length === 0) throw new Error("No live cases could be built");
    return { cases, asOf: new Date().toISOString(), source: "live" };
  });
  return r.value;
}
