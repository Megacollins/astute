"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Count } from "@/components/count";
import { TopBar } from "@/components/top-bar";
import { useMarket } from "@/components/providers";
import { Attribution, Button, CheckDraw, Eyebrow, Panel, Skeleton, cx } from "@/components/ui";
import { CURRENCIES, formatDate, type CurrencyCode } from "@/lib/format";
import { useProgress, type MissionId } from "@/lib/progress";
import { PRACTICE_WALLET, practiceWalletUsd } from "@/lib/wallet";

const MISSIONS: Array<{ id: MissionId; href: string; n: string; title: string; skill: string; line: string; ready: boolean }> = [
  { id: "spot", href: "/learn/spot-the-fake", n: "01", title: "Spot the Fake", skill: "Token identity", line: "Investigate tokens that share a name and find the real one.", ready: true },
  { id: "swap", href: "/learn/swap-smart", n: "02", title: "Swap Smart", skill: "Swap costs", line: "Compare two real swaps and see what thin liquidity costs.", ready: true },
  { id: "send", href: "/learn/send-safely", n: "03", title: "Send Safely", skill: "Transfer checks", line: "Inspect a transfer and catch its mistakes before confirming.", ready: true },
];

export default function Learn() {
  const { prices, money, currency, setCurrency } = useMarket();
  const progress = useProgress();
  const sol = prices?.prices.solana?.usd ?? null;
  const usdc = prices?.prices["usd-coin"]?.usd ?? null;
  const total = practiceWalletUsd(prices, progress.avoidedLossUsd);
  const next = MISSIONS.find((m) => !progress.missions[m.id].done);

  return (
    <>
      <TopBar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 pb-20">
        <section className="pt-10 sm:pt-14">
          <Eyebrow>Practice wallet</Eyebrow>
          <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
            <div className="tabular font-serif text-[52px] leading-none text-ink-900 sm:text-[68px]">{total === null ? <Skeleton className="h-[1em] w-[4.5em]" /> : <Count value={total} format={money} from={0} remember="hub" duration={800} />}</div>
            <label className="flex min-h-12 items-center gap-2 rounded-[var(--radius-control)] bg-white/70 px-3 text-[14px] text-ink-600 ring-1 ring-inset ring-ivory-200">
              Show in
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="min-h-11 bg-transparent font-medium text-ink-900 outline-none"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code.toUpperCase()} · {c.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="mt-3 text-ink-600">Pretend money at real prices. Nothing here can be spent or lost for real.</p>

          <div className="mt-8 grid gap-px overflow-hidden rounded-[var(--radius-panel)] bg-ivory-200 ring-1 ring-ivory-200 sm:grid-cols-3">
            <Holding label="Solana" amount={`${PRACTICE_WALLET.sol} SOL`} value={sol === null ? null : money(sol * PRACTICE_WALLET.sol)} />
            <Holding label="USD Coin" amount={`${PRACTICE_WALLET.usdc} USDC`} value={usdc === null ? null : money(usdc * PRACTICE_WALLET.usdc)} />
            <Holding
              label="Lost to practice mistakes"
              amount={progress.mistakes.length ? `${progress.mistakes.length} mistake${progress.mistakes.length === 1 ? "" : "s"}` : "None yet"}
              value={<Count value={progress.avoidedLossUsd} format={(n) => (n >= 0.005 ? `−${money(n)}` : money(0))} remember="hub-lost" duration={800} />}
              warn={progress.avoidedLossUsd > 0}
            />
          </div>
          <Attribution className="mt-3" asOf={prices?.asOf} snapshot={prices?.source === "snapshot"} />
        </section>

        <PracticeActivity />

        <section className="mt-16">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className="text-[32px]">Your missions</h2>
            <p className="text-[14px] text-ink-600">{MISSIONS.filter((m) => progress.missions[m.id].done).length} of 3 complete</p>
          </div>
          <MissionProgress done={MISSIONS.filter((m) => progress.missions[m.id].done).length} />
          <ol className="mt-6 grid gap-4">
            {MISSIONS.map((m, i) => {
              const p = progress.missions[m.id];
              const isNext = next?.id === m.id;
              return (
                <li key={m.id} className="animate-rise" style={{ animationDelay: `${i * 60}ms` }}>
                  <Panel tone={isNext ? "sage" : "plain"} className="grid gap-4 p-6 sm:grid-cols-[4rem_1fr_auto] sm:items-center sm:p-7">
                    <span className="font-serif text-[30px] leading-none text-sage-600">{m.n}</span>
                    <div>
                      <div className="flex flex-wrap items-baseline gap-x-3">
                        <h3 className="text-[26px] leading-tight">{m.title}</h3>
                        <span className="text-[13px] uppercase tracking-[0.12em] text-ink-600">{m.skill}</span>
                      </div>
                      <p className="mt-1 text-ink-700">{m.line}</p>
                      {p.done && (
                        <p className="mt-2 text-[14px] font-medium text-forest-700">
                          <CheckDraw />
                          Complete · {p.correct} of {p.total} right first time
                        </p>
                      )}
                    </div>
                    {m.ready ? (
                      <Button href={m.href} variant={isNext ? "primary" : "secondary"}>
                        {p.done ? "Practise again" : isNext ? "Begin" : "Open"}
                      </Button>
                    ) : (
                      <span className="text-[14px] text-ink-600">Coming next</span>
                    )}
                  </Panel>
                </li>
              );
            })}
          </ol>
          {!next && (
            <Panel tone="sage" className="mt-6 flex animate-rise flex-wrap items-center justify-between gap-4 p-6 sm:p-7">
              <div>
                <h3 className="text-[26px] leading-tight">You&apos;ve finished all three.</h3>
                <p className="mt-1 text-ink-700">See your safety profile and claim your graduation badge.</p>
              </div>
              <Button href="/learn/graduate">Graduate</Button>
            </Panel>
          )}
        </section>

        <p className="mt-12 text-[14px] text-ink-600">
          Curious how the data works?{" "}
          <Link href="/under-the-hood" className="font-medium text-forest-700 underline decoration-sage-300 underline-offset-2">
            See the live API calls
          </Link>
          .
        </p>
      </main>
    </>
  );
}

