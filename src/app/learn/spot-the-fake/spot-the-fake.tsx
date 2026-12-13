"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Count } from "@/components/count";
import { Expand } from "@/components/motion";
import { SkipOpening, Typed, Typing, useOpening } from "@/components/opening";
import { useMarket } from "@/components/providers";
import { Address, Attribution, Button, CheckDraw, Eyebrow, Panel, Skeleton, Spinner, Steps, TokenAvatar, cx } from "@/components/ui";
import { ageFrom, formatDate, formatTokenAmount } from "@/lib/format";
import { scrollStyle } from "@/lib/motion";
import { completeMission, recordActivity, recordMistake, useProgress } from "@/lib/progress";
import type { ExitQuote, SpotCase, SpotDeck, SpotToken } from "@/lib/spot/types";

type RowId = "liquidity" | "age" | "holders" | "mint" | "address";

const ROWS: Array<{ id: RowId; title: string; hint: string }> = [
  { id: "liquidity", title: "Money in its trading pools", hint: "Liquidity. Thin pools mean your trade moves the price, and selling can be hard." },
  { id: "age", title: "Oldest of its busiest pools", hint: "Copies made to ride a trend usually have only brand-new pools. Busy tokens open new pools all the time, so this can understate a real token's age." },
  { id: "holders", title: "Holders", hint: "How many wallets hold it, and how much the largest ten own. Holder data is in beta." },
  { id: "mint", title: "Can more be created?", hint: "Whether someone can still create new tokens. Stablecoin issuers need this; for most meme coins it is switched off." },
  { id: "address", title: "Compare with Coingecko's listing", hint: "The one check that settles it: does the address match the one Coingecko lists for this coin?" },
];

const colsFor = (c: SpotCase) => (c.tokens.length === 2 ? "grid-cols-2" : "grid-cols-3");
/** Side by side from the small breakpoint; on phones each token gets its own row. */
const smColsFor = (c: SpotCase) => (c.tokens.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3");

type Result = { coinId: string; correct: boolean; checkedAddress: boolean };

export function SpotTheFake() {
  const [deck, setDeck] = useState<SpotDeck | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<Result[]>([]);

  useEffect(() => {
    fetch("/api/spot/cases")
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || "Could not load the cases");
        setDeck(j);
      })
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <Unavailable message={error} />;
  if (!deck) return <Loading />;

  const finished = index >= deck.cases.length;
  if (finished) return <Summary deck={deck} results={results} />;

  const c = deck.cases[index];
  return (
    <CaseView
      key={c.coinId}
      deck={deck}
      c={c}
      index={index}
      total={deck.cases.length}
      onDone={(r) => {
        if (r.correct)
          recordActivity({
            mission: "spot",
            title: `Picked the real ${c.coinName}`,
            amountUsd: null,
            tone: "neutral",
            lesson: r.checkedAddress ? "Checked the address before deciding." : "Right pick. The matching address is what proves it.",
          });
        const all = [...results, r];
        setResults(all);
        if (all.length === deck.cases.length) {
          completeMission("spot", {
            correct: all.filter((x) => x.correct).length,
            total: all.length,
            habits: all.filter((x) => x.checkedAddress).length,
          });
        }
        setIndex((i) => i + 1);
        window.scrollTo({ top: 0, behavior: scrollStyle() });
      }}
    />
  );
}

/* ───────────────────────── One case ───────────────────────── */

