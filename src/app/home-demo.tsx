"use client";

import { useEffect, useRef, useState } from "react";
import { Count } from "@/components/count";
import { useMarket } from "@/components/providers";
import { Address, Attribution, Button, Skeleton, TokenAvatar, cx } from "@/components/ui";
import { ageFrom, formatTokenAmount } from "@/lib/format";
import { prefersReduced } from "@/lib/motion";
import { loadDeck } from "@/lib/spot/deck-client";
import type { SpotCase, SpotDeck, SpotToken } from "@/lib/spot/types";

/**
 * "Watch someone almost spend $50 on the wrong token": a short story told with one real case.
 * This is the only place in Astute that plays itself; inside the missions nothing happens until
 * the learner acts. Every figure comes from the case data (live, or the dated fallback).
 *
 * 0 typing · 1 the message · 2 the search · 3 the results · 4 the wrong one is tapped ·
 * 5–7 its evidence, one fact at a time · 8 the consequence · 9 rewind: Coingecko's listing ·
 * 10 the tapped address doesn't match · 11 the real one does · 12 one check
 */
const AT = [0, 900, 2300, 3300, 4900, 5900, 7100, 8300, 9700, 13800, 14800, 17600, 20600];
const END = AT.length - 1;
const SCENES = [0, 5, 9, 12]; // first phase of each scene

function pickCase(deck: SpotDeck): SpotCase | null {
  const usable = deck.cases.filter((c) => c.scenario.consequence.kind === "buy" && c.tokens.some((t) => t.genuine) && c.tokens.some((t) => !t.genuine));
  return usable.find((c) => c.coinId === "dogwifcoin") ?? usable[0] ?? null;
}

/** The copy someone taps: the one with the thinnest pools that still reports them. */
function pickWrong(c: SpotCase): SpotToken {
  const fakes = c.tokens.filter((t) => !t.genuine);
  return [...fakes].sort((a, b) => (a.liquidityUsd ?? Infinity) - (b.liquidityUsd ?? Infinity))[0];
}

