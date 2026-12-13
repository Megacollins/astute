"use client";

import Link from "next/link";
import { forwardRef } from "react";
import { formatDate, groupAddress } from "@/lib/format";
import { solscan } from "@/lib/solscan";

const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(" ");
export { cx };

/* ───────── Button ───────── */
type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "quiet" | "danger";
  size?: "md" | "lg";
  href?: string;
};

const buttonBase =
  "inline-flex items-center justify-center gap-2 rounded-[var(--radius-control)] font-medium transition-[background-color,box-shadow,translate,scale,color] duration-200 ease-[var(--ease-calm)] active:translate-y-px active:scale-[0.985] disabled:pointer-events-none disabled:opacity-45 select-none";
const buttonVariants = {
  primary: "bg-forest-700 text-ivory-50 hover:bg-forest-800 shadow-[0_1px_0_rgba(19,41,30,.25),inset_0_1px_0_rgba(255,255,255,.08)]",
  secondary: "bg-ivory-50 text-forest-800 ring-1 ring-inset ring-ivory-300 hover:ring-forest-700/40 hover:bg-white",
  quiet: "text-forest-700 hover:bg-sage-100",
  danger: "bg-coral-700 text-white hover:bg-coral-600",
};
const buttonSizes = { md: "min-h-12 px-5 text-[15px]", lg: "min-h-14 px-7 text-[17px]" };

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", className, href, children, ...rest },
  ref,
) {
  const cls = cx(buttonBase, buttonVariants[variant], buttonSizes[size], className);
  if (href)
    return (
      <Link href={href} className={cls}>
        {children}
      </Link>
    );
  return (
    <button ref={ref} className={cls} {...rest}>
      {children}
    </button>
  );
});

/* ───────── Eyebrow + headings ───────── */
export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  const custom = /(^|\s)text-(?!\[)/.test(className ?? "");
  return <p className={cx("text-[13px] font-medium uppercase tracking-[0.14em]", !custom && "text-sage-600", className)}>{children}</p>;
}

/* ───────── Address: grouped, first and last four emphasised ───────── */
export function Address({
  value,
  highlight,
  className,
  compact,
  trace,
  against,
  link,
}: {
  value: string;
  /** Character indexes to mark as different (for side-by-side comparison). */
  highlight?: Set<number>;
  /** Compare with this address: matching characters settle into sage, different ones into coral. */
  against?: string;
  /** Open the address on Solscan in a new tab. */
  link?: boolean;
  className?: string;
  compact?: boolean;
  /** Walk through the characters one by one, the way someone comparing two addresses would. */
  trace?: boolean;
}) {
  if (compact) {
    const inner = (
      <>
        <b className="font-medium text-ink-900">{value.slice(0, 4)}</b>
        <span className="text-ink-400">…</span>
        <b className="font-medium text-ink-900">{value.slice(-4)}</b>
      </>
    );
    return link ? (
      <a
        href={solscan(value)}
        target="_blank"
        rel="noreferrer"
        title={`${value} on Solscan`}
        className={cx("font-mono text-[14px] tracking-tight underline decoration-sage-300 decoration-dotted underline-offset-4 hover:decoration-forest-700", className)}
      >
        {inner}
        <span aria-hidden className="ml-0.5 font-sans text-[11px] text-ink-400">↗</span>
      </a>
    ) : (
      <span className={cx("font-mono text-[14px] tracking-tight", className)} title={value}>
        {inner}
      </span>
    );
  }
  const groups = groupAddress(value);
  let idx = 0;
  return (
    <span className={cx("inline-flex flex-wrap gap-x-[0.45em] gap-y-0.5 font-mono text-[14px] leading-6", className)} title={value}>
      {groups.map((g, gi) => {
        const edge = gi === 0 || gi === groups.length - 1;
        return (
          <span key={gi} className={edge ? "font-medium text-ink-900" : "text-ink-600"}>
            {g.split("").map((ch) => {
              const i = idx++;
              const diff = against ? ch !== against[i] : highlight?.has(i);
              const match = against !== undefined && !diff;
              return (
                <span
                  key={i}
                  className={cx(
                    diff && "rounded-[3px] bg-coral-100 text-coral-700",
                    match && "rounded-[3px] bg-sage-100 text-forest-800",
                    trace && (diff || match ? "animate-trace-diff" : "animate-trace-same"),
                  )}
                  style={trace ? { animationDelay: `${i * 14}ms` } : undefined}
                >
                  {ch}
                </span>
              );
            })}
          </span>
        );
      })}
    </span>
  );
}

