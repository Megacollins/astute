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
 * Candidate coins (each checked against live search on 13 Dec 2026 for real same-ticker
 * look-alikes on Solana). The deck rotates through them by day: see pickOrder().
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
    coinId: "cat-in-a-dogs-world",
    symbol: "MEW",
    query: ["MEW", "cat in a dogs world"],
    scenario: {
      from: "A post in a crypto community",
      message: "MEW is the cat taking over Solana. Search MEW in your wallet and get in early.",
      ask: "{n} tokens are called MEW. Which one is the real cat in a dogs world?",
      consequence: { kind: "buy", usd: 50 },
    },
  },
  {
    coinId: "book-of-meme",
    symbol: "BOME",
    query: ["BOME", "book of meme"],
    scenario: {
      from: "A direct message from a stranger",
      message: "BOME is about to be everywhere. Buy now and thank me later. Just search BOME.",
      ask: "{n} tokens are called BOME. Which one is the real BOOK OF MEME?",
      consequence: { kind: "buy", usd: 50 },
    },
  },
  {
    coinId: "moo-deng",
    symbol: "MOODENG",
    query: ["MOODENG", "moo deng"],
    scenario: {
      from: "A comment under a viral video",
      message: "That baby hippo has a coin. MOODENG. Search it and buy before it trends again.",
      ask: "{n} tokens are called MOODENG. Which one is the real Moo Deng?",
      consequence: { kind: "buy", usd: 50 },
    },
  },
  {
    coinId: "jito-governance-token",
    symbol: "JTO",
    query: ["JTO", "jito"],
    scenario: {
      from: "An email saying you're eligible",
      message: "Stakers are moving into JTO this week. Search JTO in your wallet and buy your share.",
      ask: "{n} tokens are called JTO. Which one is the real Jito token?",
      consequence: { kind: "buy", usd: 50 },
    },
  },
  {
    coinId: "tether",
    symbol: "USDT",
    query: ["USDT", "tether"],
    scenario: {
      from: "Someone buying your concert ticket",
      message: "Sent you 150 USDT for the ticket. It's in your wallet now, please send the ticket.",
      ask: "Your wallet could show {n} different tokens called USDT. Only one is the real Tether. Which one?",
      consequence: { kind: "receive", tokens: 150 },
    },
  },
];

const DAY_MS = 86_400_000;

/**
 * Today's order of coins to try. Two "buy" coins and one "receive" coin (a payment that
 * may be fake teaches a different scam), each chosen with the day as the seed, so the deck
 * changes daily and is the same for everyone that day. The rest follow as fallbacks, in
 * the same seeded order, for when a case can't be built.
 */
export function pickOrder(day: number) {
  const buys = shuffle(CATALOG.filter((c) => c.scenario.consequence.kind === "buy"), day * 31 + 7);
  const receives = shuffle(CATALOG.filter((c) => c.scenario.consequence.kind === "receive"), day * 17 + 3);
  return { buys, receives };
}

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

async function tryBuild(entry: (typeof CATALOG)[number], seed: number) {
  try {
    return await buildCase(entry, seed);
  } catch (e) {
    console.warn(`[spot] could not build case for ${entry.coinId}:`, (e as Error).message);
    return null;
  }
}

/** The first `want` cases that can be built, trying coins in order. */
async function firstBuildable(entries: (typeof CATALOG)[number][], want: number, seed: number) {
  const out: SpotCase[] = [];
  for (let i = 0; i < entries.length && out.length < want; i++) {
    const c = await tryBuild(entries[i], seed + i * 7);
    if (c) out.push(c);
  }
  return out;
}

/**
 * Today's deck: a buy case, the receive case, then another buy case. If a receive case
 * can't be built today, a third buy case takes its place (and the other way round).
 */
export async function buildDeck(size = 3): Promise<SpotDeck> {
  const r = await cached<SpotDeck>("spot:deck", 10 * 60_000, async () => {
    const day = Math.floor(Date.now() / DAY_MS);
    const { buys, receives } = pickOrder(day);
    const [receive] = await firstBuildable(receives, 1, day + 3);
    const buyCases = await firstBuildable(buys, receive ? size - 1 : size, day);
    const cases = receive ? [buyCases[0], receive, ...buyCases.slice(1)].filter(Boolean) : buyCases;
    if (cases.length === 0) throw new Error("No live cases could be built");
    return { cases: cases.slice(0, size), asOf: new Date().toISOString(), source: "live" };
  });
  return r.value;
}

/** Every case that can be built right now, for refreshing the dated fallback. */
export async function buildAllCases(): Promise<SpotDeck> {
  const day = Math.floor(Date.now() / DAY_MS);
  const cases: SpotCase[] = [];
  for (const [i, entry] of CATALOG.entries()) {
    const c = await tryBuild(entry, day + i * 7);
    if (c) cases.push(c);
  }
  if (cases.length === 0) throw new Error("No live cases could be built");
  return { cases, asOf: new Date().toISOString(), source: "live" };
}

/**
 * The fallback deck for today, from the dated snapshot: the same daily rule, using only the
 * coins the snapshot holds.
 */
export function deckFromSnapshot(snap: SpotDeck, size = 3): SpotDeck {
  const day = Math.floor(Date.now() / DAY_MS);
  const { buys, receives } = pickOrder(day);
  const byId = new Map(snap.cases.map((c) => [c.coinId, c]));
  const pick = (list: (typeof CATALOG)[number][]) => list.map((e) => byId.get(e.coinId)).filter((c): c is SpotCase => Boolean(c));
  const r = pick(receives)[0];
  const b = pick(buys);
  const cases = r ? [b[0], r, ...b.slice(1, size - 1)].filter(Boolean) : b.slice(0, size);
  return { ...snap, cases: (cases.length ? cases : snap.cases).slice(0, size), source: "snapshot" };
}
