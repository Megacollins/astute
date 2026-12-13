# Astute

**Be smarter before you sign.** Make your first crypto mistakes here, not with your money.

Astute is a practice ground for using crypto safely on Solana. Learners get a pretend wallet (2 SOL and 150 USDC, valued at live prices) and work through three short missions built on **real, live market data**: real look-alike tokens, real swap quotes and real addresses. When they make a mistake, Astute shows what it would have cost in their own currency, then explains the one habit that would have caught it. Graduates can claim a non-transferable badge on Solana.

**Live:** https://astute.vercel.app · **Evidence page:** https://astute.vercel.app/under-the-hood

Built for the Long Tail hackathon (Superteam × Coingecko API), Consumer Apps track.

![Welcome](docs/screenshots/01-welcome.png)
![The landing page compares a whole address, then shows a live look-alike](docs/screenshots/01b-landing-address.png)

---

## The three missions

Each mission uses a different kind of interaction, and every one follows the same rule: **show the consequence in money first, then the lesson, calmly.**

### 1. Spot the Fake: an investigation

Two or three real Solana tokens share a name like "WIF". Only one is the real coin. The learner opens evidence (liquidity, pool age, holders, whether more can be minted) and decides. Only one check settles it: **does the address match the one Coingecko lists for that coin?**

The other tokens are not invented. They are real look-alikes found with Coingecko's onchain pool search. If the learner picks one, Astute gets a live Jupiter quote for selling it straight back and shows the loss.

The coins rotate daily from a list of ten well-known Solana coins, each checked for real same-name copies: two "buy" cases and one "you've been paid" case (USDC or USDT), because a fake payment is a different scam.

![Spot the Fake evidence board](docs/screenshots/02-spot-the-fake.png)
![What a wrong pick would have cost](docs/screenshots/03-spot-outcome.png)

### 2. Swap Smart: an experiment

