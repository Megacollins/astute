"use client";

import dynamic from "next/dynamic";
import { Count } from "@/components/count";
import { useMarket } from "@/components/providers";
import { Attribution, Button, Eyebrow, Panel, Skeleton, cx } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { useProgress, type MissionId } from "@/lib/progress";

const MISSIONS: Array<{ id: MissionId; title: string; href: string; skill: string; habit: string }> = [
  { id: "spot", title: "Spot the Fake", href: "/learn/spot-the-fake", skill: "Token identity", habit: "Checks a token's address against Coingecko's listing" },
  { id: "swap", title: "Swap Smart", href: "/learn/swap-smart", skill: "Swap costs", habit: "Weighs a swap against the pool's liquidity" },
  { id: "send", title: "Send Safely", href: "/learn/send-safely", skill: "Transfer checks", habit: "Reads every field of a transfer before confirming" },
];

/** When each part of the graduation appears, in ms: the skills light first, the badge last. */
export const GRAD = { skill: (i: number) => 450 + i * 450, profile: 1800, journey: 2200, badge: 2700 };

// The wallet code is the heaviest part of the app, so it loads only for the badge section:
// the safety profile shows first, even on a slow phone.
const BadgeClaim = dynamic(() => import("./badge-claim").then((m) => m.BadgeClaim), {
  ssr: false,
  loading: () => (
    <section className="mt-16" aria-label="Graduation badge" aria-busy>
      <Panel tone="sage" className="grid gap-8 p-6 sm:grid-cols-[220px_1fr] sm:p-8">
        <Skeleton className="aspect-square w-full max-w-[220px] rounded-full" />
        <div>
          <Skeleton className="h-8 w-64" />
          <Skeleton className="mt-3 h-4 w-full max-w-[58ch]" />
          <Skeleton className="mt-2 h-4 w-3/4" />
          <Skeleton className="mt-6 h-12 w-44" />
        </div>
      </Panel>
    </section>
  ),
});

export function Graduate() {
  const progress = useProgress();
  const { money } = useMarket();
  const remaining = MISSIONS.filter((m) => !progress.missions[m.id].done);
  const correct = MISSIONS.reduce((s, m) => s + progress.missions[m.id].correct, 0);
  const total = MISSIONS.reduce((s, m) => s + progress.missions[m.id].total, 0);

  if (remaining.length)
    return (
      <div className="pt-16">
        <Eyebrow>Graduation</Eyebrow>
        <h1 className="mt-4 max-w-[22ch] text-[40px] leading-tight">
          {remaining.length === 1 ? "One mission" : `${remaining.length === 2 ? "Two" : "Three"} missions`} to go.
        </h1>
        <p className="mt-3 max-w-[56ch] text-ink-700">Finish all three to see your safety profile and claim your graduation badge.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          {remaining.map((m) => (
            <Button key={m.id} href={m.href} variant="secondary">
              {m.title}
            </Button>
          ))}
        </div>
      </div>
    );

  return (
    <div className="pt-8 sm:pt-12">
      <Eyebrow>Graduation</Eyebrow>
      <h1 className="mt-4 max-w-[18ch] animate-rise text-[40px] leading-[1.06] sm:text-[56px]">You made your mistakes here, not with your money.</h1>

      <section className="mt-12 animate-rise [animation-delay:80ms]" aria-label="Safety profile">
        <h2 className="text-[30px]">Your safety profile</h2>

        {/* The three skills light up in turn */}
        <ol className="mt-6 grid gap-3 sm:grid-cols-3">
          {MISSIONS.map((m, i) => {
            const p = progress.missions[m.id];
            return (
              <li
                key={m.id}
                className="animate-light rounded-[var(--radius-panel)] p-5 ring-1 ring-ivory-200"
                style={{ animationDelay: `${GRAD.skill(i)}ms` }}
              >
                <p className="flex items-center gap-2.5 text-[12px] font-medium uppercase tracking-[0.14em] text-forest-700">
                  <span aria-hidden className="size-2.5 shrink-0 animate-lit rounded-full bg-forest-700" style={{ animationDelay: `${GRAD.skill(i)}ms` }} />
                  {m.skill}
                </p>
                <p className="mt-2 font-serif text-[22px] leading-tight text-ink-900">{m.title}</p>
                <p className="mt-1 text-[15px] text-ink-700">{m.habit}</p>
                <p className="tabular mt-2 text-[13px] text-ink-600">
                  {p.correct} of {p.total} right first time{p.completedAt && <> · {formatDate(p.completedAt)}</>}
                </p>
              </li>
            );
          })}
        </ol>

        <div className="mt-6 grid animate-rise gap-px [animation-delay:1800ms] overflow-hidden rounded-[var(--radius-panel)] bg-ivory-200 ring-1 ring-ivory-200 sm:grid-cols-3">
          <Stat label="Right first time" value={`${correct} of ${total}`} />
          <Stat
            label="Practice money lost to mistakes"
            value={<Count value={progress.avoidedLossUsd} from={0} format={money} duration={700} />}
            note={progress.mistakes.length ? `${progress.mistakes.length} mistake${progress.mistakes.length === 1 ? "" : "s"}, all pretend` : "No mistakes"}
            warn={progress.avoidedLossUsd > 0}
          />
          <Stat label="Missions complete" value="3 of 3" />
        </div>
        <Attribution className="mt-3 animate-fade [animation-delay:1800ms]" />

        <Journey />
      </section>

      <BadgeClaim />
    </div>
  );
}