function CaseView({ deck, c, index, total, onDone }: { deck: SpotDeck; c: SpotCase; index: number; total: number; onDone: (r: Result) => void }) {
  const [opened, setOpened] = useState<Set<RowId>>(new Set());
  // Addresses the learner has placed against Coingecko's listing, in the order they did it.
  const [compared, setCompared] = useState<string[]>([]);
  // Everything found so far, in the order it was found.
  const [found, setFound] = useState<string[]>([]);
  const [choice, setChoice] = useState<string | null>(null);
  const [checkedBeforeChoice, setCheckedBeforeChoice] = useState(false);
  const outcomeRef = useRef<HTMLDivElement>(null);
  const { phase, done: ready, skip } = useOpening([800, 1700, 2300 + c.symbol.length * 90]);

  const chosen = c.tokens.find((t) => t.label === choice) ?? null;
  const genuine = c.tokens.find((t) => t.genuine)!;

  const note = (id: string) => setFound((f) => (f.includes(id) ? f : [...f, id]));
  const open = (id: RowId) => {
    setOpened((s) => new Set(s).add(id));
    note(id);
  };
  const place = (label: string) => {
    setCompared((s) => (s.includes(label) ? [...s.filter((x) => x !== label), label] : [...s, label]));
    setOpened((s) => new Set(s).add("address"));
    note(`cmp:${label}`);
  };

  const choose = (label: string) => {
    setCheckedBeforeChoice(compared.length > 0);
    setChoice(label);
    setOpened(new Set(ROWS.map((r) => r.id)));
    setTimeout(() => outcomeRef.current?.scrollIntoView({ behavior: scrollStyle(), block: "start" }), 120);
  };

  return (
    <div className="pt-8 sm:pt-12">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <Eyebrow>
          Spot the Fake · Case {index + 1} of {total}
        </Eyebrow>
        {ready ? <Steps index={index} total={total} /> : <SkipOpening onSkip={skip} />}
      </div>

      {/* The situation arrives: a message, then a search in your wallet */}
      <section className="mt-6 grid gap-6 sm:grid-cols-[1fr_1fr] sm:items-end">
        <figure className="animate-rise">
          <figcaption className="text-[14px] text-ink-600">{c.scenario.from}</figcaption>
          <blockquote className="mt-2 min-h-[2.6em] border-l-2 border-sage-300 pl-5 font-serif text-[24px] leading-snug text-ink-900 italic sm:text-[28px]">
            {phase >= 1 ? <span className="block animate-fade">“{c.scenario.message}”</span> : <Typing className="h-[1.3em]" />}
          </blockquote>
        </figure>
        <div className="min-h-[6.5rem]">
          {phase >= 2 && (
            <div className="animate-rise">
              <p className="text-[13px] text-ink-600">Your wallet&apos;s token search</p>
              <div className="mt-1.5 flex min-h-12 items-center gap-3 rounded-full bg-white/80 px-4 ring-1 ring-ivory-300">
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden className="shrink-0 text-ink-400">
                  <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M11 11 L14.5 14.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                <Typed text={c.symbol} className="font-medium text-ink-900" />
              </div>
            </div>
          )}
          {phase >= 3 && <p className="mt-3 animate-rise text-[19px] text-ink-700">{c.scenario.ask}</p>}
        </div>
      </section>

      {/* The evidence board: nothing opens until you open it */}
      {ready && (
      <section className="mt-10 animate-rise" aria-label="Evidence board">
        <div className={cx("grid gap-2 sm:gap-4", colsFor(c))}>
          {c.tokens.map((t, i) => (
            <TokenHeader key={t.label} t={t} chosen={choice === t.label} revealed={!!choice} order={i} />
          ))}
        </div>

        <div className="mt-4 divide-y divide-ivory-200 overflow-hidden rounded-[var(--radius-panel)] bg-white/60 ring-1 ring-ivory-200">
          {ROWS.map((row) =>
            row.id === "address" ? (
              <IdentityCheck key={row.id} row={row} c={c} compared={compared} decided={!!choice} onPlace={place} />
            ) : (
              <EvidenceRow key={row.id} row={row} c={c} open={opened.has(row.id)} instant={!!choice} onOpen={() => open(row.id)} />
            ),
          )}
        </div>

        {!choice && (
          <div className="mt-6">
            <Findings c={c} found={found} />
            <p className="mt-6 text-[15px] text-ink-600">Open as much evidence as you like, then decide.</p>
            <div className={cx("mt-3 grid gap-2 sm:gap-4", colsFor(c))}>
              {c.tokens.map((t) => (
                <Button key={t.label} variant="secondary" onClick={() => choose(t.label)} className="px-2 sm:px-5">
                  <span className="sm:hidden">Pick {t.label.replace("Token ", "")}</span>
                  <span className="hidden sm:inline">{t.label} is real</span>
                </Button>
              ))}
            </div>
          </div>
        )}
        <Attribution
          className="mt-4"
          onchain
          asOf={deck.source === "snapshot" ? deck.asOf : c.asOf}
          snapshot={deck.source === "snapshot"}
        />
      </section>
      )}

      <div ref={outcomeRef} className="scroll-mt-24">
        {chosen && (
          <Outcome
            c={c}
            chosen={chosen}
            genuine={genuine}
            checkedAddress={checkedBeforeChoice}
            last={index === total - 1}
            onNext={() => onDone({ coinId: c.coinId, correct: chosen.genuine, checkedAddress: checkedBeforeChoice })}
          />
        )}
      </div>
    </div>
  );
}

function TokenHeader({ t, chosen, revealed, order }: { t: SpotToken; chosen: boolean; revealed: boolean; order: number }) {
  return (
    <div
      style={{ animationDelay: `${order * 90}ms` }}
      className={cx(
        "flex animate-rise flex-col items-center gap-2 rounded-[var(--radius-panel)] px-1 py-4 text-center transition-[background-color,box-shadow,opacity] duration-500 sm:px-4",
        chosen ? "bg-sage-100 ring-2 ring-forest-700" : revealed && t.genuine ? "bg-white/80 ring-2 ring-forest-700/40" : "bg-white/60 ring-1 ring-ivory-200",
        revealed && !t.genuine && !chosen && "opacity-60",
      )}
    >
      <p className="text-[13px] font-medium uppercase tracking-[0.12em] text-ink-600">{t.label}</p>
      <TokenAvatar src={t.imageUrl} symbol={t.symbol} size={44} />
      <div className="min-w-0">
        <p className="truncate font-medium text-ink-900">{t.symbol}</p>
        {/* Names are user-made; some even contain an address, so let them break anywhere */}
        <p className="line-clamp-2 text-[13px] leading-snug text-ink-600 [overflow-wrap:anywhere]">{t.name}</p>
      </div>
      <Address value={t.address} compact link />
      {revealed && (
        <span
          className={cx(
            "mt-1 animate-rise rounded-full px-2.5 py-1 text-[12px] font-medium [animation-delay:150ms]",
            t.genuine ? "bg-forest-700 text-ivory-50" : "bg-ivory-200 text-ink-700",
          )}
        >
          {t.genuine ? "Listed by Coingecko" : "Not the listed coin"}
        </span>
      )}
    </div>
  );
}