/** What the learner saw last time, so the bar grows only by what they just completed. */
const seenProgress = { done: null as number | null };

function MissionProgress({ done }: { done: number }) {
  const from = seenProgress.done ?? 0;
  useEffect(() => {
    seenProgress.done = done;
  }, [done]);
  return (
    <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-ivory-200" aria-hidden>
      {done > 0 && (
        <div
          key={done}
          className="h-full origin-left animate-grow-from rounded-full bg-forest-700"
          style={{ width: `${(done / 3) * 100}%`, ["--from" as string]: Math.min(1, from / done) }}
        />
      )}
    </div>
  );
}

function Holding({ label, amount, value, warn }: { label: string; amount: string; value: React.ReactNode; warn?: boolean }) {
  return (
    <div className="bg-ivory-50 p-5">
      <p className="text-[14px] text-ink-600">{label}</p>
      <p className={cx("tabular mt-1 font-serif text-[28px] leading-tight", warn ? "text-coral-700" : "text-ink-900")}>{value ?? <Skeleton className="my-1 h-7 w-28" />}</p>
      <p className="tabular text-[14px] text-ink-600">{amount}</p>
    </div>
  );
}

const MISSION_NAME: Record<MissionId, string> = { spot: "Spot the Fake", swap: "Swap Smart", send: "Send Safely" };

/** Receipts already shown in this visit, so only new ones slide in. */
const seenActivity = { n: null as number | null };

function PracticeActivity() {
  const { money } = useMarket();
  const activity = useProgress().activity ?? [];
  const from = seenActivity.n ?? activity.length;
  useEffect(() => {
    seenActivity.n = activity.length;
  }, [activity.length]);

  const latest = activity.map((a, i) => ({ a, i })).reverse().slice(0, 8);
  return (
    <section className="mt-12" aria-label="Practice activity">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-[26px]">Practice activity</h2>
        <p className="text-[13px] text-ink-600">Practice only · saved in this browser</p>
      </div>
      {latest.length === 0 ? (
        <p className="mt-3 text-ink-600">What happens in each mission lands here as a practice receipt.</p>
      ) : (
        <ul className="mt-4 divide-y divide-ivory-200 overflow-hidden rounded-[var(--radius-panel)] bg-white/60 ring-1 ring-ivory-200">
          {latest.map(({ a, i }, k) => {
            const fresh = i >= from;
            return (
              <li key={i} className={cx("flex items-start justify-between gap-4 px-5 py-4", fresh && "animate-rise")} style={fresh ? { animationDelay: `${250 + k * 120}ms` } : undefined}>
                <div className="min-w-0">
                  <p className="text-[12px] uppercase tracking-[0.12em] text-ink-600">
                    {MISSION_NAME[a.mission]} · {formatDate(a.at)}
                  </p>
                  <p className="mt-0.5 text-ink-900">{a.title}</p>
                  <p className="mt-0.5 text-[14px] text-ink-600">{a.lesson}</p>
                </div>
                {a.amountUsd !== null && a.amountUsd >= 0.01 && (
                  <div className="shrink-0 text-right">
                    <p className={cx("tabular font-serif text-[20px] leading-tight", a.tone === "loss" ? "text-coral-700" : a.tone === "kept" ? "text-forest-700" : "text-ink-900")}>
                      {a.tone === "loss" ? "−" : ""}
                      {money(a.amountUsd)}
                    </p>
                    <p className="text-[12px] text-ink-600">{a.tone === "loss" ? "lost" : a.tone === "kept" ? "avoided" : a.amountNote ?? ""}</p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {activity.length > latest.length && <p className="mt-2 text-[13px] text-ink-600">Showing the latest {latest.length} of {activity.length}.</p>}
    </section>
  );
}
