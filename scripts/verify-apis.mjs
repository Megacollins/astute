// Astute API verification script.
// Usage: node verify-apis.mjs            (keyless public CoinGecko, limited)
//        COINGECKO_API_KEY=... node verify-apis.mjs   (Analyst/pro)
const KEY = process.env.COINGECKO_API_KEY;
const CG = KEY ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";
const H = KEY ? { "x-cg-pro-api-key": KEY } : {};
const RPC = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function cg(path) {
  const t = Date.now();
  const r = await fetch(CG + path, { headers: { accept: "application/json", ...H } });
  const text = await r.text();
  let json; try { json = JSON.parse(text); } catch { json = text.slice(0, 200); }
  console.log(`\n[${r.status}] ${path}  (${Date.now() - t}ms)`);
  if (!KEY) await sleep(2500);
  return { status: r.status, json };
}
const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o?.[k]]));

console.log("Mode:", KEY ? "PRO (Analyst key)" : "KEYLESS public API");

// 1. Coin -> canonical Solana mint
const coins = ["dogwifcoin", "bonk", "jupiter-exchange-solana", "usd-coin"];
const mints = {};
for (const id of coins) {
  const { status, json } = await cg(`/coins/${id}?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false`);
  if (status === 200) {
    mints[id] = json.platforms?.solana;
    console.log(id, "solana mint:", json.platforms?.solana, "| detail:", JSON.stringify(json.detail_platforms?.solana), "| usd:", json.market_data?.current_price?.usd, "| image:", !!json.image?.large);
  } else console.log(JSON.stringify(json).slice(0, 300));
}

// 2. simple/price in local currencies
{
  const { json } = await cg(`/simple/price?ids=solana,usd-coin&vs_currencies=usd,ngn,eur,gbp&include_24hr_change=true&include_last_updated_at=true`);
  console.log(JSON.stringify(json));
}

// 3. Look-alikes: search pools by symbol
{
  const { status, json } = await cg(`/onchain/search/pools?query=WIF&network=solana&include=base_token`);
  if (status === 200) {
    const toks = Object.fromEntries((json.included || []).map((t) => [t.id, t.attributes]));
    console.log("pools:", json.data?.length);
    for (const p of (json.data || []).slice(0, 12)) {
      const b = toks[p.relationships?.base_token?.data?.id];
      console.log(" ", p.attributes.name, "| base:", b?.symbol, b?.address, "| cg_id:", b?.coingecko_coin_id, "| reserve $", p.attributes.reserve_in_usd, "| created", p.attributes.pool_created_at);
    }
  } else console.log(JSON.stringify(json).slice(0, 300));
}

// 4. Token data + top pools
const wif = mints["dogwifcoin"] || "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm";
{
  const { status, json } = await cg(`/onchain/networks/solana/tokens/${wif}?include=top_pools`);
  if (status === 200) {
    console.log(pick(json.data.attributes, ["name", "symbol", "coingecko_coin_id", "price_usd", "total_reserve_in_usd", "market_cap_usd", "fdv_usd"]));
    console.log("top_pools:", json.data.relationships?.top_pools?.data?.length, "included:", json.included?.length, json.included?.[0]?.attributes && pick(json.included[0].attributes, ["name", "reserve_in_usd", "pool_created_at"]));
  } else console.log(JSON.stringify(json).slice(0, 300));
}

// 5. Token info (security signals)
{
  const { status, json } = await cg(`/onchain/networks/solana/tokens/${wif}/info`);
  if (status === 200) console.log(pick(json.data.attributes, ["name", "symbol", "gt_score", "gt_verified", "holders", "mint_authority", "freeze_authority", "is_honeypot", "coingecko_coin_id", "websites", "twitter_handle"]));
  else console.log(JSON.stringify(json).slice(0, 300));
}

// 6. Top holders (Analyst+, beta, max 40 on Solana)
{
  const { status, json } = await cg(`/onchain/networks/solana/tokens/${wif}/top_holders?holders=40`);
  if (status === 200) {
    const h = json.data?.attributes?.holders || [];
    console.log("holders returned:", h.length, "last_updated:", json.data?.attributes?.last_updated_at, h[0] && pick(h[0], ["rank", "address", "label", "percentage", "value"]));
  } else console.log(JSON.stringify(json).slice(0, 300));
}

// 7. Pools by token (for Swap Smart liquidity)
{
  const { status, json } = await cg(`/onchain/networks/solana/tokens/${wif}/pools?include=dex`);
  if (status === 200) for (const p of (json.data || []).slice(0, 5)) console.log(" ", p.attributes.name, "| reserve $", p.attributes.reserve_in_usd, "| dex", p.relationships?.dex?.data?.id);
  else console.log(JSON.stringify(json).slice(0, 300));
}

// 8. Jupiter quotes (keyless)
const SOL = "So11111111111111111111111111111111111111112";
const USDC_MINT = mints["usd-coin"] || "EPjFWJd5AufqczBjTkkJ5Z8ezpqz7qXNVcKqrPMd5o5Y";
for (const url of [
  `https://api.jup.ag/swap/v2/order?inputMint=${SOL}&outputMint=${wif}&amount=1000000000`,
  `https://api.jup.ag/swap/v1/quote?inputMint=${SOL}&outputMint=${wif}&amount=1000000000&slippageBps=50`,
  `https://lite-api.jup.ag/swap/v1/quote?inputMint=${SOL}&outputMint=${wif}&amount=1000000000&slippageBps=50`,
]) {
  const r = await fetch(url);
  const j = await r.json().catch(() => null);
  console.log(`\n[${r.status}] ${url.split("?")[0]}`);
  console.log(j && JSON.stringify(pick(j, ["inAmount", "outAmount", "otherAmountThreshold", "priceImpactPct", "priceImpact", "slippageBps", "router", "swapMode", "error", "errorCode"])));
  if (j) console.log("keys:", Object.keys(j).join(","));
  await sleep(2200);
}

// 9. Solana RPC: mint vs wallet detection
async function rpc(method, params) {
  const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  return r.json();
}
for (const addr of [USDC_MINT, "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM"]) {
  const j = await rpc("getAccountInfo", [addr, { encoding: "jsonParsed" }]);
  const v = j.result?.value;
  console.log(`\nRPC getAccountInfo ${addr}:`, v ? { owner: v.owner, executable: v.executable, parsedType: v.data?.parsed?.type, program: v.data?.program, lamports: v.lamports } : j.error || "null (no account)");
}
