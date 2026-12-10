# Astute — architecture, design system and risks

_Be smarter before you sign._ Written 10 Dec 2026; submissions close 15 Dec 2026, 23:59 UTC.

## 1. What the hackathon actually asks for (Consumer Apps track)

Read from the track listing on 10 Dec:

- Judges: usefulness, Coingecko data at work, execution ("a judge can run it from the README"), Solana integration, design and demo. **Track lens: could someone new to crypto use it without help?** Astute is aimed squarely at that sentence.
- Solana must be used: onchain data, or a user connects a wallet, signs, pays or uses a program.
- Submit: live app, public repo, demo video ≤ 3 min, README with setup, `.env.example`, "How Coingecko API is used", "How Solana is used", 2–4 screenshots.
- Attribution must follow Coingecko's attribution guide. Approved strings include "Powered by Coingecko API"; on-chain data may also be credited to GeckoTerminal. The guide spells the brand **Coingecko**.
- **The free Analyst key must be claimed by 12 Dec, 23:59 UTC** (tally.so/r/4arjxO). It expires 31 Dec.
- Disqualifiers: leaked keys, fabricated results, a reskinned starter.

## 2. Architecture

Next.js 16 (App Router, TypeScript), Tailwind v4, deployed on Vercel.

```
src/
  app/
    page.tsx                    Welcome (no signup wall)
    learn/page.tsx              Practice wallet + mission map (the hub)
    learn/spot-the-fake/        Mission 1: investigation
    learn/swap-smart/           Mission 2: experiment
    learn/send-safely/          Mission 3: decision
    graduate/                   Safety profile + badge claim
    under-the-hood/             Live API evidence page for judges
    api/
      spot/round/route.ts       Builds one Spot-the-Fake case from live data
      spot/exit/route.ts        Jupiter round-trip quote for a chosen token
      prices/route.ts           SOL/USDC in the user's currency
      evidence/route.ts         Runs live Coingecko calls, returns raw JSON
  lib/
    server/coingecko.ts         Only place the key is read ("server-only")
    server/jupiter.ts           Quote client
    server/solana.ts            RPC lookups (mint vs wallet)
    server/cache.ts             In-memory TTL cache + in-flight de-duplication
    spot/cases.ts               Turns raw data into an investigation case
    progress.ts                 Client progress store (localStorage)
    format.ts                   Money, address, relative-time formatters
  components/
    ui/                         Button, Card, Address, Money, Attribution…
    spot/                       Mission-specific components
  data/snapshots/               Dated fallback responses (labelled in UI)
scripts/
  verify-apis.mjs               Endpoint check against the Analyst plan
  snapshot.mjs                  Refreshes the dated fallback snapshots
```

Principles:

- **The key never leaves the server.** `lib/server/*` imports `server-only`; the browser only talks to our own `/api/*` routes, which return already-shaped data. `.env.local` is git-ignored; `.env.example` holds names only.
- **Caching.** Server memory cache with per-endpoint TTLs (prices 60 s, pools/token info 10 min, coin metadata 24 h) and in-flight de-duplication, so a burst of judges costs one upstream call. Analyst plan is 500 calls/min and 500k/month — ample, but the cache also keeps the UI fast.
- **Honest fallbacks.** If a live call fails, the route serves the newest snapshot from `data/snapshots` and the UI shows "Recent example from 10 Dec 2026". Nothing is ever invented.
- **No accounts.** Progress lives in `localStorage`. The wallet is only connected at graduation.

## 3. Design system

A calm editorial learning product, not a trading terminal.

| Token | Value | Use |
|---|---|---|
| ivory-50 | `#FBF8F1` | page background |
| ivory-100 | `#F4EFE3` | raised surfaces, wells |
| ivory-200 | `#E9E2D1` | hairlines, borders |
| sage-100 | `#E3E9DD` | soft highlight, selected state |
| sage-300 | `#AFBFA5` | decorative only (never text) |
| sage-600 | `#5E7656` | secondary accents, icons |
| forest-700 | `#234836` | primary buttons, links (9.6:1 on ivory) |
| forest-900 | `#13291E` | headings on sage |
| ink-900 | `#1E2220` | body text (15:1 on ivory) |
| ink-600 | `#555B56` | secondary text (6.6:1 on ivory, 5.9:1 on sage-100) |
| coral-700 | `#A33A24` | warnings and mistakes only (5.9:1 on ivory) |
| coral-50 | `#FBEAE4` | warning surface |
| ochre-700 | `#7D5A12` | "worth a look" (caution, not danger) |

- **Type.** Newsreader (editorial serif, optical sizes) for headings and the big money numbers; Instrument Sans for interface text; IBM Plex Mono for addresses (clear 0/O, 1/l/I — the product is about reading addresses).
- **Scale.** 13 / 15 / 17 (body) / 20 / 26 / 34 / 46 / 60. Body is 17 px on mobile for comfort.
- **Spacing.** 4 px base; sections breathe at 48–96 px.
- **Radius.** 10 px controls, 18 px panels. No glass, no glow, no gradients beyond a faint paper tone.
- **Touch.** Every interactive target ≥ 48 px tall.
- **Motion.** 180–320 ms ease-out; reveals slide 8 px and fade. One signature moment per mission (the case file "opens", the money "drains"). Respect `prefers-reduced-motion`.
- **Addresses** are shown in groups of 4 with the first and last 4 emphasised, because that is how people actually compare them.
- **Consequences in money first**, percentages second, always in the user's currency.

