"use client";

import { useEffect, useRef, useState } from "react";
import { Count } from "@/components/count";
import { useMarket } from "@/components/providers";
import { Address, Attribution, Skeleton, TokenAvatar, cx } from "@/components/ui";
import { formatTokenAmount } from "@/lib/format";
import { prefersReduced } from "@/lib/motion";
import { loadDeck } from "@/lib/spot/deck-client";
import type { SpotCase, SpotDeck } from "@/lib/spot/types";

/**
 * A short, self-playing replay of one real Spot the Fake case. This is the only place in
 * Astute that plays itself: inside the missions, nothing happens until the learner acts.
 *
 * 0 the tokens appear · 1 their evidence fills in · 2 the real one's address is compared
 * with Coingecko's listing · 3 it settles as a match and the look-alikes step back.
 */
const AT = [0, 900, 2300, 3900];
const LOOP_MS = 8600;

function pickCase(deck: SpotDeck): SpotCase | null {
  const usable = deck.cases.filter((c) => c.tokens.some((t) => t.genuine) && c.tokens.length >= 2);
  return usable.find((c) => c.coinId === "dogwifcoin" && c.tokens.length === 3) ?? usable.sort((a, b) => b.tokens.length - a.tokens.length)[0] ?? null;
}

export function HeroDemo() {
  const { money } = useMarket();
  const [deck, setDeck] = useState<SpotDeck | null>(null);
  const [failed, setFailed] = useState(false);
  const [phase, setPhase] = useState(0);
  const [cycle, setCycle] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadDeck().then(setDeck, () => setFailed(true));
  }, []);

  // Plays only while on screen; with reduced motion it shows the final frame and stays still.
  useEffect(() => {
    const el = box.current;
    if (!deck || !el) return;
    let timers: number[] = [];
    const stop = () => {
      timers.forEach(clearTimeout);
      timers = [];
    };
    const play = () => {
      stop();
      if (prefersReduced()) return setPhase(3);
      setPhase(0);
      setCycle((c) => c + 1);
      AT.slice(1).forEach((t, i) => timers.push(window.setTimeout(() => setPhase(i + 1), t)));
      timers.push(window.setTimeout(play, LOOP_MS));
    };
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? play() : stop()), { threshold: 0.35 });
    io.observe(el);
    return () => {
      io.disconnect();
      stop();
    };
  }, [deck]);

  const c = deck && pickCase(deck);
  if (failed || (deck && !c)) return null;

  const genuine = c?.tokens.find((t) => t.genuine);
  const maxLiq = Math.max(1, ...(c?.tokens.map((t) => t.liquidityUsd ?? 0) ?? [1]));

  return (
    <div ref={box} className="w-full animate-rise [animation-delay:240ms]" aria-label="A replay of one Spot the Fake case">
      <div className="rounded-[var(--radius-panel)] bg-white/70 p-4 shadow-[0_1px_0_rgba(30,34,32,.04),0_18px_40px_-24px_rgba(30,34,32,.3)] ring-1 ring-ivory-200 sm:p-5">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-sage-600">Spot the Fake · replay</p>
          <p className="text-[12px] text-ink-600">{c ? `Which ${c.symbol} is real?` : " "}</p>
        </div>

        {!c ? (
          <div className="mt-4 grid grid-cols-3 gap-2" aria-hidden>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-[136px] rounded-[var(--radius-control)]" />
            ))}
            <Skeleton className="col-span-3 mt-1 h-[118px] rounded-[var(--radius-control)]" />
          </div>
        ) : (
          <div key={cycle}>
            <div className={cx("mt-4 grid gap-2", c.tokens.length === 2 ? "grid-cols-2" : "grid-cols-3")}>
              {c.tokens.map((t, i) => {
                const settled = phase >= 3;
                return (
                  <div
                    key={t.address}
                    className={cx(
                      "flex min-w-0 animate-rise flex-col items-center gap-1.5 rounded-[var(--radius-control)] px-1.5 py-3 text-center transition-[box-shadow,background-color] duration-500",
                      settled && t.genuine ? "bg-sage-100 ring-2 ring-forest-700" : "bg-ivory-50 ring-1 ring-ivory-200",
                      settled && !t.genuine && "animate-dim",
                    )}
                    style={{ animationDelay: `${i * 90}ms` }}
                  >
                    <TokenAvatar src={t.imageUrl} symbol={t.symbol} size={30} />
                    <p className="w-full truncate text-[13px] font-medium text-ink-900">{t.symbol}</p>
                    <div className={cx("w-full transition-opacity duration-300", phase >= 1 ? "opacity-100" : "opacity-0")}>
                      <p className="text-[11px] text-ink-600">Liquidity</p>
                      <p className="tabular text-[13px] text-ink-900">{t.liquidityUsd === null ? "—" : money(t.liquidityUsd)}</p>
                      <span className="mx-auto mt-1 block h-1 w-[85%] overflow-hidden rounded-full bg-ivory-200">
                        {phase >= 1 && (
                          <span
                            className="block h-full origin-left animate-fill rounded-full bg-sage-600"
                            style={{ width: `${Math.max(2, ((t.liquidityUsd ?? 0) / maxLiq) * 100)}%`, animationDuration: "800ms", animationDelay: `${i * 90}ms` }}
                          />
                        )}
                      </span>
                      <p className="mt-1.5 text-[11px] text-ink-600">Holders</p>
                      <p className="tabular text-[13px] text-ink-900">
                        {t.holdersCount === null ? "—" : phase >= 1 ? <Count value={t.holdersCount} from={0} format={(n) => formatTokenAmount(Math.round(n))} duration={900} /> : "0"}
                      </p>
                    </div>
                    <span
                      className={cx(
                        "mt-0.5 rounded-full px-2 py-0.5 text-[11px] font-medium",
                        settled ? "animate-rise" : "invisible",
                        t.genuine ? "bg-forest-700 text-ivory-50" : "bg-ivory-200 text-ink-700",
                      )}
                    >
                      {t.genuine ? "Matches" : "Different"}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* The one check that settles it */}
            <div className={cx("mt-2 rounded-[var(--radius-control)] bg-sage-50 px-3 py-2.5 ring-1 ring-sage-200 transition-opacity duration-300", phase >= 2 ? "opacity-100" : "opacity-0")}>
              <p className="text-[11px] text-ink-600">Coingecko lists {c.coinName} as</p>
              <Address value={c.official.address} className="text-[12px] leading-5" />
              <p className="mt-1.5 text-[11px] text-ink-600">{genuine?.label ?? "This token"}</p>
              {phase >= 2 && genuine && <Address value={genuine.address} against={c.official.address} trace className="text-[12px] leading-5" />}
            </div>
          </div>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1">
        <p className="text-[12px] text-ink-600">A real case, played back. In the mission, you open each clue yourself.</p>
        <Attribution className="text-[12px]" asOf={deck?.asOf} snapshot={deck?.source === "snapshot"} />
      </div>
    </div>
  );
}
