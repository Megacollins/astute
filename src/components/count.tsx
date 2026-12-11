"use client";

import { useLayoutEffect, useRef } from "react";
import { prefersReduced } from "@/lib/motion";

/** Last value shown per key, so a balance can count from where the learner last saw it. */
const lastShown = new Map<string, number>();

/**
 * A number that counts to its new value. React always renders the exact final text;
 * the animation only borrows the element for a moment and hands back that same text.
 */
export function Count({
  value,
  format,
  from,
  remember,
  duration = 500,
  className,
}: {
  value: number;
  format: (n: number) => string;
  /** Where to start the first time. Leave out to start still. */
  from?: number;
  remember?: string;
  duration?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const at = useRef<number | undefined>(undefined);
  const text = format(value);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const start = at.current ?? (remember ? lastShown.get(remember) : undefined) ?? from;
    if (remember) lastShown.set(remember, value);
    const land = () => {
      el.textContent = text;
      at.current = value;
    };
    // Small drifts (a live price refreshing) change quietly: only real events move.
    if (start === undefined || prefersReduced() || Math.abs(value - start) <= 0.01 * Math.max(Math.abs(value), Math.abs(start))) {
      land();
      return;
    }
    at.current = start;
    el.textContent = format(start);
    const t0 = performance.now();
    let raf = requestAnimationFrame(function step(now) {
      const p = Math.min(1, Math.max(0, (now - t0) / duration));
      if (p >= 1) return land();
      at.current = start + (value - start) * (1 - (1 - p) ** 3);
      el.textContent = format(at.current);
      raf = requestAnimationFrame(step);
    });
    // Background tabs pause frames; make sure it still lands.
    const safety = setTimeout(land, duration + 150);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(safety);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `text` already captures what `format` returns
  }, [text, value]);

  return (
    <span ref={ref} className={className}>
      {text}
    </span>
  );
}