Same swap, two pools. The learner predicts which swap costs more, a widely traded token or a thin but real token trending today, then slides the amount from 1 to 50 SOL and watches real Jupiter quotes for both pools update side by side. At 1 SOL the costs are about the same. At 50 SOL the thin pool costs more (how much more depends on the day's pools; the app shows the live figures), and Astute explains why: the swap is a much bigger share of that pool.

![Swap Smart at 50 SOL](docs/screenshots/04-swap-smart.png)

### 3. Send Safely: a decision

Four transfers to review before confirming: a wrong amount, a clean transfer, a **poisoned look-alike address** planted in the learner's history, and a send aimed at a token's mint address instead of a wallet. "Check this address" compares the address with the saved contact and asks a real Solana RPC node what kind of account it is.

![Send Safely](docs/screenshots/05-send-safely.png)

### Graduation

The learner sees a safety profile: how many answers were right first time, what each mistake would have cost, and the habit each mission trained. They can then claim a graduation badge.

![Graduation profile](docs/screenshots/06-graduation.png)
![Graduation badge](docs/screenshots/07-badge.png)

---

## How the Coingecko API is used

Coingecko is the source of truth for what a token *is* and what the market looks like. All calls go through Astute's server. The API key is read only in [`src/lib/server/coingecko.ts`](src/lib/server/coingecko.ts), which imports `server-only`, so any attempt to import it into browser code fails the build. The key is never sent to the browser or committed.

| Endpoint | Used in | What Astute reads |
|---|---|---|
| `/simple/price` | Practice wallet, every money figure | SOL and USDC prices in 11 currencies, so losses show in the learner's own currency |
| `/coins/{id}` | Spot the Fake, Send Safely | `platforms.solana`: the **only** test of whether a token is genuine |
| `/onchain/search/pools` | Spot the Fake | Real tokens with the same symbol but a different mint (the look-alikes) |
| `/onchain/networks/solana/tokens/{address}` | Spot the Fake, Swap Smart | Liquidity in money, price, decimals |
| `/onchain/networks/solana/tokens/{address}/info` | Spot the Fake | Mint and freeze authority, holder count |
| `/onchain/networks/solana/tokens/{address}/pools` | Spot the Fake | Age of the oldest of a token's busiest pools |
| `/onchain/networks/solana/trending_pools` | Swap Smart | Today's thin-but-real token: listed on Coingecko, trading against SOL in a pool at least 30 days old holding $40k–$300k |
| `/onchain/networks/solana/tokens/{address}/top_holders` | Spot the Fake | Holder concentration (beta, at most 40 holders; a supporting signal only) |

**Rules Astute follows with this data:**

- **One test for "genuine".** A token is the real one only if its mint matches the Solana address Coingecko lists for that coin. Liquidity, age, holders and authorities are shown as evidence, never as a safety verdict.
- **Nothing invented.** If a live call fails, Astute shows a saved example clearly labelled with its date (`src/data/snapshots/`), or says the data isn't available.
- **Attribution on every screen** that shows Coingecko data: "Data by Coingecko API", linking to Coingecko's API page.
- **Calm with the quota.** Responses are cached in memory for between 60 seconds and 24 hours depending on how fast the data changes, and identical requests made at the same moment share one call.

### See it yourself: `/under-the-hood`

[astute.vercel.app/under-the-hood](https://astute.vercel.app/under-the-hood) lists every call above. Anyone can run each one live and see the raw JSON exactly as Coingecko returned it, with the HTTP status, timing and size. Only the listed calls can run, inputs are validated, and identical calls are shared for 15 seconds.

![Under the hood](docs/screenshots/08-under-the-hood.png)

---

## How Solana is used

- **Real Solana tokens and addresses.** Every token in Spot the Fake and Swap Smart is a real SPL token on Solana mainnet.
- **Jupiter quotes** (`api.jup.ag/swap/v1/quote`, with `/swap/v2/order` as fallback) give real swap outputs, price impact and minimum received at 1% slippage. Nothing is ever swapped. Calls are queued to respect Jupiter's keyless rate limit.
- **Solana RPC** (`getAccountInfo`, jsonParsed) tells Send Safely whether an address is a wallet, a token mint, a token account, a program or unused.
- **Address poisoning, made real.** Send Safely creates the look-alike address the way attackers do, with base58 arithmetic that keeps the first and last characters ([`src/lib/base58.ts`](src/lib/base58.ts)).
- **Graduation badge: a Metaplex Core asset** in the "Astute Graduates" collection, currently on **devnet**:
  - The learner signs a plain message (free; it cannot move funds) to prove the wallet is theirs. The server verifies the ed25519 signature, and the message expires after 10 minutes.
  - Astute's own wallet pays the fee and mints the badge to the learner.
  - It's **non-transferable**: a `PermanentFreezeDelegate` plugin set to frozen, with authority `None`, so nobody can unfreeze it.
  - **One per wallet, capped:** the server checks the chain for an existing badge from the collection, and the collection's `numMinted` enforces a hard cap. Nothing extra needs to run.
  - Collection: [`EPQDt161gABzhRvBXZXMjE4dg3JzgiUmt44cbZQR4fuz`](https://solscan.io/account/EPQDt161gABzhRvBXZXMjE4dg3JzgiUmt44cbZQR4fuz?cluster=devnet) (devnet). To see the badge in your wallet, switch the wallet to devnet (often called testnet or developer mode).

---

## Design

Warm ivory paper, sage and forest green, charcoal text, coral only for warnings. Newsreader for the headlines, Instrument Sans for text, IBM Plex Mono for addresses. Addresses are grouped in fours so people can compare the whole thing, block by block. The lessons teach that the start and end alone can be faked. Motion respects `prefers-reduced-motion`. Progress is kept in the browser (localStorage); there are no accounts.

---

## Run it locally

Requirements: Node.js 20.9 or later and a Coingecko API key with onchain access (Analyst plan or above).

```bash
npm install
cp .env.example .env.local   # then fill in COINGECKO_API_KEY
npm run dev
```

Open http://localhost:3000.

### Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `COINGECKO_API_KEY` | Yes | Coingecko Pro API key (server-side only) |
| `COINGECKO_API_BASE` | No | Defaults to `https://pro-api.coingecko.com/api/v3` |
| `JUPITER_API_KEY` | No | Faster Jupiter quotes; keyless works |
| `SOLANA_RPC_URL` | No | Mainnet RPC for address checks; defaults to the public endpoint |
| `NEXT_PUBLIC_SITE_URL` | For the badge | Public URL used in badge metadata |
| `BADGE_CLUSTER` | For the badge | `devnet` or `mainnet` |
| `BADGE_AUTHORITY_SECRET` | For the badge | The app's minting wallet. Create it with `node scripts/create-badge-wallet.mjs`, which never prints the secret |
| `BADGE_COLLECTION` / `BADGE_COLLECTION_DEVNET` | For the badge | Create the collection with `node --env-file=.env.local scripts/create-collection.mjs devnet <siteUrl>` |
| `BADGE_MAX_MINTS` | No | Hard cap, default 60 |
| `BADGE_GRADUATES_SINCE` | No | The landing page lists badges minted after this time (default `2026-12-12T00:00:00Z`, which leaves out pre-launch test mints) |

Without the badge variables, everything works except claiming, which the page explains calmly.

### Scripts

- `node scripts/verify-apis.mjs`: checks that each Coingecko and Jupiter endpoint responds with the fields Astute relies on.
- `node scripts/snapshot.mjs [baseUrl]`: refreshes the dated fallback examples in `src/data/snapshots/` with every coin that can be built, so the fallback still rotates daily (written only when the data is live).

## What's next

- Bring the check to any token, starting with a curated list of major coins.

---

## Project structure

```
src/
  app/
    learn/                 hub, spot-the-fake, swap-smart, send-safely, graduate
    under-the-hood/        live API evidence page
    api/                   server routes: prices, spot, swap, send, badge, under-the-hood
  lib/
    server/                coingecko.ts (only place the key is read), jupiter.ts, solana.ts, badge.ts, cache.ts
    spot/ swap/ send/      mission logic
    base58.ts              look-alike address generation
    progress.ts            local progress store
  data/snapshots/          dated fallback data
scripts/                   API verification, snapshots, badge setup
```

Built with Next.js 16, React 19, Tailwind CSS 4, Metaplex Core and Umi, and the Solana wallet adapter (Wallet Standard).

---

*Astute is an educational tool. Nothing in it is financial advice, and no real funds are ever used in the missions.*
