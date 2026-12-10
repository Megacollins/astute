"use client";

import { useMarket } from "@/components/providers";
import { Attribution, Button } from "@/components/ui";
import { PRACTICE_WALLET, practiceWalletUsd } from "@/lib/wallet";

export function HomeWallet() {
  const { prices, money } = useMarket();
  const total = practiceWalletUsd(prices);
  return (
    <section className="bg-forest-800 text-ivory-50">
      <div className="mx-auto grid max-w-5xl gap-8 px-5 py-14 sm:grid-cols-[1.2fr_1fr] sm:items-end">
        <div>
          <p className="text-[13px] uppercase tracking-[0.14em] text-sage-200">Your practice wallet</p>
          <p className="tabular mt-3 font-serif text-[52px] leading-none sm:text-[64px]">{total === null ? "…" : money(total)}</p>
          <p className="mt-4 text-sage-100">
            {PRACTICE_WALLET.sol} SOL and {PRACTICE_WALLET.usdc} USDC of pretend money, valued at today&apos;s real prices. Lose
            some of it here so you never lose the real thing.
          </p>
        </div>
        <div className="flex flex-col items-start gap-4 sm:items-end">
          <Button href="/learn" size="lg" variant="secondary">
            Open my practice wallet
          </Button>
          <Attribution dark asOf={prices?.asOf} snapshot={prices?.source === "snapshot"} />
        </div>
      </div>
    </section>
  );
}