## 4. Navigation and journey

Top bar: wordmark · "Practice wallet" balance chip · progress dots (3). No sidebar, no tabs.

1. **Welcome** → "Start practising" (no signup).
2. **Practice wallet** (`/learn`): pretend 2 SOL + 150 USDC, valued live in the user's currency (auto-detected, changeable). Three missions in order, each unlocking the next (all reachable for judges via "skip ahead").
3. **Spot the Fake** — 3 cases. Each: a realistic prompt ("A post says WIF is pumping, buy here"), three tokens that look the same, evidence the user opens, a choice, then the consequence (what $50 would have become) and the calm lesson.
4. **Swap Smart** — two real quotes side by side for the same amount, deep pool vs thin pool; user predicts, then sees value lost in money and the minimum received.
5. **Send Safely** — an inspect-before-confirm transfer screen with planted mistakes (a token mint pasted as the destination, a look-alike address, an extra zero).
6. **Graduate** — safety profile (three skills), then connect a wallet and claim a non-transferable Metaplex Core badge.

## 5. Data per mission

| Mission | Coingecko | Other |
|---|---|---|
| Wallet | `/simple/price` (SOL, USDC in user currency) | — |
| Spot the Fake | `/coins/{id}` → `platforms.solana` (the only genuineness test); `/onchain/search/pools?network=solana&include=base_token` (look-alikes); `/onchain/networks/solana/tokens/{addr}` `?include=top_pools` (liquidity, pool age); `/tokens/{addr}/info` (holders count + distribution, mint/freeze authority); `/tokens/{addr}/top_holders` (Analyst, beta, ≤40 on Solana) | Jupiter quote round-trip to show what selling back returns |
| Swap Smart | `/simple/price`, `/onchain/networks/solana/tokens/{addr}/pools` (pool liquidity) | Jupiter quote: price impact, min received |
| Send Safely | `/simple/price` (amounts in user currency) | Solana `getAccountInfo` (mint vs wallet vs program) |
| Under the hood | every call above, raw JSON | — |

## 6. Verified so far (10 Dec, keyless where possible)

- `/coins/{id}` → `platforms.solana` and `detail_platforms.solana.decimal_place` ✅ (WIF, BONK, JUP, USDC).
- `/simple/price` with `ngn,eur,gbp` ✅.
- All `/onchain/*` endpoints return **401 without a key** — field shapes are taken from the docs and must be re-verified with the Analyst key (`node scripts/verify-apis.mjs`).
- Jupiter, keyless: `api.jup.ag/swap/v1/quote` ✅ returns `otherAmountThreshold`, `priceImpactPct`, `slippageBps`. `api.jup.ag/swap/v2/order` ✅ but on RFQ routes returns `slippageBps: 0`, so "minimum received" equals the quote and teaches nothing.
- Solana RPC `getAccountInfo` (jsonParsed) ✅: a mint returns `program: "spl-token"`, `parsed.type: "mint"`; a wallet is owned by the System Program.

## 7. Risks and decisions

1. **No Analyst key yet.** Blocks verifying on-chain fields. Claim deadline 12 Dec. Highest priority.
2. **Look-alike supply is not guaranteed.** Search might return few same-symbol impostors for a given token. Mitigation: a candidate pool of ~8 well-known tokens; a case is built only if ≥ 2 real look-alikes exist; otherwise the next token is used. Never fabricate an impostor.
3. **We must not call a token a scam.** Copy says "not the token Coingecko lists as WIF" and shows signals as evidence. `gt_score`, honeypot flags etc. are not shown as verdicts.
4. **Jupiter v1 is "no longer actively maintained".** It is the only keyless quote that exposes slippage-based minimum received. Use v1, fall back to v2 `/order`, and show which one answered on the evidence page.
5. **Holder data is beta**, max 40 holders on Solana. Show "top 10 hold X%" from `/info` distribution as supporting evidence only.
6. **Badge on mainnet costs real SOL per claim (~0.003 SOL)** and the mint endpoint is public. Progress is client-side, so it cannot prove a user finished. Mitigation: wallet signs a message to prove ownership; one record per wallet in a small KV store; hard cap by funding the mint wallet with a fixed amount; non-transferable (PermanentFreezeDelegate). Needs a decision on hosting the record (Vercel KV/Upstash vs Neon).
7. **Devnet signing + mainnet badge in one journey** forces beginners to switch wallet networks — a confusing step for exactly our audience. Proposal: the graduation claim is the signing moment (a message signature, free); keep the devnet transaction as an optional extra only if time allows.
8. **Next 16 `cacheComponents`** is on by default; data routes opt into dynamic rendering and use our own TTL cache to keep behaviour predictable.
