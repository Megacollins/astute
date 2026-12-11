"use client";

import { useEffect, useState } from "react";
import { useMarket } from "@/components/providers";
import { Address, Attribution, Button, TokenAvatar } from "@/components/ui";
import { formatTokenAmount } from "@/lib/format";
import type { SpotCase, SpotDeck, SpotToken } from "@/lib/spot/types";

/**
 * Today's most convincing pair: a real coin and the look-alike holding the most money.
 * Skips the coin whose address the page has just shown, so the question stays open.
 */
function pickPair(deck: SpotDeck): { c: SpotCase; pair: SpotToken[] } | null {
  const options = deck.cases.flatMap((c) => {
    const real = c.tokens.find((t) => t.genuine);
    const copy = c.tokens
      .filter((t) => !t.genuine && t.liquidityUsd !== null && t.holdersCount !== null)
      .sort((a, b) => (b.liquidityUsd ?? 0) - (a.liquidityUsd ?? 0))[0];
    // Ordered by address, so position never gives the answer away.
    return real && copy ? [{ c, copy, pair: [real, copy].sort((a, b) => (a.address < b.address ? -1 : 1)) }] : [];
  });
  const fresh = options.filter((o) => o.c.coinId !== "dogwifcoin");
  return (fresh.length ? fresh : options).sort((a, b) => (b.copy.liquidityUsd ?? 0) - (a.copy.liquidityUsd ?? 0))[0] ?? null;
}

export function HomeLiveExample() {
  const { money } = useMarket();
  const [deck, setDeck] = useState<SpotDeck | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch("/api/spot/cases")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setDeck)
      .catch(() => setFailed(true));
  }, []);

  const found = deck && pickPair(deck);
  // Never show an invented example: with no data at all, the section steps aside.
  if (failed || (deck && !found)) return null;

  return (
    <section className="mx-auto max-w-5xl px-5 pt-14 sm:pt-16" aria-label="A live example">
      <h2 className="max-w-[22ch] text-[30px] leading-tight sm:text-[36px]">Same name on Solana today. Only one is real.</h2>
      <p className="mt-3 max-w-[50ch] text-ink-700">
        {found ? (
          <>Both of these call themselves {found.c.symbol}. One is {found.c.coinName}. The other only looks like it.</>
        ) : (
          <>Finding two tokens that share a name…</>
        )}
      </p>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4">
        {found
          ? found.pair.map((t) => (
              <div key={t.address} className="min-w-0 animate-fade rounded-[var(--radius-panel)] bg-white/60 p-4 ring-1 ring-ivory-200 sm:p-6">
                <div className="flex items-center gap-3">
                  <TokenAvatar src={t.imageUrl} symbol={t.symbol} size={40} />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink-900">{t.symbol}</p>
                    <p className="truncate text-[13px] text-ink-600">{t.name}</p>
                  </div>
                </div>
                <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <dt className="text-[13px] text-ink-600">Liquidity</dt>
                    <dd className="tabular font-serif text-[22px] leading-tight text-ink-900 sm:text-[26px]">{money(t.liquidityUsd ?? 0)}</dd>
                  </div>
                  <div>
                    <dt className="text-[13px] text-ink-600">Holders</dt>
                    <dd className="tabular font-serif text-[22px] leading-tight text-ink-900 sm:text-[26px]">{formatTokenAmount(t.holdersCount ?? 0)}</dd>
                  </div>
                </dl>
                <p className="mt-3">
                  <Address value={t.address} compact />
                </p>
              </div>
            ))
          : [0, 1].map((i) => <div key={i} className="h-[232px] animate-skeleton rounded-[var(--radius-panel)] bg-ivory-100 sm:h-[196px]" />)}
      </div>

      <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Attribution asOf={deck?.asOf} snapshot={deck?.source === "snapshot"} />
        <Button href="/learn/spot-the-fake">
          Learn to tell them apart <span aria-hidden>→</span>
        </Button>
      </div>
    </section>
  );
}
