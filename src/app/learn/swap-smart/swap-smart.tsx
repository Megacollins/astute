"use client";

import { useEffect, useRef, useState } from "react";
import { SkipOpening, useOpening } from "@/components/opening";
import type { SwapPairResponse } from "@/app/api/swap/pair/route";
import type { SwapQuoteResponse } from "@/app/api/swap/quote/route";
import { Count } from "@/components/count";
import { useMarket } from "@/components/providers";
import { Attribution, Button, CheckDraw, Eyebrow, Panel, Skeleton, Spinner, TokenAvatar, cx } from "@/components/ui";
import { formatDate, formatTokenAmount } from "@/lib/format";
import { scrollStyle } from "@/lib/motion";
import { completeMission, recordActivity } from "@/lib/progress";
import type { SwapToken } from "@/lib/swap/pair";

const AMOUNTS = [1, 5, 10, 25, 50] as const;
type Amount = (typeof AMOUNTS)[number];
type Prediction = "deep" | "thin" | "same";
type QuoteState = SwapQuoteResponse | "loading" | "error";

export function SwapSmart() {
  const { prices, money } = useMarket();
  const [pair, setPair] = useState<SwapPairResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [amount, setAmount] = useState<Amount>(1);
  const [tried, setTried] = useState<Set<Amount>>(new Set([1]));
  // Every amount picked, latest last: the newest one with real quotes is what's shown.
  const [selected, setSelected] = useState<Amount[]>([1]);
  const [quotes, setQuotes] = useState<Record<string, QuoteState>>({});
  const [done, setDone] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/swap/pair")
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error);
        setPair(j);
      })
      .catch((e) => setError(e.message || "Could not load"));
  }, []);

  const solUsd = prices?.prices.solana?.usd ?? null;

  const requested = useRef(new Set<string>());
  const load = (a: Amount) => {
    if (!pair) return;
    for (const t of [pair.deep, pair.thin]) {
      const k = `${t.address}:${a}`;
      if (requested.current.has(k)) continue;
      requested.current.add(k);
      setQuotes((q) => ({ ...q, [k]: "loading" }));
      fetch(`/api/swap/quote?mint=${t.address}&sol=${a}`)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((j: SwapQuoteResponse) => setQuotes((q) => ({ ...q, [k]: j })))
        .catch(() => {
          // Let the learner try this amount again later.
          requested.current.delete(k);
          setQuotes((q) => ({ ...q, [k]: "error" }));
        });
    }
  };

  // Quotes are requested once the amount settles, so sliding across doesn't flood the quote service.
  useEffect(() => {
    if (!prediction) return;
    const id = window.setTimeout(() => load(amount), 450);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load only reads the current pair
  }, [amount, prediction]);

  if (error)
    return (
      <div className="pt-16">
        <Eyebrow>Swap Smart</Eyebrow>
        <h1 className="mt-4 text-[40px] leading-tight">The market data isn&apos;t reachable right now.</h1>
        <p className="mt-3 max-w-[56ch] text-ink-700">Astute only experiments with real quotes, so we&apos;d rather pause. Please try again in a minute.</p>
        <Button className="mt-8" onClick={() => window.location.reload()}>
          Try again
        </Button>
      </div>
    );
  if (!pair)
    return (
      <div className="pt-16" aria-live="polite">
        <Eyebrow>Swap Smart</Eyebrow>
        <h1 className="mt-4 text-[40px] leading-tight">Finding two pools to compare…</h1>
        <p className="mt-3 text-ink-700">Looking at today&apos;s Solana pools.</p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2" aria-hidden>
          {[0, 1].map((i) => (
            <Panel key={i} className="flex gap-5 p-5 sm:p-6">
              <Skeleton className="w-14 shrink-0" />
              <div className="grow">
                <Skeleton className="h-4 w-32" />
                <div className="mt-3 flex items-center gap-3">
                  <Skeleton className="size-9 rounded-full" />
                  <Skeleton className="h-5 w-24" />
                </div>
                <Skeleton className="mt-5 h-4 w-40" />
                <Skeleton className="mt-2 h-8 w-36" />
              </div>
            </Panel>
          ))}
        </div>
      </div>
    );

  const cost = (t: SwapToken, amount: Amount): Cost | null => {
    const q = quotes[`${t.address}:${amount}`];
    if (!q || q === "loading" || q === "error" || solUsd === null) return null;
    const out = Number(q.outRaw) / 10 ** t.decimals;
    const min = Number(q.minOutRaw) / 10 ** t.decimals;
    const paidUsd = amount * solUsd;
    // What the same SOL would buy at the small-trade rate, quoted at the same moment.
    // Falls back to Coingecko's market price if the reference quote is unavailable.
    const fair = q.refOutRaw ? (Number(q.refOutRaw) / 10 ** t.decimals) * (amount / 0.01) : paidUsd / t.priceUsd;
    const lostFrac = Math.max(0, 1 - out / fair);
    return { out, min, paidUsd, worthUsd: paidUsd * (out / fair), minUsd: paidUsd * Math.min(1, min / fair), lostUsd: paidUsd * lostFrac, impact: q.priceImpactPct, quote: q };
  };

  // Never animate toward a number that doesn't exist yet: keep the last real quotes on screen.
  const ready = (a: Amount) => !!cost(pair.deep, a) && !!cost(pair.thin, a);
  const shown = [...selected].reverse().find(ready) ?? null;
  const view: Amount = shown ?? amount;
  const failed = [pair.deep, pair.thin].some((t) => quotes[`${t.address}:${amount}`] === "error");
  const refreshing = prediction !== null && shown !== null && shown !== amount;
  const deepCost = cost(pair.deep, view);
  const thinCost = cost(pair.thin, view);
  const bothReady = deepCost && thinCost;
  const worst = bothReady ? Math.max(deepCost.lostUsd, thinCost.lostUsd) : null;
  // The prediction is about the first experiment: 1 SOL.
  const judge = (d: Cost | null, t: Cost | null): Prediction | null =>
    d && t ? (Math.abs(t.lostUsd - d.lostUsd) < Math.max(0.5, d.paidUsd * 0.002) ? "same" : t.lostUsd > d.lostUsd ? "thin" : "deep") : null;
  const actual = judge(cost(pair.deep, 1), cost(pair.thin, 1));

  const predict = (p: Prediction) => {
    setPrediction(p);
    load(amount);
    setTimeout(() => resultRef.current?.scrollIntoView({ behavior: scrollStyle(), block: "start" }), 150);
  };

  const finish = () => {
    if (done) return;
    setDone(true);
    // The receipt: at the largest amount tried, which swap cost more, by how much.
    const n = [...tried].filter(ready).sort((a, b) => b - a)[0];
    const d = n ? cost(pair.deep, n) : null;
    const th = n ? cost(pair.thin, n) : null;
    if (n && d && th) {
      const diff = th.lostUsd - d.lostUsd;
      const [pricier, cheaper] = diff >= 0 ? [pair.thin, pair.deep] : [pair.deep, pair.thin];
      recordActivity({
        mission: "swap",
        title: `At ${n} SOL, swapping into ${pricier.symbol} cost more than into ${cheaper.symbol}`,
        amountUsd: Math.abs(diff),
        amountNote: "difference",
        tone: "neutral",
        lesson: "Compare your amount with the pool's liquidity.",
      });
    }
    completeMission("swap", { correct: prediction === actual ? 1 : 0, total: 1, habits: tried.size >= 2 ? 1 : 0 });
  };

  return (
    <div className="pt-8 sm:pt-12">
      <Situation
        attribution={<Attribution onchain asOf={pair.asOf} snapshot={pair.source === "snapshot"} />}
        lines={[
          <>You want to swap 1 SOL{solUsd !== null && <>, about {money(solUsd)},</>} into a token.</>,
          <>Two real tokens are on offer. Each trades in its own pools.</>,
          <>
            {pair.deep.symbol}&apos;s pools hold {money(pair.deep.liquidityUsd)}. {pair.thin.symbol}&apos;s hold {money(pair.thin.liquidityUsd)}.
          </>,
        ]}
      >
        <h1 className="mt-8 max-w-[20ch] animate-rise text-[36px] leading-[1.08] sm:text-[48px]">Same swap, two pools. Which one costs you more?</h1>

        {/* The two pools */}
        <section className="mt-10 grid animate-rise gap-4 [animation-delay:120ms] sm:grid-cols-2" aria-label="Two tokens">
          <PoolCard t={pair.deep} other={pair.thin} tag="A widely traded token" />
          <PoolCard t={pair.thin} other={pair.deep} tag="A smaller token, trending today" />
        </section>
        <p className="mt-3 animate-fade text-[13px] text-ink-600 [animation-delay:300ms]">Both gauges are drawn to the same scale.</p>
        <Attribution className="mt-1" onchain asOf={pair.asOf} snapshot={pair.source === "snapshot"} />

        {/* Predict */}
        {!prediction && (
          <section className="mt-12 animate-rise [animation-delay:200ms]">
            <h2 className="text-[28px] leading-tight">Before we ask for real quotes: which swap do you think costs more?</h2>
            <p className="mt-2 text-ink-700">“Cost” is the value your own trade pushes away: how much less you get than a tiny swap would at that moment.</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              <Button variant="secondary" size="lg" onClick={() => predict("deep")}>
                Buying {pair.deep.symbol}
              </Button>
              <Button variant="secondary" size="lg" onClick={() => predict("thin")}>
                Buying {pair.thin.symbol}
              </Button>
              <Button variant="secondary" size="lg" onClick={() => predict("same")}>
                About the same
              </Button>
            </div>
          </section>
        )}
      </Situation>

      {/* The experiment */}
      <div ref={resultRef} className="scroll-mt-24">
        {prediction && (
          <section className="mt-12 animate-rise">
            <p className="text-[13px] font-medium uppercase tracking-[0.14em] text-ink-600">Real quotes from Jupiter</p>
            <h2 className="mt-1 text-[30px] leading-tight">
              Swapping <Count value={amount} format={wholeSol} className="tabular" /> SOL
              {solUsd !== null && (
                <>
                  {" "}
                  (<Count value={amount * solUsd} format={money} className="tabular" />)
                </>
              )}
            </h2>
            <AmountPicker
              value={amount}
              onChange={(a) => {
                setAmount(a);
                setTried((s) => new Set(s).add(a));
                setSelected((s) => [...s.filter((x) => x !== a), a]);
              }}
            />
            <div className="mt-2 min-h-6 text-[14px] text-ink-600" aria-live="polite">
              {refreshing && failed ? (
                <p>
                  Jupiter couldn&apos;t quote {amount} SOL just now, so we won&apos;t guess. Still showing {shown} SOL.
                </p>
              ) : refreshing ? (
                <p className="flex items-center gap-2">
                  <Spinner className="text-forest-700" /> Getting real quotes for {amount} SOL. Still showing {shown} SOL.
                </p>
              ) : (
                amount > 2 && <p>More than your practice wallet holds. Imagine it&apos;s your real savings.</p>
              )}
            </div>

            {bothReady && <Experiment pair={pair} deep={deepCost} thin={thinCost} sol={view} />}

            <div className={cx("mt-6 grid gap-4 transition-opacity duration-300 sm:grid-cols-2", refreshing && "opacity-70")}>
              <QuoteCard t={pair.deep} c={deepCost} state={quotes[`${pair.deep.address}:${view}`]} amount={view} worst={worst} />
              <QuoteCard t={pair.thin} c={thinCost} state={quotes[`${pair.thin.address}:${view}`]} amount={view} worst={worst} />
            </div>

            {bothReady && view === 1 && (
              <PredictionFeedback prediction={prediction} actual={actual!} deep={pair.deep} thin={pair.thin} deepCost={deepCost} thinCost={thinCost} />
            )}

            {bothReady && view === 1 && tried.size === 1 && (
              <p className="mt-6 text-[17px] text-ink-700">
                Now push it. Slide the amount up, or tap <b className="font-medium text-ink-900">10 SOL</b> or <b className="font-medium text-ink-900">50 SOL</b>, and watch
                what happens to each pool.
              </p>
            )}

            {bothReady && view > 1 && (
              <Panel key={view} tone={thinCost.lostUsd > thinCost.paidUsd * 0.02 ? "coral" : "sage"} className="mt-8 animate-rise p-6 sm:p-8">
                <p className="text-[19px] text-ink-900">
                  At {view} SOL, the {pair.thin.symbol} swap costs you <b className="tabular text-coral-700">{money(thinCost.lostUsd)}</b>. The same money
                  into {pair.deep.symbol} costs <b className="tabular">{money(deepCost.lostUsd)}</b>.
                </p>
                <p className="mt-2 text-ink-700">
                  Your {money(thinCost.paidUsd)} is {pct(thinCost.paidUsd / pair.thin.liquidityUsd)} of everything in {pair.thin.symbol}&apos;s pools, but only{" "}
                  {pct(deepCost.paidUsd / pair.deep.liquidityUsd)} of {pair.deep.symbol}&apos;s. The bigger your share of a pool, the further your own trade
                  pushes the price against you.
                </p>
              </Panel>
            )}
          </section>
        )}
      </div>

      {/* Lesson */}
      {bothReady && tried.size >= 2 && (
        <section className="mt-14 animate-rise">
          <h2 className="text-[34px] leading-tight sm:text-[40px]">Three numbers to read before every swap</h2>
          <ol className="mt-6 grid gap-6 sm:grid-cols-3">
            {[
              [
                "Liquidity",
                "How much money sits in the token's pools. Compare it with your amount: if your swap is more than about 1% of the pool, expect to pay for it.",
              ],
              [
                "Price impact",
                "How far your own trade moves the price. Swap apps show it as a percentage. Turn it into money: 5% of your savings is not a rounding error.",
              ],
              [
                "Minimum received",
                "The least you'll get if the price moves before your swap lands. If that number would upset you, swap less or wait.",
              ],
            ].map(([h, d], i) => (
              <li key={h}>
                <span className="font-serif text-[26px] text-sage-600">0{i + 1}</span>
                <h3 className="mt-1 font-sans text-[17px] font-medium text-ink-900">{h}</h3>
                <p className="mt-1 text-[15px] text-ink-700">{d}</p>
              </li>
            ))}
          </ol>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            {done ? (
              <Button href="/learn" size="lg">
                Back to my practice wallet
              </Button>
            ) : (
              <Button size="lg" onClick={finish}>
                Finish this mission <span aria-hidden>→</span>
              </Button>
            )}
          </div>
          {done && <p className="mt-4 text-[15px] font-medium text-forest-700"><CheckDraw />Swap Smart complete.</p>}
        </section>
      )}
    </div>
  );
}

