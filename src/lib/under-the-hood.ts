/** The Coingecko calls Astute makes, described for the evidence page. No secrets here. */
export type CallInput = "none" | "coin" | "token" | "query";

export type CallDef = {
  id: string;
  title: string;
  method: "GET";
  /** Path template shown to judges. {x} marks the input. */
  template: string;
  input: CallInput;
  defaultInput: string;
  usedIn: string[];
  fields: string[];
  why: string;
};

const WIF = "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm";

export const CALLS: CallDef[] = [
  {
    id: "simple-price",
    title: "Simple price",
    method: "GET",
    template: "/simple/price?ids=solana,usd-coin&vs_currencies=usd,eur,gbp,ngn,inr,cad,aud,brl,php,zar,jpy&include_24hr_change=true&include_last_updated_at=true",
    input: "none",
    defaultInput: "",
    usedIn: ["Practice wallet", "Every money figure"],
    fields: ["solana.usd", "solana.<currency>", "usd-coin.usd", "last_updated_at"],
    why: "Values the practice wallet and converts every loss into the learner's own currency.",
  },
  {
    id: "coin",
    title: "Coin data by ID",
    method: "GET",
    template: "/coins/{x}?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false&sparkline=false",
    input: "coin",
    defaultInput: "dogwifcoin",
    usedIn: ["Spot the Fake", "Send Safely", "Swap Smart"],
    fields: ["platforms.solana", "detail_platforms.solana.decimal_place", "name", "symbol", "image"],
    why: "The source of truth. A token counts as genuine only if its mint equals platforms.solana here.",
  },
  {
    id: "search-pools",
    title: "Search pools (onchain)",
    method: "GET",
    template: "/onchain/search/pools?query={x}&network=solana&include=base_token,quote_token,dex&page=1",
    input: "query",
    defaultInput: "WIF",
    usedIn: ["Spot the Fake"],
    fields: ["data[].relationships.base_token", "included[].attributes.address", "included[].attributes.symbol", "data[].attributes.reserve_in_usd"],
    why: "Finds real tokens trading under the same symbol but a different mint: the look-alikes learners investigate.",
  },
  {
    id: "token",
    title: "Token data by address (onchain)",
    method: "GET",
    template: "/onchain/networks/solana/tokens/{x}?include=top_pools",
    input: "token",
    defaultInput: WIF,
    usedIn: ["Spot the Fake", "Swap Smart"],
    fields: ["data.attributes.total_reserve_in_usd", "data.attributes.price_usd", "data.attributes.decimals", "data.attributes.coingecko_coin_id"],
    why: "Liquidity in money and the price used to value swap outputs.",
  },
  {
    id: "token-info",
    title: "Token info by address (onchain)",
    method: "GET",
    template: "/onchain/networks/solana/tokens/{x}/info",
    input: "token",
    defaultInput: WIF,
    usedIn: ["Spot the Fake"],
    fields: ["data.attributes.mint_authority", "data.attributes.freeze_authority", "data.attributes.holders.count"],
    why: "Shown as evidence (can more be created? how many holders?), never as a safety verdict.",
  },
  {
    id: "token-pools",
    title: "Token pools by address (onchain)",
    method: "GET",
    template: "/onchain/networks/solana/tokens/{x}/pools?include=base_token,quote_token,dex",
    input: "token",
    defaultInput: WIF,
    usedIn: ["Spot the Fake"],
    fields: ["data[].attributes.pool_created_at", "data[].attributes.reserve_in_usd"],
    why: "Age of the oldest of a token's busiest pools: a new copy of an old token stands out.",
  },
  {
    id: "trending-pools",
    title: "Trending pools on Solana (onchain)",
    method: "GET",
    template: "/onchain/networks/solana/trending_pools?include=base_token,quote_token,dex&duration=24h",
    input: "none",
    defaultInput: "",
    usedIn: ["Swap Smart"],
    fields: ["data[].attributes.reserve_in_usd", "data[].attributes.pool_created_at", "included[].attributes.coingecko_coin_id"],
    why: "Picks today's thin-but-real token to compare against a deep one.",
  },
  {
    id: "top-holders",
    title: "Top token holders (onchain, beta)",
    method: "GET",
    template: "/onchain/networks/solana/tokens/{x}/top_holders?holders=40",
    input: "token",
    defaultInput: WIF,
    usedIn: ["Spot the Fake"],
    fields: ["data.attributes.holders[].percentage"],
    why: "Beta, at most 40 holders on Solana. A supporting signal only.",
  },
];

export type CallResult = {
  id: string;
  /** The exact path called, on the Coingecko Pro API base. The key is sent as a header and never shown. */
  path: string;
  status: number;
  ms: number;
  at: string;
  bytes: number;
  body: unknown;
  /** True when an identical call from the last 15 seconds was reused. */
  reused?: boolean;
};