export function HeroDemo() {
  const { money } = useMarket();
  const [deck, setDeck] = useState<SpotDeck | null>(null);
  const [failed, setFailed] = useState(false);
  const [phase, setPhase] = useState(0);
  const [run, setRun] = useState(0);
  const [reduced] = useState(() => prefersReduced());
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ h: number; grow: boolean } | null>(null);
  const timers = useRef<number[]>([]);
  const at = useRef(0);

  useEffect(() => {
    loadDeck().then(setDeck, () => setFailed(true));
  }, []);

  const stop = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  const play = (from: number) => {
    stop();
    for (let i = from + 1; i <= END; i++)
      timers.current.push(
        window.setTimeout(() => {
          at.current = i;
          setPhase(i);
        }, AT[i] - AT[from]),
      );
  };
  const replay = () => {
    at.current = 0;
    setPhase(0);
    setRun((r) => r + 1);
    play(0);
  };

  // The card is as tall as the beat on screen, easing between beats, so it never shows an empty area.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    // Growing eases open; shrinking is immediate, so there's never a gap under a shorter beat.
    const ro = new ResizeObserver(() => setSize((s) => ({ h: el.offsetHeight, grow: s !== null && el.offsetHeight > s.h })));
    ro.observe(el);
    return () => ro.disconnect();
  }, [deck, reduced]);

  // Plays while a fair part of it is on screen, and picks up where it paused. "Fair" is a third of
  // the card or 160px, whichever is less, so a tall card on a short phone screen still starts.
  useEffect(() => {
    const el = box.current;
    if (!deck || !el || reduced) return;
    let playing = false;
    const io = new IntersectionObserver(
      ([e]) => {
        const seen = e.isIntersecting && e.intersectionRect.height >= Math.min(e.boundingClientRect.height / 3, 160);
        if (seen && !playing && at.current < END) {
          playing = true;
          play(at.current);
        } else if (!seen && playing) {
          playing = false;
          stop();
        }
      },
      { threshold: [0, 0.05, 0.1, 0.2, 0.3, 0.5, 0.75, 1] },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- play/stop only touch refs and setters
  }, [deck, reduced]);

  const c = deck && pickCase(deck);
  if (failed || (deck && !c)) return null;
  const usd = c?.scenario.consequence.kind === "buy" ? c.scenario.consequence.usd : 50;
  const wrong = c ? pickWrong(c) : null;
  const genuine = c?.tokens.find((t) => t.genuine) ?? null;
  const title = c ? `Watch someone almost spend ${money(usd)} on the wrong ${c.symbol}` : "Watch a mistake almost happen";

  return (
    <div ref={box} className="w-full animate-rise [animation-delay:240ms]">
      <div className="rounded-[var(--radius-panel)] bg-white/70 p-4 shadow-[0_1px_0_rgba(30,34,32,.04),0_18px_40px_-24px_rgba(30,34,32,.3)] ring-1 ring-ivory-200 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-sage-600">{title}</p>
          {c && !reduced && (
            <button
              type="button"
              onClick={replay}
              className="-mt-2 -mr-2 inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full px-3 text-[13px] font-medium text-ink-600 transition-colors hover:text-forest-700"
            >
              <span aria-hidden>↺</span> Replay
            </button>
          )}
        </div>

        {!c || !wrong || !genuine ? (
          <div className="mt-4 grid gap-2" aria-hidden>
            <Skeleton className="h-16 rounded-[var(--radius-control)]" />
            <Skeleton className="h-11 rounded-full" />
            <Skeleton className="h-[220px] rounded-[var(--radius-control)]" />
          </div>
        ) : reduced ? (
          <StillStory c={c} wrong={wrong} genuine={genuine} usd={usd} money={money} />
        ) : (
          <>
            <div className="mt-3 flex gap-1" aria-hidden>
              {SCENES.map((s, i) => (
                <span key={i} className="h-0.5 flex-1 overflow-hidden rounded-full bg-ivory-200">
                  <span className={cx("block h-full bg-forest-700 transition-[width] duration-500", phase >= s ? "w-full" : "w-0")} />
                </span>
              ))}
            </div>
            <div
              className={cx("relative mt-4 overflow-hidden", size?.grow && "transition-[height] duration-500 ease-[var(--ease-calm)]")}
              style={size === null ? undefined : { height: size.h }}
              aria-live="polite"
            >
              <div key={run} ref={stage}>
                {phase < 5 && <SceneMessage c={c} wrong={wrong} phase={phase} />}
                {phase >= 5 && phase < 9 && <SceneEvidence c={c} t={wrong} phase={phase} usd={usd} money={money} />}
                {phase >= 9 && phase < 12 && <SceneRewind c={c} wrong={wrong} genuine={genuine} phase={phase} />}
                {phase >= 12 && <SceneEnd usd={usd} money={money} />}
              </div>
            </div>
          </>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1">
        <p className="text-[12px] text-ink-600">A real case, played out. In the mission, you open each clue yourself.</p>
        <Attribution className="text-[12px]" asOf={deck?.asOf} snapshot={deck?.source === "snapshot"} />
      </div>
      <Button href="/learn/spot-the-fake" variant="secondary" className="mt-4 w-full sm:w-auto">
        Learn to tell them apart <span aria-hidden>→</span>
      </Button>
    </div>
  );
}

/* ───────── Scenes ───────── */

function SceneMessage({ c, wrong, phase }: { c: SpotCase; wrong: SpotToken; phase: number }) {
  return (
    <div>
      <p className="text-[12px] text-ink-600">{c.scenario.from}</p>
      <div className="mt-1.5 min-h-[4.5rem] rounded-[16px] rounded-tl-[4px] bg-sage-50 px-4 py-3 ring-1 ring-sage-200">
        {phase >= 1 ? (
          <p className="animate-fade font-serif text-[17px] leading-snug text-ink-900 italic">“{c.scenario.message}”</p>
        ) : (
          <span className="inline-flex gap-1.5 pt-2" aria-label="Typing">
            {[0, 1, 2].map((i) => (
              <span key={i} className="size-2 animate-typing rounded-full bg-sage-600" style={{ animationDelay: `${i * 160}ms` }} />
            ))}
          </span>
        )}
      </div>
      {phase >= 2 && (
        <div className="mt-4 flex min-h-11 animate-rise items-center gap-2.5 rounded-full bg-white px-4 ring-1 ring-ivory-300">
          <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden className="shrink-0 text-ink-400">
            <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path d="M11 11 L14.5 14.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <span className="text-[15px] font-medium text-ink-900">{c.symbol}</span>
          <span className="ml-auto text-[12px] text-ink-600">{phase >= 3 ? `${c.tokens.length} results` : "Searching…"}</span>
        </div>
      )}
      {phase >= 3 && (
        <ul className="mt-2 grid gap-1.5">
          {c.tokens.map((t, i) => {
            const tapped = phase >= 4 && t === wrong;
            return (
              <li
                key={t.address}
                className={cx(
                  "flex animate-rise items-center gap-3 rounded-[var(--radius-control)] px-3 py-2 transition-[background-color,box-shadow,scale] duration-300",
                  tapped ? "scale-[0.985] bg-sage-100 ring-2 ring-forest-700" : "bg-ivory-50 ring-1 ring-ivory-200",
                )}
                style={{ animationDelay: `${i * 110}ms` }}
              >
                <TokenAvatar src={t.imageUrl} symbol={t.symbol} size={28} />
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-medium text-ink-900">{t.symbol}</span>
                  <span className="block truncate text-[12px] text-ink-600">{t.name}</span>
                </span>
                <Address value={t.address} compact className="ml-auto text-[12px]" />
              </li>
            );
          })}
        </ul>
      )}
      {phase >= 4 && <p className="mt-3 animate-fade text-[13px] text-ink-600">They tap the one that looks right.</p>}
    </div>
  );
}

function SceneEvidence({ c, t, phase, usd, money }: { c: SpotCase; t: SpotToken; phase: number; usd: number; money: (n: number) => string }) {
  const age = ageFrom(t.oldestPoolCreatedAt);
  // $0 is a reported figure (an empty pool), not a missing one
  const share = t.liquidityUsd === null ? null : t.liquidityUsd > 0 ? usd / t.liquidityUsd : Infinity;
  const facts: Array<[string, React.ReactNode]> = [
    ["Money in its trading pools", t.liquidityUsd === null ? "Not reported" : <Count value={t.liquidityUsd} from={0} format={money} duration={700} />],
    ["Wallets holding it", t.holdersCount === null ? "Not reported" : <Count value={t.holdersCount} from={0} format={(n) => formatTokenAmount(Math.round(n))} duration={700} />],
    ["Oldest busy pool", age ? `${age.label} ago` : "Not reported"],
  ];
  return (
    <div className="animate-fade">
      <div className="flex items-center gap-3">
        <TokenAvatar src={t.imageUrl} symbol={t.symbol} size={36} />
        <div className="min-w-0">
          <p className="line-clamp-2 font-medium text-ink-900 [overflow-wrap:anywhere]">
            {t.symbol} <span className="font-normal text-ink-600">· {t.name}</span>
          </p>
          <Address value={t.address} compact className="text-[12px]" />
        </div>
      </div>
      <dl className="mt-4 divide-y divide-ivory-200 rounded-[var(--radius-control)] bg-ivory-50 ring-1 ring-ivory-200">
        {facts.map(([k, v], i) =>
          phase >= 5 + i ? (
            <div key={k} className="flex animate-rise items-baseline justify-between gap-3 px-3.5 py-2.5">
              <dt className="text-[13px] text-ink-600">{k}</dt>
              <dd className="tabular font-serif text-[19px] text-ink-900">{v}</dd>
            </div>
          ) : (
            <div key={k} className="flex items-baseline justify-between gap-3 px-3.5 py-2.5">
              <dt className="text-[13px] text-ink-400">{k}</dt>
              <dd className="h-5 w-16 rounded bg-ivory-200/70" />
            </div>
          ),
        )}
      </dl>
      {phase >= 8 && (
        <div className="mt-4 animate-rise rounded-[var(--radius-control)] bg-coral-50 p-4 ring-1 ring-coral-100">
          <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-coral-700">What would have happened</p>
          <p className="mt-1.5 text-[15px] leading-snug text-ink-900">
            {share !== null && t.liquidityUsd !== null ? (
              share >= 1 ? (
                <>
                  Its pools hold {money(t.liquidityUsd)} in total, less than the {money(usd)} they were about to spend.
                </>
              ) : (
                <>
                  Its pools hold {money(t.liquidityUsd)} in total: {money(usd)} would be {share < 0.01 ? "under 1%" : `${Math.round(share * 100)}%`} of all the money in them.
                </>
              )
            ) : (
              <>Its pool size isn&apos;t reported, so there&apos;s no telling what selling would return.</>
            )}{" "}
            And it isn&apos;t {c.coinName}.
          </p>
        </div>
      )}
    </div>
  );
}

function SceneRewind({ c, wrong, genuine, phase }: { c: SpotCase; wrong: SpotToken; genuine: SpotToken; phase: number }) {
  const row = (t: SpotToken, show: boolean) => {
    const same = t.address === c.official.address;
    return show ? (
      <div className="mt-3 animate-glide rounded-[var(--radius-control)] bg-white px-3.5 py-3 ring-1 ring-ivory-200">
        <div className="flex items-center justify-between gap-3">
          <p className="truncate text-[12px] text-ink-600">
            {t === wrong ? "The one they tapped" : "The other one"} · {t.name}
          </p>
          <span className={cx("shrink-0 animate-rise rounded-full px-2 py-0.5 text-[12px] font-medium [animation-delay:900ms]", same ? "bg-forest-700 text-ivory-50" : "bg-coral-50 text-coral-700")}>
            {same ? "Matches" : "Different"}
          </span>
        </div>
        <Address value={t.address} against={c.official.address} trace className="mt-1 text-[12.5px] leading-5" />
      </div>
    ) : null;
  };
  return (
    <div className="animate-fade">
      <p className="font-serif text-[20px] leading-snug text-ink-900">Rewind. The one check that settles it:</p>
      <div className="mt-3 rounded-[var(--radius-control)] bg-sage-50 px-3.5 py-3 ring-1 ring-sage-200">
        <p className="text-[12px] text-ink-600">Coingecko lists {c.coinName}&apos;s Solana address as</p>
        <Address value={c.official.address} className="mt-1 text-[12.5px] leading-5" />
      </div>
      {row(wrong, phase >= 10)}
      {row(genuine, phase >= 11)}
    </div>
  );
}

function SceneEnd({ usd, money }: { usd: number; money: (n: number) => string }) {
  return (
    <div className="flex animate-fade flex-col items-start py-4">
      <p className="font-serif text-[34px] leading-[1.1] text-ink-900">
        One check.
        <br />
        Ten seconds.
      </p>
      <p className="mt-3 font-serif text-[22px] leading-snug text-forest-700 italic">The {money(usd)} stays theirs.</p>
      <Button href="/learn/spot-the-fake" className="mt-7">
        Now you try <span aria-hidden>→</span>
      </Button>
    </div>
  );
}

/** With reduced motion: the same story, still, in order. */
function StillStory({ c, wrong, genuine, usd, money }: { c: SpotCase; wrong: SpotToken; genuine: SpotToken; usd: number; money: (n: number) => string }) {
  const age = ageFrom(wrong.oldestPoolCreatedAt);
  const share = wrong.liquidityUsd === null ? null : wrong.liquidityUsd > 0 ? usd / wrong.liquidityUsd : Infinity;
  return (
    <ol className="mt-4 grid gap-3 text-[14px] leading-snug text-ink-800 [overflow-wrap:anywhere]">
      <li>
        <b className="font-medium">1.</b> {c.scenario.from}: <i className="font-serif text-[16px]">“{c.scenario.message}”</i>
      </li>
      <li>
        <b className="font-medium">2.</b> A wallet search for {c.symbol} shows {c.tokens.length} tokens.
      </li>
      <li>
        <b className="font-medium">3.</b> They tap {wrong.name}: pools hold {wrong.liquidityUsd === null ? "an unreported amount" : money(wrong.liquidityUsd)},{" "}
        {wrong.holdersCount === null ? "holders not reported" : `${formatTokenAmount(wrong.holdersCount)} wallets hold it`}
        {age ? `, oldest busy pool ${age.label} old` : ""}.
      </li>
      <li>
        <b className="font-medium">4.</b>{" "}
        {share !== null ? `${money(usd)} would be ${share >= 1 ? "more than everything" : share < 0.01 ? "under 1%" : `${Math.round(share * 100)}%`} of all the money in its pools.` : ""} And it
        isn&apos;t {c.coinName}.
      </li>
      <li>
        <b className="font-medium">5.</b> Compared with Coingecko&apos;s listing, its address is different. The other one matches:
        <Address value={wrong.address} against={c.official.address} className="mt-1 block text-[12.5px] leading-5" />
        <Address value={genuine.address} against={c.official.address} className="mt-1 block text-[12.5px] leading-5" />
      </li>
      <li className="flex flex-wrap items-center justify-between gap-3">
        <span>
          <b className="font-medium">6.</b> One check. Ten seconds. The {money(usd)} stays theirs.
        </span>
        <Button href="/learn/spot-the-fake">
          Now you try <span aria-hidden>→</span>
        </Button>
      </li>
    </ol>
  );
}