function EvidenceRow({ row, c, open, instant, onOpen }: { row: (typeof ROWS)[number]; c: SpotCase; open: boolean; instant: boolean; onOpen: () => void }) {
  const { money } = useMarket();
  const key = row.id === "address";
  const maxLiquidity = Math.max(1, ...c.tokens.map((t) => t.liquidityUsd ?? 0));

  return (
    <div className={cx("px-4 py-4 sm:px-6", key && "bg-sage-50")}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className={cx("font-sans text-[16px] font-medium", key ? "text-forest-800" : "text-ink-900")}>{row.title}</h3>
          <p className="mt-0.5 text-[14px] leading-snug text-ink-600">{row.hint}</p>
        </div>
        {!open && (
          <Button variant={key ? "primary" : "secondary"} onClick={onOpen} className="shrink-0">
            {key ? "Check" : "Reveal"}
          </Button>
        )}
      </div>

      {open && (
        <Expand instant={instant} className={cx("grid gap-2 pt-3 sm:gap-4", smColsFor(c))}>
          {c.tokens.map((t, i) => (
            <div
              key={t.label}
              className="flex animate-fade items-center gap-3 rounded-[var(--radius-control)] bg-ivory-100 px-4 py-3 sm:block sm:text-center"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <span className="w-[4.5rem] shrink-0 text-[12px] font-medium uppercase tracking-[0.12em] text-ink-600 sm:hidden">{t.label}</span>
              <div className="min-w-0 flex-1">
                <Cell row={row.id} t={t} money={money} maxLiquidity={maxLiquidity} animate={!instant} order={i} />
              </div>
            </div>
          ))}
        </Expand>
      )}

      {open && row.id === "age" && <AgeTimeline tokens={c.tokens} animate={!instant} />}
    </div>
  );
}

/* ───────────────────────── The identity check: you place each address yourself ───────────────────────── */

