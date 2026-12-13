"use client";

import { useEffect, useState } from "react";
import { prefersReduced } from "@/lib/motion";
import { cx } from "./ui";

/**
 * A mission's situation unfolding in a few short beats before the learner acts.
 * `beats` are the moments (ms) each next part appears. One tap skips to the end;
 * with reduced motion everything is simply there.
 */
export function useOpening(beats: number[]) {
  const total = beats.length;
  const [phase, setPhase] = useState(() => (prefersReduced() ? total : 0));
  useEffect(() => {
    if (phase >= total) return;
    const timers = beats.map((t, i) => window.setTimeout(() => setPhase((p) => Math.max(p, i + 1)), t));
    return () => timers.forEach(clearTimeout);
    // Runs once: the beats are fixed for a given situation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { phase, done: phase >= total, skip: () => setPhase(total) };
}

export function SkipOpening({ onSkip, className }: { onSkip: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onSkip}
      className={cx(
        "min-h-11 animate-fade rounded-full px-4 text-[14px] font-medium text-ink-600 ring-1 ring-inset ring-ivory-300 transition-colors hover:text-forest-700 hover:ring-sage-300 [animation-delay:400ms]",
        className,
      )}
    >
      Skip <span aria-hidden>›</span>
    </button>
  );
}

/** Someone is writing. */
export function Typing({ className }: { className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5", className)} role="status" aria-label="Typing">
      {[0, 1, 2].map((i) => (
        <span key={i} className="size-2 animate-typing rounded-full bg-sage-600" style={{ animationDelay: `${i * 160}ms` }} />
      ))}
    </span>
  );
}

/** Text typed in, a letter at a time, then held. */
export function Typed({ text, speed = 90, className }: { text: string; speed?: number; className?: string }) {
  const [n, setN] = useState(() => (prefersReduced() ? text.length : 0));
  useEffect(() => {
    if (n >= text.length) return;
    const t = window.setTimeout(() => setN((x) => x + 1), speed);
    return () => clearTimeout(t);
  }, [n, text.length, speed]);
  return (
    <span className={className} aria-label={text}>
      <span aria-hidden>{text.slice(0, n)}</span>
      <span aria-hidden className={cx("ml-px inline-block h-[1.05em] w-px translate-y-[2px] bg-ink-900", n >= text.length && "animate-caret")} />
    </span>
  );
}
