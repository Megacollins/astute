export type SpotToken = {
  /** Opaque label shown to the learner: "Token A", "Token B"… */
  label: string;
  address: string;
  name: string;
  symbol: string;
  imageUrl: string | null;
  decimals: number | null;
  /** True only if the mint equals the Solana address Coingecko lists for the coin. */
  genuine: boolean;
  coingeckoCoinId: string | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  oldestPoolCreatedAt: string | null;
  topPool: { name: string; dex: string | null } | null;
  holdersCount: number | null;
  top10Pct: number | null;
  mintAuthority: string | null;
  freezeAuthority: string | null;
};

export type SpotCase = {
  coinId: string;
  symbol: string;
  coinName: string;
  scenario: { from: string; message: string; ask: string; consequence: { kind: "buy"; usd: number } | { kind: "receive"; tokens: number } };
  official: { address: string; imageUrl: string | null; priceUsd: number | null };
  tokens: SpotToken[];
  asOf: string;
};

export type SpotDeck = {
  cases: SpotCase[];
  asOf: string;
  source: "live" | "snapshot";
};

export type ExitQuote = {
  mode: "buy" | "receive";
  spentUsd: number;
  tokens: number | null;
  buy: { ok: boolean; tokensRaw: string | null; priceImpactPct: number | null };
  sell: { ok: boolean; backUsd: number | null; priceImpactPct: number | null };
  source: string | null;
  asOf: string;
};
