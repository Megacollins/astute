"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { PricesResponse } from "@/app/api/prices/route";
import { formatMoney, guessCurrency, type CurrencyCode } from "@/lib/format";
import { updateProgress, useProgress } from "@/lib/progress";

type Ctx = {
  currency: CurrencyCode;
  setCurrency: (c: CurrencyCode) => void;
  prices: PricesResponse | null;
  /** Converts USD to the user's currency using Coingecko's SOL price ratio. */
  fromUsd: (usd: number) => number | null;
  money: (usd: number) => string;
};

const noop = () => () => {};
const MarketCtx = createContext<Ctx | null>(null);

export function Providers({ children }: { children: React.ReactNode }) {
  const progress = useProgress();
  const guessed = useSyncExternalStore(noop, guessCurrency, () => "usd" as CurrencyCode);
  const [prices, setPrices] = useState<PricesResponse | null>(null);

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/prices")
        .then((r) => r.json())
        .then((j: PricesResponse) => alive && setPrices(j))
        .catch(() => {});
    load();
    const t = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  const currency = progress.currency ?? guessed;
  const setCurrency = useCallback((c: CurrencyCode) => updateProgress((p) => ({ ...p, currency: c })), []);

  const fromUsd = useCallback(
    (usd: number) => {
      if (currency === "usd") return usd;
      const sol = prices?.prices.solana;
      if (!sol?.usd || !sol[currency]) return null;
      return usd * (sol[currency] / sol.usd);
    },
    [currency, prices],
  );

  const money = useCallback(
    (usd: number) => {
      const v = fromUsd(usd);
      return v === null ? formatMoney(usd, "usd") : formatMoney(v, currency);
    },
    [fromUsd, currency],
  );

  const value = useMemo(() => ({ currency, setCurrency, prices, fromUsd, money }), [currency, setCurrency, prices, fromUsd, money]);
  return <MarketCtx.Provider value={value}>{children}</MarketCtx.Provider>;
}

export function useMarket() {
  const c = useContext(MarketCtx);
  if (!c) throw new Error("useMarket outside Providers");
  return c;
}
