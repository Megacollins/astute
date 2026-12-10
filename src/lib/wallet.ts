import type { PricesResponse } from "@/app/api/prices/route";

/** The pretend balances every learner starts with. No real funds, ever. */
export const PRACTICE_WALLET = { sol: 2, usdc: 150 } as const;

/** Practice wallet value in USD, minus what mistakes in the missions would have cost. */
export function practiceWalletUsd(prices: PricesResponse | null, lossesUsd = 0) {
  const sol = prices?.prices.solana?.usd;
  const usdc = prices?.prices["usd-coin"]?.usd;
  if (!sol || !usdc) return null;
  return PRACTICE_WALLET.sol * sol + PRACTICE_WALLET.usdc * usdc - lossesUsd;
}