type Cost = {
  out: number;
  min: number;
  paidUsd: number;
  worthUsd: number;
  minUsd: number;
  lostUsd: number;
  impact: number | null;
  quote: SwapQuoteResponse;
};

const wholeSol = (n: number) => String(Math.round(n));
const pct = (x: number) => (x < 0.001 ? "under 0.1%" : `${(x * 100).toFixed(x < 0.01 ? 2 : 1)}%`);

function PoolCard({ t, other, tag }: { t: SwapToken; other: SwapToken; tag: string }) {
  const { money } = useMarket();
  const max = Math.max(t.liquidityUsd, other.liquidityUsd);
  // Drawn to scale: the thin pool really is that much smaller.
  const fill = Math.max(0.03, t.liquidityUsd / max);
  return (
    <Panel className="flex gap-5 p-5 sm:p-6">
      <div className="relative w-14 shrink-0 overflow-hidden rounded-[10px] bg-ivory-100 ring-1 ring-ivory-200" aria-hidden>
        <div className="absolute inset-x-0 bottom-0 origin-bottom animate-grow bg-sage-300/80" style={{ height: `${fill * 100}%` }}>
          <div className="h-1 bg-sage-600/40" />
        </div>
      </div>
      <div className="min-w-0">
        <p className="text-[13px] text-ink-600">{tag}</p>
        <div className="mt-2 flex items-center gap-3">
          <TokenAvatar src={t.imageUrl} symbol={t.symbol} size={36} />
          <div className="min-w-0">
            <p className="truncate font-medium text-ink-900">{t.symbol}</p>
            <p className="truncate text-[13px] text-ink-600">{t.name}</p>
          </div>
        </div>
        <p className="mt-4 text-[13px] text-ink-600">Money in its trading pools</p>
        <p className="tabular font-serif text-[30px] leading-tight text-ink-900">{money(t.liquidityUsd)}</p>
      </div>
    </Panel>
  );
}