function Stat({ label, value, note, warn }: { label: string; value: React.ReactNode; note?: string; warn?: boolean }) {
  return (
    <div className="bg-ivory-50 p-5">
      <p className="text-[14px] text-ink-600">{label}</p>
      <p className={cx("tabular mt-1 font-serif text-[32px] leading-tight", warn ? "text-coral-700" : "text-ink-900")}>{value}</p>
      {note && <p className="text-[14px] text-ink-600">{note}</p>}
    </div>
  );
}


/** The practice receipts, summed up: what the journey cost and what was caught. */
function Journey() {
  const { money } = useMarket();
  const { activity = [], mistakes } = useProgress();
  const losses = activity.filter((a) => a.tone === "loss" && (a.amountUsd ?? 0) >= 0.01);
  const kept = activity.filter((a) => a.tone === "kept" && (a.amountUsd ?? 0) >= 0.01);
  const sum = (xs: typeof activity) => xs.reduce((s, a) => s + (a.amountUsd ?? 0), 0);

  // Progress saved before receipts existed: show the mistakes list instead.
  if (!activity.length)
    return mistakes.length ? (
      <div className="mt-8 animate-rise" style={{ animationDelay: `${GRAD.journey}ms` }}>
        <h3 className="font-sans text-[15px] font-medium text-ink-900">What your mistakes would have cost</h3>
        <ul className="mt-3 grid gap-2 text-[15px] text-ink-700">
          {mistakes.map((x, i) => (
            <li key={i} className="flex justify-between gap-4">
              <span>{x.label}</span>
              <span className="tabular text-coral-700">−{money(x.lossUsd)}</span>
            </li>
          ))}
        </ul>
      </div>
    ) : null;

  return (
    <div className="mt-10 animate-rise" style={{ animationDelay: `${GRAD.journey}ms` }}>
      <h3 className="font-sans text-[15px] font-medium text-ink-900">Your journey, in practice receipts</h3>
      <p className="mt-1 max-w-[62ch] text-ink-700">
        {activity.length} receipt{activity.length === 1 ? "" : "s"}.
        {losses.length > 0 && <> {losses.length} mistake{losses.length === 1 ? "" : "s"} cost {money(sum(losses))} of practice money.</>}
        {kept.length > 0 && <> {kept.length} caught before sending, which would have cost {money(sum(kept))}.</>}
      </p>
      <ul className="mt-4 grid gap-2 text-[15px]">
        {activity.slice(-8).map((a, i) => (
          <li key={i} className="flex justify-between gap-4 border-b border-ivory-200 pb-2">
            <span className="text-ink-800">{a.title}</span>
            {a.amountUsd !== null && a.amountUsd >= 0.01 && (
              <span className={cx("tabular shrink-0", a.tone === "loss" ? "text-coral-700" : a.tone === "kept" ? "text-forest-700" : "text-ink-600")}>
                {a.tone === "loss" ? "−" : ""}
                {money(a.amountUsd)}
                {a.tone === "kept" ? " avoided" : a.tone === "neutral" && a.amountNote ? ` ${a.amountNote}` : ""}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
