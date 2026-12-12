"use client";

import dynamic from "next/dynamic";
import { Count } from "@/components/count";
import { useMarket } from "@/components/providers";
import { Attribution, Button, Eyebrow, Panel, Skeleton, cx } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { useProgress, type MissionId } from "@/lib/progress";

const MISSIONS: Array<{ id: MissionId; title: string; href: string; habit: string }> = [
  { id: "spot", title: "Spot the Fake", href: "/learn/spot-the-fake", habit: "Checks a token's address against Coingecko's listing" },
  { id: "swap", title: "Swap Smart", href: "/learn/swap-smart", habit: "Weighs a swap against the pool's liquidity" },
  { id: "send", title: "Send Safely", href: "/learn/send-safely", habit: "Reads every field of a transfer before confirming" },
];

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
        <div className="mt-6 grid gap-px overflow-hidden rounded-[var(--radius-panel)] bg-ivory-200 ring-1 ring-ivory-200 sm:grid-cols-3">
          <Stat label="Right first time" value={`${correct} of ${total}`} />
          <Stat
            label="Practice money lost to mistakes"
            value={<Count value={progress.avoidedLossUsd} from={0} format={money} duration={700} />}
            note={progress.mistakes.length ? `${progress.mistakes.length} mistake${progress.mistakes.length === 1 ? "" : "s"}, all pretend` : "No mistakes"}
            warn={progress.avoidedLossUsd > 0}
          />
          <Stat label="Missions complete" value="3 of 3" />
        </div>
        <Attribution className="mt-3" />

        <ul className="mt-8 grid gap-4">
          {MISSIONS.map((m, i) => {
            const p = progress.missions[m.id];
            return (
              <li key={m.id} className="grid gap-1 border-b border-ivory-200 pb-4 sm:grid-cols-[14rem_1fr_auto] sm:items-baseline sm:gap-6">
                <p className="flex items-center gap-3 font-medium text-ink-900">
                  <span aria-hidden className="size-2 shrink-0 animate-lit rounded-full bg-forest-700" style={{ animationDelay: `${350 + i * 250}ms` }} />
                  {m.title}
                </p>
                <p className="text-ink-700">{m.habit}</p>
                <p className="tabular text-[14px] text-ink-600">
                  {p.correct} of {p.total} right{p.completedAt && <> · {formatDate(p.completedAt)}</>}
                </p>
              </li>
            );
          })}
        </ul>

        {progress.mistakes.length > 0 && (
          <div className="mt-8">
            <h3 className="font-sans text-[15px] font-medium text-ink-900">What your mistakes would have cost</h3>
            <ul className="mt-3 grid gap-2 text-[15px] text-ink-700">
              {progress.mistakes.map((x, i) => (
                <li key={i} className="flex justify-between gap-4">
                  <span>{x.label}</span>
                  <span className="tabular text-coral-700">−{money(x.lossUsd)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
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