/** The setup, a line at a time, then the experiment. One tap skips it. */
function Situation({ lines, attribution, children }: { lines: React.ReactNode[]; attribution: React.ReactNode; children: React.ReactNode }) {
  const step = 750;
  const { phase, done, skip } = useOpening([...lines.map((_, i) => 250 + i * step), 250 + lines.length * step + 250]);
  return (
    <>
      <div className="flex min-h-11 items-center justify-between gap-4">
        <Eyebrow>Swap Smart · An experiment</Eyebrow>
        {!done && <SkipOpening onSkip={skip} />}
      </div>
      <div className="mt-5 grid max-w-[46ch] gap-1.5 font-serif text-[22px] leading-snug text-ink-800 sm:text-[24px]">
        {lines.map((l, i) => (
          <p key={i} className={cx(phase > i ? "animate-rise" : "invisible")}>
            {l}
          </p>
        ))}
      </div>
      {/* The opening already quotes Coingecko's pool figures, so it carries the credit too */}
      {!done && phase > 0 && <div className="mt-4 animate-fade">{attribution}</div>}
      {done && children}
    </>
  );
}

/** Your swap against each pool, side by side, and the difference in money. */
function Experiment({ pair, deep, thin, sol }: { pair: SwapPairResponse; deep: Cost; thin: Cost; sol: Amount }) {
  const { money } = useMarket();
  const diff = thin.lostUsd - deep.lostUsd;
  const pricier = diff >= 0 ? pair.thin : pair.deep;
  const cheaper = diff >= 0 ? pair.deep : pair.thin;
  // One fixed scale for both bars: full width is the largest share this experiment can reach
  // (the top amount in the smaller pool), so the bars grow as you raise the amount.
  const fullShare = (deep.paidUsd / sol) * AMOUNTS[AMOUNTS.length - 1] / Math.min(pair.deep.liquidityUsd, pair.thin.liquidityUsd);
  const rows: Array<[SwapToken, Cost]> = [
    [pair.deep, deep],
    [pair.thin, thin],
  ];
  return (
    <Panel className="mt-5 p-5 sm:p-6">
      <p className="text-[13px] text-ink-600">Your {sol} SOL as a share of each token&apos;s pools</p>
      <ul className="mt-3 grid gap-4">
        {rows.map(([t, c]) => {
          const share = c.paidUsd / t.liquidityUsd;
          const heavy = c.lostUsd > c.paidUsd * 0.02;
          return (
            <li key={t.address}>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[14px]">
                <span className="flex min-w-0 items-center gap-2">
                  <TokenAvatar src={t.imageUrl} symbol={t.symbol} size={22} />
                  <span className="truncate font-medium text-ink-900">{t.symbol}</span>
                </span>
                <span className="tabular text-ink-700">
                  {pct(share)} of its pools · costs {pct(c.lostUsd / c.paidUsd)}
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-ivory-200" aria-hidden>
                <div
                  className={cx("h-full rounded-full transition-[width,background-color] duration-500 ease-[var(--ease-calm)]", heavy ? "bg-coral-700" : "bg-sage-600")}
                  style={{ width: `${Math.max(0.8, Math.min(100, (share / fullShare) * 100))}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[12px] text-ink-600">Both bars share one scale: full width is {AMOUNTS[AMOUNTS.length - 1]} SOL in the smaller pool.</p>
      <p className="mt-4 border-t border-ivory-200 pt-4 text-[17px] text-ink-900">
        At {sol} SOL, {pricier.symbol} costs{" "}
        <Count value={Math.abs(diff)} from={0} remember="swap-diff" format={money} duration={800} className="tabular font-serif text-[26px] text-coral-700" /> more than{" "}
        {cheaper.symbol}.
      </p>
    </Panel>
  );
}

function AmountPicker({ value, onChange }: { value: Amount; onChange: (a: Amount) => void }) {
  const i = AMOUNTS.indexOf(value);
  return (
    <div className="mt-4">
      <input
        type="range"
        min={0}
        max={AMOUNTS.length - 1}
        step={1}
        value={i}
        onChange={(e) => onChange(AMOUNTS[Number(e.target.value)])}
        aria-label="Amount to swap"
        aria-valuetext={`${value} SOL`}
        className="h-11 w-full cursor-pointer accent-forest-700"
      />
      <div role="radiogroup" aria-label="Amount to swap" className="grid grid-cols-5 gap-1 rounded-full bg-ivory-100 p-1 ring-1 ring-inset ring-ivory-200">
        {AMOUNTS.map((a) => (
          <button
            key={a}
            role="radio"
            aria-checked={value === a}
            aria-label={`${a} SOL`}
            onClick={() => onChange(a)}
            className={cx(
              "min-h-11 rounded-full px-1 text-[14px] font-medium whitespace-nowrap transition-[background-color,color,scale] duration-200 active:scale-[0.97] sm:text-[15px]",
              value === a ? "bg-forest-700 text-ivory-50" : "text-ink-700 hover:text-forest-700",
            )}
          >
            {a}
            {/* the unit joins the number once there's room for it on one line */}
            <span className="max-[399px]:hidden"> SOL</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function QuoteCard({ t, c, state, amount, worst }: { t: SwapToken; c: Cost | null; state: QuoteState | undefined; amount: Amount; worst: number | null }) {
  const { money } = useMarket();
  if (state === "error")
    return (
      <Panel className="p-6">
        <p className="font-medium text-ink-900">{t.symbol}</p>
        <p className="mt-2 text-ink-700">Jupiter couldn&apos;t quote this swap just now. We won&apos;t guess a number.</p>
      </Panel>
    );
  if (!c)
    return (
      <Panel className="p-6">
        <div className="flex items-center gap-3">
          <TokenAvatar src={t.imageUrl} symbol={t.symbol} size={28} />
          <p className="font-medium text-ink-900">Into {t.symbol}</p>
        </div>
        <p className="mt-2 text-[14px] text-ink-600" aria-live="polite">
          Asking Jupiter for a real quote…
        </p>
        <div aria-hidden>
          <Skeleton className="mt-5 h-4 w-28" />
          <Skeleton className="mt-2 h-5 w-full" />
          <Skeleton className="mt-5 h-4 w-32" />
          <Skeleton className="mt-2 h-10 w-36" />
          <Skeleton className="mt-2 h-3 w-4/5" />
          <Skeleton className="mt-5 h-16 w-full" />
        </div>
      </Panel>
    );

  const heavy = c.lostUsd > c.paidUsd * 0.02;
  return (
    <Panel className={cx("animate-fade p-6", heavy && "ring-coral-100")}>
      {/* The amount you swap, moving from SOL into the token */}
      <div className="flex items-center gap-2">
        <span className="tabular shrink-0 rounded-full bg-ivory-100 px-2.5 py-1 text-[13px] font-medium text-ink-900">{amount} SOL</span>
        <span className="relative h-px min-w-8 flex-1 border-t border-dashed border-sage-300" aria-hidden>
          <span key={amount} className="absolute -top-[5.5px] size-2.5 animate-flow rounded-full bg-forest-700" />
        </span>
        <TokenAvatar src={t.imageUrl} symbol={t.symbol} size={28} />
        <p className="font-medium text-ink-900">Into {t.symbol}</p>
      </div>
      <dl className="mt-5 grid gap-4">
        <div>
          <dt className="text-[13px] text-ink-600">You&apos;d receive</dt>
          <dd className="tabular text-[17px] text-ink-900">
            <Count value={c.out} format={formatTokenAmount} remember={`out:${t.address}`} /> {t.symbol} <span className="text-ink-600">· worth {money(c.worthUsd)} at the small-trade rate</span>
          </dd>
        </div>
        <div>
          <dt className="text-[13px] text-ink-600">Lost to price impact</dt>
          <dd className={cx("tabular font-serif text-[36px] leading-tight", heavy ? "text-coral-700" : "text-ink-900")}><Count value={c.lostUsd} from={0} format={money} remember={`lost:${t.address}`} duration={900} />
          </dd>
          {/* Both cards share one scale, so the bars compare the two swaps. */}
          {worst !== null && worst > 0 && (
            <dd className="my-2 h-1.5 overflow-hidden rounded-full bg-ivory-200" aria-hidden>
              <div
                key={amount}
                className={cx("h-full origin-left animate-fill rounded-full", heavy ? "bg-coral-700" : "bg-sage-600")}
                style={{ width: `${Math.max(1, (c.lostUsd / worst) * 100)}%`, animationDuration: "900ms" }}
              />
            </dd>
          )}
          <dd className="text-[13px] text-ink-600">
            {pct(c.lostUsd / c.paidUsd)} of what you paid, compared with a tiny swap made at the same moment
          </dd>
        </div>
        <div className="rounded-[var(--radius-control)] bg-ivory-100 p-3">
          <dt className="text-[13px] text-ink-600">Minimum received (1% slippage protection)</dt>
          <dd className="tabular text-[15px] text-ink-900">
            {formatTokenAmount(c.min)} {t.symbol} · {money(c.minUsd)}
          </dd>
        </div>
      </dl>
      <p className="mt-4 text-[12px] text-ink-600">
        {amount} SOL quoted by Jupiter{c.quote.route.length ? ` via ${c.quote.route.join(" → ")}` : ""} · SOL valued with Coingecko ·{" "}
        {formatDate(c.quote.asOf)}. Nothing was swapped.
      </p>
    </Panel>
  );
}

function PredictionFeedback({
  prediction,
  actual,
  deep,
  thin,
  deepCost,
  thinCost,
}: {
  prediction: Prediction;
  actual: Prediction;
  deep: SwapToken;
  thin: SwapToken;
  deepCost: Cost;
  thinCost: Cost;
}) {
  const { money } = useMarket();
  const right = prediction === actual;
  const label = (p: Prediction) => (p === "deep" ? deep.symbol : p === "thin" ? thin.symbol : "neither");
  return (
    <Panel tone={right ? "sage" : "well"} className="mt-6 animate-rise p-6">
      <p className="text-[13px] font-medium uppercase tracking-[0.14em] text-ink-600">{right && <CheckDraw />}
        {right ? "Your prediction was right" : "Not quite"}</p>
      <p className="mt-2 text-[17px] text-ink-900">
        {actual === "same"
          ? `At 1 SOL the two cost about the same: ${money(deepCost.lostUsd)} and ${money(thinCost.lostUsd)}. Small swaps barely move either pool.`
          : `Buying ${label(actual)} costs more: ${money(actual === "thin" ? thinCost.lostUsd : deepCost.lostUsd)} against ${money(actual === "thin" ? deepCost.lostUsd : thinCost.lostUsd)}.`}{" "}
        {!right && "That's fine. This is exactly the kind of thing worth finding out with pretend money."}
      </p>
    </Panel>
  );
}