function IdentityCheck({
  row,
  c,
  compared,
  decided,
  onPlace,
}: {
  row: (typeof ROWS)[number];
  c: SpotCase;
  compared: string[];
  decided: boolean;
  onPlace: (label: string) => void;
}) {
  const official = c.official.address;
  const placed = compared[compared.length - 1] ?? null;
  const t = c.tokens.find((x) => x.label === placed) ?? null;
  const same = t?.address === official;

  return (
    <div className="bg-sage-50 px-4 py-4 sm:px-6">
      <h3 className="font-sans text-[16px] font-medium text-forest-800">{row.title}</h3>
      <p className="mt-0.5 text-[14px] leading-snug text-ink-600">{row.hint}</p>

      {decided ? (
        <AllCompared c={c} />
      ) : (
        <div className="pt-4">
          <div className="rounded-[var(--radius-control)] bg-white px-4 py-3 ring-1 ring-sage-200">
            <p className="text-[13px] text-ink-600">Coingecko lists {c.coinName}&apos;s Solana address as</p>
            <Address value={official} className="mt-1" />
            <div className="mt-3 border-t border-dashed border-sage-300 pt-3">
              {t ? (
                <div key={`${t.label}:${compared.length}`} className="animate-glide">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <p className="text-[13px] text-ink-600">{t.label}&apos;s address, lined up underneath</p>
                    <span
                      className={cx(
                        "animate-rise rounded-full px-2.5 py-0.5 text-[12px] font-medium [animation-delay:700ms]",
                        same ? "bg-forest-700 text-ivory-50" : "bg-coral-50 text-coral-700",
                      )}
                    >
                      {same ? "Matches" : "Different"}
                    </span>
                  </div>
                  <Address value={t.address} against={official} trace className="mt-1" />
                  <p className="mt-1 text-[12px] text-ink-600">
                    {same ? "Every character matches." : `${differences(t.address, official).size} characters differ.`}
                  </p>
                </div>
              ) : (
                <p className="flex min-h-[4.5rem] items-center text-[14px] text-ink-600">Tap a token below to place its address here, under Coingecko&apos;s.</p>
              )}
            </div>
          </div>
          <div className={cx("mt-3 grid gap-2 sm:gap-3", colsFor(c))}>
            {c.tokens.map((tok) => {
              const done = compared.includes(tok.label);
              const match = tok.address === official;
              return (
                <button
                  key={tok.label}
                  type="button"
                  onClick={() => onPlace(tok.label)}
                  aria-pressed={placed === tok.label}
                  aria-label={`Place ${tok.label}`}
                  className={cx(
                    "flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-[var(--radius-control)] px-2 py-2 text-center transition-[background-color,box-shadow,scale] duration-200 active:scale-[0.97]",
                    placed === tok.label ? "bg-white ring-2 ring-forest-700" : "bg-white/70 ring-1 ring-ivory-300 hover:ring-sage-300",
                  )}
                >
                  <span className="text-[13px] font-medium text-ink-900">Place {tok.label.replace("Token ", "")}</span>
                  <span className="font-mono text-[12px] text-ink-600">
                    {tok.address.slice(0, 4)}…{tok.address.slice(-4)}
                  </span>
                  {done && (
                    <span className={cx("animate-fade text-[11px] font-medium", match ? "text-forest-700" : "text-coral-700")}>{match ? "Matches" : "Different"}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/** After the decision, every address side by side, for reference. */
function AllCompared({ c }: { c: SpotCase }) {
  return (
    <div className="pt-4">
      <div className="rounded-[var(--radius-control)] bg-white px-4 py-3 ring-1 ring-sage-200">
        <p className="text-[13px] text-ink-600">Coingecko lists {c.coinName}&apos;s Solana address as</p>
        <Address value={c.official.address} className="mt-1" />
      </div>
      <ul className="mt-3 grid gap-2">
        {c.tokens.map((t) => {
          const same = t.address === c.official.address;
          return (
            <li key={t.label} className="rounded-[var(--radius-control)] bg-white/70 px-4 py-3 ring-1 ring-ivory-200">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <p className="text-[13px] font-medium text-ink-900">{t.label}</p>
                <span className={cx("rounded-full px-2.5 py-0.5 text-[12px] font-medium", same ? "bg-forest-700 text-ivory-50" : "bg-coral-50 text-coral-700")}>
                  {same ? "Matches" : "Different"}
                </span>
              </div>
              <Address value={t.address} against={c.official.address} className="mt-1" />
              <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 text-[12px] text-ink-600">
                <span>{!same && t.coingeckoCoinId ? "Has its own, separate listing" : same ? "Every character matches" : "Not the address Coingecko lists"}</span>
                <Address value={t.address} compact link className="text-[12px]" />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Each token's oldest busy pool, placed on one line that ends at today. */
function AgeTimeline({ tokens, animate }: { tokens: SpotToken[]; animate: boolean }) {
  const [now] = useState(() => Date.now());
  const pts = tokens
    .map((t) => ({ t, days: t.oldestPoolCreatedAt ? (now - Date.parse(t.oldestPoolCreatedAt)) / 864e5 : NaN }))
    .filter((p) => Number.isFinite(p.days) && p.days >= 0);
  if (pts.length < 2) return null;
  const oldest = pts.reduce((a, b) => (b.days > a.days ? b : a));
  const max = Math.max(oldest.days, 1);
  // A stretched (logarithmic) scale, so hours and years both fit on a phone.
  const x = (d: number) => (1 - Math.log10(1 + d) / Math.log10(1 + max)) * 100;
  return (
    <div className="pt-4" aria-hidden>
      <div className="relative mx-4 h-12">
        <div className="absolute inset-x-0 top-[30px] h-px bg-ink-400/40" />
        <span className="absolute top-[26px] right-0 size-2 translate-x-1/2 rounded-full bg-ink-400" />
        {pts.map((p, i) => (
          <span
            key={p.t.label}
            className={cx("absolute top-0 flex -translate-x-1/2 flex-col items-center", animate && "animate-place")}
            style={{ left: `${x(p.days)}%`, animationDelay: `${150 + i * 120}ms` }}
          >
            <span className="text-[12px] font-medium text-ink-700">{p.t.label.replace("Token ", "")}</span>
            <span className={cx("mt-1.5 size-3 rounded-full ring-2 ring-ivory-50", p.t === oldest.t ? "bg-forest-700" : "bg-sage-600")} />
          </span>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[12px] text-ink-600">
        <span>{ageFrom(oldest.t.oldestPoolCreatedAt)?.label} ago</span>
        <span>Now</span>
      </div>
      <p className="mt-0.5 text-[12px] text-ink-600">Stretched scale: recent days get more room.</p>
    </div>
  );
}

/* ───────────────────────── Findings: what you've discovered so far ───────────────────────── */

function Findings({ c, found }: { c: SpotCase; found: string[] }) {
  const { money } = useMarket();
  const lines = found.map((id) => ({ id, text: describeFinding(id, c, money) })).filter((l): l is { id: string; text: string } => !!l.text);
  return (
    <div className="rounded-[var(--radius-panel)] bg-white/50 p-4 ring-1 ring-ivory-200 sm:p-5" aria-live="polite">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[13px] font-medium uppercase tracking-[0.14em] text-ink-600">Your findings</p>
        <p className="tabular text-[13px] text-ink-600">{lines.length ? `${lines.length} so far` : "None yet"}</p>
      </div>
      {lines.length === 0 ? (
        <p className="mt-2 text-[15px] text-ink-600">What you open above collects here.</p>
      ) : (
        <ul className="mt-3 grid gap-2">
          {lines.map((l) => (
            <li key={l.id} className="flex animate-rise gap-3 text-[15px] leading-snug text-ink-800">
              <span aria-hidden className={cx("mt-[7px] size-1.5 shrink-0 rounded-full", l.id.startsWith("cmp:") ? "bg-forest-700" : "bg-sage-600")} />
              <span>{l.text}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[13px] text-ink-600">Clues help you judge. Only a matching address shows which token is {c.coinName}.</p>
    </div>
  );
}

function describeFinding(id: string, c: SpotCase, money: (n: number) => string): string | null {
  const L = (t: SpotToken) => t.label;
  if (id.startsWith("cmp:")) {
    const t = c.tokens.find((x) => x.label === id.slice(4));
    if (!t) return null;
    return t.address === c.official.address
      ? `${L(t)}'s address matches Coingecko's listing, every character.`
      : `${L(t)}'s address is different from Coingecko's listing (${differences(t.address, c.official.address).size} characters differ).`;
  }
  if (id === "liquidity") {
    const w = c.tokens.filter((t) => t.liquidityUsd !== null).sort((a, b) => b.liquidityUsd! - a.liquidityUsd!);
    if (!w.length) return "No liquidity figures available.";
    if (w.length === 1) return `Only ${L(w[0])} reports liquidity: ${money(w[0].liquidityUsd!)}.`;
    return `Deepest pools: ${L(w[0])}, ${money(w[0].liquidityUsd!)}. Thinnest: ${L(w.at(-1)!)}, ${money(w.at(-1)!.liquidityUsd!)}.`;
  }
  if (id === "age") {
    const w = c.tokens.filter((t) => ageFrom(t.oldestPoolCreatedAt)).sort((a, b) => Date.parse(a.oldestPoolCreatedAt!) - Date.parse(b.oldestPoolCreatedAt!));
    if (w.length < 2) return w.length ? `${L(w[0])}'s oldest busy pool opened ${ageFrom(w[0].oldestPoolCreatedAt)!.label} ago.` : "No pool ages available.";
    return `Oldest pool: ${L(w[0])}, ${ageFrom(w[0].oldestPoolCreatedAt)!.label} ago. Newest: ${L(w.at(-1)!)}, ${ageFrom(w.at(-1)!.oldestPoolCreatedAt)!.label} ago.`;
  }
  if (id === "holders") {
    const w = c.tokens.filter((t) => t.holdersCount !== null).sort((a, b) => b.holdersCount! - a.holdersCount!);
    if (!w.length) return "No holder counts available.";
    if (w.length === 1) return `Only ${L(w[0])} reports holders: ${formatTokenAmount(w[0].holdersCount!)}.`;
    return `Most holders: ${L(w[0])}, ${formatTokenAmount(w[0].holdersCount!)}. Fewest: ${L(w.at(-1)!)}, ${formatTokenAmount(w.at(-1)!.holdersCount!)}.`;
  }
  if (id === "mint") {
    const yes = c.tokens.filter((t) => describeAuthority(t.mintAuthority).startsWith("Yes"));
    const unknown = c.tokens.filter((t) => describeAuthority(t.mintAuthority) === "Not reported");
    if (yes.length) return `More can still be created of ${yes.map(L).join(" and ")}.`;
    if (unknown.length === c.tokens.length) return "Whether more can be created isn't reported.";
    return `No one can create more of ${c.tokens.filter((t) => !unknown.includes(t)).map(L).join(" or ")}.`;
  }
  return null;
}

function Cell({
  row,
  t,
  money,
  maxLiquidity,
  animate,
  order,
}: {
  row: RowId;
  t: SpotToken;
  money: (n: number) => string;
  maxLiquidity: number;
  animate: boolean;
  order: number;
}) {
  const none = <span className="text-[14px] text-ink-600">Not available</span>;
  switch (row) {
    case "liquidity":
      return t.liquidityUsd === null ? (
        none
      ) : (
        <span className="block">
          <span className="tabular block font-serif text-[19px] text-ink-900 sm:text-[22px]">{money(t.liquidityUsd)}</span>
          {/* Drawn to scale against the deepest of the three, so a thin copy looks thin. */}
          <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-ivory-200" aria-hidden>
            <span
              className={cx("block h-full origin-left rounded-full bg-sage-600", animate && "animate-fill")}
              style={{
                width: `${Math.max(1.5, (t.liquidityUsd / maxLiquidity) * 100)}%`,
                animationDuration: "800ms",
                animationDelay: `${120 + order * 90}ms`,
              }}
            />
          </span>
        </span>
      );
    case "age": {
      const a = ageFrom(t.oldestPoolCreatedAt);
      return a ? (
        <span className={cx("block", animate && "animate-rise")} style={animate ? { animationDelay: `${order * 80}ms` } : undefined}>
          <span className="font-serif text-[19px] text-ink-900 sm:block sm:text-[22px]">{a.label}</span>{" "}
          <span className="text-[12px] text-ink-600">ago</span>
        </span>
      ) : (
        none
      );
    }
    case "holders":
      return t.holdersCount === null ? (
        none
      ) : (
        <span>
          <Count
            value={t.holdersCount}
            from={animate ? 0 : undefined}
            format={(n) => formatTokenAmount(Math.round(n))}
            duration={800}
            className="tabular block font-serif text-[19px] text-ink-900 sm:text-[22px]"
          />
          {t.top10Pct !== null && <span className="text-[12px] leading-tight text-ink-600">top 10 hold {Math.round(t.top10Pct)}%</span>}
        </span>
      );
    case "mint":
      return <span className="text-[15px] text-ink-900">{describeAuthority(t.mintAuthority)}</span>;
    default:
      return null;
  }
}

function describeAuthority(v: string | null) {
  if (v === null || v === undefined || v === "") return "Not reported";
  const s = v.toLowerCase();
  if (s === "no" || s === "none" || s === "false") return "No";
  if (s === "yes" || s === "true") return "Yes";
  return "Yes, by one address";
}

/* ───────────────────────── Outcome: consequence first, then the lesson ───────────────────────── */

function Outcome({
  c,
  chosen,
  genuine,
  checkedAddress,
  last,
  onNext,
}: {
  c: SpotCase;
  chosen: SpotToken;
  genuine: SpotToken;
  checkedAddress: boolean;
  last: boolean;
  onNext: () => void;
}) {
  const { money } = useMarket();
  const [exit, setExit] = useState<ExitQuote | null>(null);
  const [failed, setFailed] = useState(false);
  const recorded = useRef(false);
  const cons = c.scenario.consequence;

  useEffect(() => {
    if (chosen.genuine) return;
    const qs =
      cons.kind === "buy"
        ? `mode=buy&usd=${cons.usd}`
        : `mode=receive&tokens=${cons.tokens}&decimals=${chosen.decimals ?? 6}`;
    fetch(`/api/spot/exit?mint=${chosen.address}&${qs}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((q: ExitQuote) => setExit(q))
      .catch(() => setFailed(true));
  }, [chosen, cons]);

  const loss = useMemo(() => {
    if (!exit) return null;
    const worth = cons.kind === "buy" ? cons.usd : cons.tokens; // what it should have been worth in USD
    if (exit.mode === "buy" && !exit.buy.ok) return null;
    const back = exit.sell.ok ? exit.sell.backUsd ?? 0 : 0;
    return { worth, back, lost: Math.max(0, worth - back), sellable: exit.sell.ok };
  }, [exit, cons]);

  useEffect(() => {
    if (chosen.genuine || recorded.current) return;
    if (loss || failed || (exit && exit.mode === "buy" && !exit.buy.ok)) {
      recorded.current = true;
      recordMistake("spot", `Picked a token that wasn't ${c.coinName}`, loss?.lost ?? 0);
      recordActivity({
        mission: "spot",
        title: cons.kind === "buy" ? `Bought a ${c.symbol} that wasn't ${c.coinName}` : `Accepted “${c.symbol}” that wasn't ${c.coinName}`,
        amountUsd: loss ? loss.lost : null,
        tone: loss && loss.lost >= 0.01 ? "loss" : "neutral",
        lesson: "Match the address, not the name.",
      });
    }
  }, [loss, failed, exit, chosen.genuine, c.coinName, c.symbol, cons.kind]);

  if (chosen.genuine) {
    return (
      <section className="mt-12 animate-rise">
        <Panel tone="sage" className="p-6 sm:p-9">
          <Eyebrow className="text-forest-700"><CheckDraw />Correct</Eyebrow>
          <h2 className="mt-3 text-[32px] leading-tight sm:text-[40px]">
            {chosen.label} is {c.coinName}.
          </h2>
          <p className="mt-4 max-w-[58ch] text-[18px] text-ink-700">
            {checkedAddress
              ? "And you checked its address against Coingecko's listing before deciding. That is exactly the habit that protects you."
              : "Good instinct. But liquidity, age and holders can all be bought or faked over time. The check that settles it is the address."}
          </p>
          <AddressLesson c={c} chosen={chosen} />
          <Next last={last} onNext={onNext} />
        </Panel>
      </section>
    );
  }

  const worthLabel = cons.kind === "buy" ? money(cons.usd) : `${cons.tokens} “${c.symbol}”`;

  return (
    <section className="mt-12 animate-rise">
      <Panel tone="coral" className="p-6 sm:p-9">
        <Eyebrow className="text-coral-700">What would have happened</Eyebrow>

        {!exit && !failed && (
          <p className="mt-4 flex items-center gap-3 text-ink-700">
            <Spinner className="text-coral-700" /> Getting a real quote for {chosen.label}…
          </p>
        )}

        {failed && (
          <p className="mt-4 text-[18px] text-ink-700">
            We couldn&apos;t get a live quote for {chosen.label} just now, so we won&apos;t guess a number. What matters is below:
            it is not {c.coinName}.
          </p>
        )}

        {exit && exit.mode === "buy" && !exit.buy.ok && (
          <h2 className="mt-3 text-[30px] leading-tight sm:text-[38px]">
            No swap app route could even buy {chosen.label} right now.
          </h2>
        )}

        {loss && (
          <>
            <h2 className="mt-3 text-[30px] leading-tight sm:text-[38px]">
              {cons.kind === "buy" && loss.sellable && loss.back >= loss.worth * 0.9 ? (
                <>
                  You&apos;d own <Count value={loss.back} from={0} format={money} duration={900} className="tabular text-coral-700" /> of the wrong token.
                </>
              ) : cons.kind === "buy" ? (
                <>
                  Your {worthLabel} would be worth <span className="tabular text-coral-700">{loss.sellable ? <Count value={loss.back} from={loss.worth} format={money} duration={900} /> : "nothing you could sell"}</span>.
                </>
              ) : (
                <>
                  Those {worthLabel} would sell for <span className="tabular text-coral-700">{loss.sellable ? <Count value={loss.back} from={loss.worth} format={money} duration={900} /> : "nothing"}</span>, not{" "}
                  {money(cons.tokens)}.
                </>
              )}
            </h2>
            <MoneyDrain worth={loss.worth} back={loss.back} sellable={loss.sellable} money={money} startLabel={cons.kind === "buy" ? "Paid" : "Promised"} />
            <p className="mt-5 max-w-[58ch] text-ink-700">
              {cons.kind === "buy" && loss.sellable && loss.back >= loss.worth * 0.9
                ? `This copy trades enough that selling it straight back today returns ${money(loss.back)}, from a live Jupiter quote. But it isn't ${c.coinName}: its price has nothing to do with the coin you meant to buy, and the trade you wanted never happened.`
                : cons.kind === "buy"
                ? loss.sellable
                  ? `That's what selling it straight back returns, from a live Jupiter quote. You'd hold a token called ${c.symbol} that isn't ${c.coinName}.`
                  : `Jupiter found a way to buy it but no way to sell it back. Your money would be stuck in a token that isn't ${c.coinName}.`
                : `The buyer's “${c.symbol}” is not ${c.coinName}. You'd have posted your phone for ${loss.sellable ? money(loss.back) : "tokens nobody will buy"}.`}
            </p>
            {chosen.liquidityUsd !== null && <PoolFact t={chosen} usd={cons.kind === "buy" ? cons.usd : null} money={money} />}
          </>
        )}

        <div className="mt-8 border-t border-coral-100 pt-7">
          <h3 className="text-[26px] leading-tight">Why it fooled you, and the one check that wouldn&apos;t be fooled</h3>
          <p className="mt-3 max-w-[60ch] text-ink-700">
            Anyone can create a Solana token, name it {c.symbol}, and copy its logo. It costs a few cents. Most of the
            evidence above can look convincing too. The address cannot be copied: {genuine.label} is {c.coinName} because its
            address matches the one Coingecko lists.
          </p>
          {chosen.coingeckoCoinId && !chosen.genuine && (
            <p className="mt-4 max-w-[60ch] rounded-[var(--radius-control)] bg-white/80 p-4 text-ink-900 ring-1 ring-coral-100">
              <b className="font-medium">This copy is listed on Coingecko too</b>, as a separate coin (<span className="font-mono text-[14px]">{chosen.coingeckoCoinId}</span>).
              Being listed on Coingecko doesn&apos;t make it the coin you meant. Only the matching address does.
            </p>
          )}
          <AddressLesson c={c} chosen={chosen} />
        </div>
        {/* Wait for the consequence: it's the lesson, and it's what gets recorded. */}
        <Next last={last} onNext={onNext} waiting={!(loss || failed || (exit && exit.mode === "buy" && !exit.buy.ok))} />
        {exit?.source && <p className="mt-4 text-[13px] text-ink-600">Quote from Jupiter · {formatDate(exit.asOf)}. Nothing was swapped.</p>}
      </Panel>
    </section>
  );
}

/** How small the copy really is, from its own pool figures. */
function PoolFact({ t, usd, money }: { t: SpotToken; usd: number | null; money: (n: number) => string }) {
  const liq = t.liquidityUsd!;
  const share = usd !== null && liq > 0 ? usd / liq : null;
  return (
    <p className="mt-3 max-w-[58ch] animate-rise rounded-[var(--radius-control)] bg-white/70 p-4 text-ink-800 ring-1 ring-coral-100 [animation-delay:400ms]">
      {t.label}&apos;s pools hold <b className="tabular font-medium">{money(liq)}</b> in total.
      {liq === 0 && " There's no money in them to sell into."}
      {share !== null && (share >= 1 ? ` Your ${money(usd!)} is more than everything in them.` : ` Your ${money(usd!)} would be ${share < 0.01 ? "under 1%" : `${Math.round(share * 100)}%`} of all the money in them.`)}
    </p>
  );
}

function MoneyDrain({ worth, back, sellable, money, startLabel }: { worth: number; back: number; sellable: boolean; money: (n: number) => string; startLabel: string }) {
  const ratio = sellable && worth > 0 ? Math.max(0.02, Math.min(1, back / worth)) : 0.02;
  return (
    <div className="mt-6" aria-hidden>
      <div className="flex justify-between text-[13px] text-ink-600">
        <span>{startLabel} {money(worth)}</span>
        <span>{startLabel === "Paid" ? "Back" : "Worth"} {sellable ? money(back) : "nothing"}</span>
      </div>
      <div className="mt-2 h-3 overflow-hidden rounded-full bg-coral-100">
        <div className="h-full origin-left animate-drain rounded-full bg-coral-700" style={{ ["--drain-to" as string]: ratio }} />
      </div>
    </div>
  );
}

function differences(a: string, b: string) {
  return new Set([...a].flatMap((ch, i) => (b[i] === ch ? [] : [i])));
}

function AddressLesson({ c, chosen }: { c: SpotCase; chosen: SpotToken }) {
  const same = chosen.address === c.official.address;
  return (
    <div className="mt-6 grid gap-3 sm:grid-cols-2">
      <div className="rounded-[var(--radius-control)] bg-white/80 p-4 ring-1 ring-ivory-200">
        <p className="text-[13px] text-ink-600">You picked</p>
        <Address value={chosen.address} highlight={differences(chosen.address, c.official.address)} trace className="mt-1" />
      </div>
      <div className="rounded-[var(--radius-control)] bg-white/80 p-4 ring-1 ring-sage-200">
        <p className="text-[13px] text-ink-600">Coingecko lists {c.coinName} as</p>
        <Address value={c.official.address} trace className="mt-1" />
      </div>
      <p className="text-[15px] text-ink-700 sm:col-span-2">
        {same ? (
          <>Same address, character for character. That is the only proof that matters.</>
        ) : (
          <>
            Starts <b className="font-mono font-medium">{chosen.address.slice(0, 4)}</b> vs{" "}
            <b className="font-mono font-medium">{c.official.address.slice(0, 4)}</b>, ends{" "}
            <b className="font-mono font-medium">{chosen.address.slice(-4)}</b> vs{" "}
            <b className="font-mono font-medium">{c.official.address.slice(-4)}</b>. Here even the ends differ, but those can be faked too, so always compare the whole address.
          </>
        )}
      </p>
    </div>
  );
}

function Next({ last, onNext, waiting }: { last: boolean; onNext: () => void; waiting?: boolean }) {
  return (
    <div className="mt-8">
      <Button size="lg" onClick={onNext} disabled={waiting}>
        {waiting ? "Getting the real quote…" : <>{last ? "See what you learned" : "Next case"} <span aria-hidden>→</span></>}
      </Button>
    </div>
  );
}

/* ───────────────────────── Summary ───────────────────────── */

function Summary({ deck, results }: { deck: SpotDeck; results: Result[] }) {
  const { money } = useMarket();
  const progress = useProgress();
  const right = results.filter((r) => r.correct).length;
  const checked = results.filter((r) => r.checkedAddress).length;
  return (
    <div className="pt-10 sm:pt-16">
      <Eyebrow>Spot the Fake · Complete</Eyebrow>
      <h1 className="mt-4 max-w-[18ch] text-[44px] leading-[1.05] sm:text-[60px]">Match the address, not the name.</h1>
      <p className="mt-5 max-w-[52ch] text-[19px] text-ink-700">
        You picked the real token {right} of {results.length} times, and checked the address before deciding in {checked}{" "}
        of {results.length} cases.
      </p>

      <Panel tone="sage" className="mt-10 p-6 sm:p-9">
        <h2 className="text-[28px]">Your three-step habit</h2>
        <ol className="mt-5 grid gap-5 sm:grid-cols-3">
          {[
            ["Find the real address", "Look the coin up on Coingecko and copy its Solana address from there, not from a post or a DM."],
            ["Compare the whole address", "Every character, from start to end. Scammers can match the beginning and the end, so those alone prove nothing."],
            ["Treat the rest as clues", "Liquidity, age and holders help you judge risk. They never prove a token is the one you think."],
          ].map(([t, d], i) => (
            <li key={t}>
              <span className="font-serif text-[26px] text-sage-600">0{i + 1}</span>
              <h3 className="mt-1 font-sans text-[17px] font-medium text-ink-900">{t}</h3>
              <p className="mt-1 text-[15px] text-ink-700">{d}</p>
            </li>
          ))}
        </ol>
      </Panel>

      <div className="mt-10 flex flex-col gap-3 sm:flex-row">
        <Button href="/learn" size="lg">
          Back to my practice wallet
        </Button>
        <Button variant="secondary" size="lg" onClick={() => window.location.reload()}>
          Practise again
        </Button>
      </div>
      <p className="mt-6 text-[14px] text-ink-600">
        {deck.source === "snapshot" ? "Cases from a recent example saved on " : "Cases built from live data on "}
        {formatDate(deck.asOf)}. {progress.avoidedLossUsd > 0 && <>Your practice mistakes so far would have cost {money(progress.avoidedLossUsd)} of real money.</>}
      </p>
    </div>
  );
}

/* ───────────────────────── States ───────────────────────── */

function Loading() {
  return (
    <div className="pt-16" aria-live="polite">
      <Eyebrow>Spot the Fake</Eyebrow>
      <h1 className="mt-4 text-[40px] leading-tight">Gathering today&apos;s tokens…</h1>
      <p className="mt-3 text-ink-700">Searching Solana for tokens that share a famous name.</p>
      {/* The shape of the case that's coming */}
      <div className="mt-8 grid gap-6 sm:grid-cols-2 sm:items-end" aria-hidden>
        <div className="border-l-2 border-sage-300 pl-5">
          <Skeleton className="h-7 w-full" />
          <Skeleton className="mt-2 h-7 w-3/4" />
        </div>
        <Skeleton className="h-6 w-4/5" />
      </div>
      <div className="mt-10 grid grid-cols-3 gap-2 sm:gap-4" aria-hidden>
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex h-[188px] flex-col items-center gap-3 rounded-[var(--radius-panel)] bg-white/60 py-4 ring-1 ring-ivory-200">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="size-11 rounded-full" />
            <Skeleton className="h-4 w-14" />
            <Skeleton className="h-3 w-20" />
          </div>
        ))}
      </div>
      <div className="mt-4 divide-y divide-ivory-200 rounded-[var(--radius-panel)] bg-white/60 ring-1 ring-ivory-200" aria-hidden>
        {ROWS.map((r) => (
          <div key={r.id} className="flex items-center justify-between gap-4 px-4 py-4 sm:px-6">
            <div className="w-full">
              <Skeleton className="h-4 w-2/5" />
              <Skeleton className="mt-2 h-3 w-4/5" />
            </div>
            <Skeleton className="h-12 w-24 shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
}

function Unavailable({ message }: { message: string }) {
  return (
    <div className="pt-16">
      <Eyebrow>Spot the Fake</Eyebrow>
      <h1 className="mt-4 text-[40px] leading-tight">The market data isn&apos;t reachable right now.</h1>
      <p className="mt-3 max-w-[56ch] text-ink-700">
        Astute only teaches with real tokens, so we&apos;d rather pause than show you made-up ones. Please try again in a minute.
      </p>
      <p className="mt-2 text-[14px] text-ink-600">{message}</p>
      <Button className="mt-8" onClick={() => window.location.reload()}>
        Try again
      </Button>
    </div>
  );
}
