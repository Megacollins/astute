"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useMarket } from "./providers";
import { readProgress, useProgress } from "@/lib/progress";
import { practiceWalletUsd } from "@/lib/wallet";
import { Count } from "./count";
import { cx } from "./ui";

export function Wordmark({ className }: { className?: string }) {
  return (
    <Link href="/" className={cx("group inline-flex items-baseline gap-1.5 font-serif text-[24px] leading-none text-forest-900", className)}>
      <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden className="translate-y-[2px] text-forest-700">
        <path d="M10 2 L17.5 17 H2.5 Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M6.6 12.2 H13.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <span className="tracking-[-0.02em]">Astute</span>
    </Link>
  );
}

/** Dots already shown as complete in this visit, so only a new completion lights up. */
const seenDots: boolean[] = [];
/** Mistakes already shown on the wallet, so only a new one lands on it. */
const seenMistakes = { n: null as number | null };

export function TopBar() {
  const { prices, money } = useMarket();
  const progress = useProgress();
  const wallet = practiceWalletUsd(prices, progress.avoidedLossUsd);
  const done = (["spot", "swap", "send"] as const).map((m) => progress.missions[m].done);
  useEffect(() => {
    done.forEach((d, i) => d && (seenDots[i] = true));
  });

  // A new practice loss shows on the wallet for a moment, then the balance simply is what it is.
  const count = progress.mistakes.length;
  const last = progress.mistakes.at(-1);
  const fresh = seenMistakes.n !== null && count > seenMistakes.n && !!last && last.lossUsd >= 0.01;
  useEffect(() => {
    // On arrival, what's already saved counts as seen (React's first pass reports an empty store).
    if (seenMistakes.n === null) {
      seenMistakes.n = readProgress().mistakes.length;
      return;
    }
    const t = window.setTimeout(() => (seenMistakes.n = count), 2600);
    return () => clearTimeout(t);
  }, [count]);

  return (
    <header className="sticky top-0 z-30 border-b border-ivory-200/80 bg-ivory-50/90 backdrop-blur-[6px]">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-5">
        <Wordmark />
        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-1.5 sm:flex" aria-label={`${done.filter(Boolean).length} of 3 missions complete`}>
            {done.map((d, i) => (
              <span key={i} className={cx("size-2 rounded-full transition-[background-color,scale] duration-300", d ? "bg-forest-700" : "scale-75 bg-ivory-300", d && !seenDots[i] && "animate-lit")} />
            ))}
          </div>
          <span className="relative">
          <Link
            href="/learn"
            aria-label="Practice wallet"
            className="flex min-h-11 items-center gap-2 rounded-full bg-white/80 px-4 text-[14px] whitespace-nowrap ring-1 ring-inset ring-ivory-200 transition hover:ring-sage-300"
          >
            <span className="text-ink-600 max-[379px]:hidden">Practice wallet</span>
            <span className="tabular font-medium text-ink-900">{wallet === null ? "—" : <Count value={wallet} format={money} remember="top-bar" duration={700} />}</span>
          </Link>
          {fresh && (
            <span key={count} role="status" className="absolute top-full right-3 mt-1.5 animate-toast rounded-full bg-coral-50 px-2.5 py-1 text-[13px] font-medium whitespace-nowrap text-coral-700 ring-1 ring-coral-100">
              −{money(last.lossUsd)} practice money
            </span>
          )}
          </span>
        </div>
      </div>
    </header>
  );
}