/* ───────── Attribution (required wherever Coingecko data is shown) ───────── */
export function Attribution({
  className,
  asOf,
  snapshot,
  dark,
}: {
  className?: string;
  asOf?: string;
  snapshot?: boolean;
  /** Kept for call sites; the label is the same for market and on-chain data. */
  onchain?: boolean;
  dark?: boolean;
}) {
  return (
    <p className={cx("flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]", dark ? "text-sage-200" : "text-ink-600", className)}>
      <CoingeckoMark dark={dark} />
      <span>
        Data by{" "}
        <a
          href="https://www.coingecko.com/en/api?utm_source=astute&utm_medium=referral"
          target="_blank"
          rel="noreferrer"
          className={cx("font-medium underline underline-offset-2", dark ? "text-ivory-50 decoration-sage-300" : "text-forest-700 decoration-sage-300 hover:decoration-forest-700")}
        >
          Coingecko API
        </a>
      </span>
      {snapshot && asOf ? (
        <span className="rounded-full bg-ochre-50 px-2 py-0.5 text-ochre-700">Recent example from {formatDate(asOf)}</span>
      ) : asOf ? (
        <span className="text-ink-400">· live</span>
      ) : null}
    </p>
  );
}

function CoingeckoMark({ dark }: { dark?: boolean }) {
  // Simple neutral glyph; the official logo is added from Coingecko's brand kit (see README).
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden className={cx("shrink-0", dark ? "text-sage-200" : "text-sage-600")}>
      <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="10" cy="6.5" r="1.3" fill="currentColor" />
    </svg>
  );
}

/* ───────── Panel ───────── */
export function Panel({
  children,
  className,
  tone = "plain",
  as: As = "section",
}: {
  children: React.ReactNode;
  className?: string;
  tone?: "plain" | "sage" | "coral" | "well";
  as?: "section" | "div" | "article";
}) {
  const tones = {
    plain: "bg-white/70 ring-1 ring-inset ring-ivory-200",
    sage: "bg-sage-100 ring-1 ring-inset ring-sage-200",
    coral: "bg-coral-50 ring-1 ring-inset ring-coral-100",
    well: "bg-ivory-100",
  };
  return <As className={cx("rounded-[var(--radius-panel)]", tones[tone], className)}>{children}</As>;
}

/* ───────── Token avatar (logo or calm monogram) ───────── */
export function TokenAvatar({ src, symbol, size = 40 }: { src?: string | null; symbol: string; size?: number }) {
  const usable = src && !src.includes("missing");
  return usable ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" width={size} height={size} className="shrink-0 rounded-full bg-ivory-100 object-cover ring-1 ring-ivory-200" style={{ width: size, height: size }} />
  ) : (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-sage-100 font-serif text-forest-800 ring-1 ring-sage-200"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {symbol.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cx("inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent", className)}
    />
  );
}

/* ───────── Progress through a mission's cases ───────── */
export function Steps({ index, total }: { index: number; total: number }) {
  return (
    <div className="flex shrink-0 gap-1" aria-hidden>
      {Array.from({ length: total }).map((_, i) => (
        <span key={i} className={cx("h-1 w-4 overflow-hidden rounded-full min-[400px]:w-6 sm:w-8", i === index ? "bg-sage-300" : "bg-ivory-300")}>
          {i < index && <span className={cx("block h-full origin-left bg-forest-700", i === index - 1 && "animate-fill")} />}
        </span>
      ))}
    </div>
  );
}

/* ───────── A tick that draws itself: quiet confirmation ───────── */
export function CheckDraw() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden className="mr-2 inline-block -translate-y-px align-middle">
      <path
        d="M3 8.5 L6.5 12 L13 4.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        strokeDasharray={1}
        className="animate-draw"
      />
    </svg>
  );
}

/* ───────── Skeleton: a placeholder in the shape of what's coming ───────── */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cx("block animate-skeleton rounded-[8px] bg-ivory-200", className)} />;
}
