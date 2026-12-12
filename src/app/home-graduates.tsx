"use client";

import { useEffect, useState } from "react";
import type { RecentGraduates } from "@/app/api/badge/recent/route";
import { solscan } from "@/lib/solscan";

function ago(iso: string) {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 90) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86_400) return `${Math.round(s / 3600)} h ago`;
  const d = Math.round(s / 86_400);
  return `${d} day${d === 1 ? "" : "s"} ago`;
}

/** The latest badges minted, read from the chain. Hidden until there is a real one to show. */
export function HomeGraduates() {
  const [data, setData] = useState<RecentGraduates | null>(null);

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/badge/recent")
        .then((r) => (r.ok ? r.json() : null))
        .then((j: RecentGraduates | null) => alive && j && setData(j))
        .catch(() => {});
    load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), 120_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  if (!data?.graduates.length) return null;
  const cluster = data.cluster === "devnet" ? "devnet" : undefined;

  return (
    <div className="mt-8">
      <p className="text-[13px] font-medium uppercase tracking-[0.14em] text-ink-600">Recent graduates</p>
      <ul className="mt-3 grid gap-2">
        {data.graduates.map((g) => (
          <li key={g.signature} className="flex animate-rise flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-[var(--radius-control)] bg-ivory-50 px-4 py-2.5 ring-1 ring-ivory-200">
            <span className="font-mono text-[13px] text-ink-900" title={g.wallet}>
              {g.wallet.slice(0, 4)}…{g.wallet.slice(-4)}
            </span>
            <span className="text-[13px] text-ink-600">{ago(g.at)}</span>
            <a
              href={solscan(g.signature, { kind: "tx", cluster })}
              target="_blank"
              rel="noreferrer"
              className="text-[13px] font-medium text-forest-700 underline decoration-sage-300 underline-offset-2"
            >
              Transaction ↗
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
