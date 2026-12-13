"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { SendDeckData } from "@/app/api/send/deck/route";
import type { InspectResult } from "@/app/api/send/inspect/route";
import { Count } from "@/components/count";
import { Expand } from "@/components/motion";
import { SkipOpening, Typing, useOpening } from "@/components/opening";
import { useMarket } from "@/components/providers";
import { Address, Attribution, Button, CheckDraw, Eyebrow, Panel, Skeleton, Spinner, Steps, TokenAvatar, cx } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { scrollStyle } from "@/lib/motion";
import { completeMission, recordActivity, recordMistake } from "@/lib/progress";
import { buildTransfers, FEE_SOL, type FieldId, type Transfer } from "@/lib/send/scenarios";

const ORDER = ["amount", "clean", "poisoned", "mint"];
const FIELD: Record<FieldId, string> = { to: "destination address", amount: "amount", token: "token" };
const names = (fs: Iterable<FieldId>) => [...fs].map((f) => FIELD[f]).join(" and ");

type Decision = "send" | "stop";
type Result = { id: string; correct: boolean; flaggedRight: boolean };

function sessionSeed() {
  try {
    const k = "astute:send-seed";
    const v = sessionStorage.getItem(k);
    if (v) return Number(v);
    const s = Math.floor(Math.random() * 2 ** 31);
    sessionStorage.setItem(k, String(s));
    return s;
  } catch {
    return 7;
  }
}

export function SendSafely() {
  const [deck, setDeck] = useState<SendDeckData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [seed, setSeed] = useState<number | null>(null);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<Result[]>([]);

  useEffect(() => {
    fetch("/api/send/deck")
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error);
        setDeck(j);
        setSeed(sessionSeed());
      })
      .catch((e) => setError(e.message || "Could not load"));
  }, []);

  const transfers = useMemo(() => {
    if (!deck || seed === null) return [];
    const all = buildTransfers(deck, seed);
    return ORDER.map((id) => all.find((t) => t.id === id)!);
  }, [deck, seed]);

  if (error)
    return (
      <div className="pt-16">
        <Eyebrow>Send Safely</Eyebrow>
        <h1 className="mt-4 text-[40px] leading-tight">The market data isn&apos;t reachable right now.</h1>
        <Button className="mt-8" onClick={() => window.location.reload()}>
          Try again
        </Button>
      </div>
    );
  if (!deck || transfers.length === 0)
    return (
      <div className="pt-16" aria-live="polite">
        <Eyebrow>Send Safely</Eyebrow>
        <h1 className="mt-4 text-[40px] leading-tight">Preparing your transfers…</h1>
        <div className="mt-8 grid gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-start" aria-hidden>
          <div className="border-l-2 border-sage-300 pl-5">
            <Skeleton className="h-6 w-full" />
            <Skeleton className="mt-2 h-6 w-4/5" />
            <Skeleton className="mt-2 h-6 w-2/5" />
          </div>
          <Panel className="divide-y divide-ivory-200 bg-white/85">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center justify-between gap-4 px-5 py-5 sm:px-6">
                <div className="w-full">
                  <Skeleton className="h-3 w-16" />
                  <Skeleton className="mt-2 h-5 w-3/5" />
                </div>
                <Skeleton className="h-11 w-28 shrink-0 rounded-full" />
              </div>
            ))}
          </Panel>
        </div>
      </div>
    );

  if (index >= transfers.length) return <Summary results={results} deck={deck} />;

  const t = transfers[index];
  return (
    <TransferView
      key={t.id}
      t={t}
      deck={deck}
      index={index}
      total={transfers.length}
      onDone={(r) => {
        const all = [...results, r];
        setResults(all);
        if (all.length === transfers.length)
          completeMission("send", {
            correct: all.filter((x) => x.correct).length,
            total: all.length,
            habits: all.filter((x) => x.flaggedRight).length,
          });
        setIndex((i) => i + 1);
        window.scrollTo({ top: 0, behavior: scrollStyle() });
      }}
    />
  );
}

/* ───────────────────────── One transfer ───────────────────────── */

type Part = "compare" | "token" | "amount";
type Mark = "caught" | "missed" | null;

const KIND_LABEL: Record<InspectResult["kind"], string> = {
  "token-mint": "A token's address",
  wallet: "A person's wallet, used before",
  unused: "A wallet with no activity yet",
  "token-account": "An account that holds tokens",
  program: "A program (an app on Solana)",
  "other-program-account": "An account owned by a program",
};

function TransferView({
  t,
  deck,
  index,
  total,
  onDone,
}: {
  t: Transfer;
  deck: SendDeckData;
  index: number;
  total: number;
  onDone: (r: Result) => void;
}) {
  const { prices, money, currency } = useMarket();
  const [flags, setFlags] = useState<Set<FieldId>>(new Set());
  const [decision, setDecision] = useState<Decision | null>(null);
  const [inspect, setInspect] = useState<InspectResult | "loading" | "error" | null>(null);
  const [opened, setOpened] = useState<Set<Part>>(new Set());
  const outcomeRef = useRef<HTMLDivElement>(null);
  // The request arrives, then the transfer assembles. One tap skips it.
  const { phase, done: ready, skip } = useOpening([900, 1500]);

  const contact = t.context.contact;
  const toDiff = contact ? diffIndexes(t.to.address, contact.address) : null;
  const compareOpen = opened.has("compare") || decision !== null;
  const showRisk = !!toDiff && toDiff.size > 0 && (compareOpen || flags.has("to"));
  const unitUsd = t.token === "SOL" ? prices?.prices.solana?.usd ?? null : prices?.prices["usd-coin"]?.usd ?? null;
  const solUsd = prices?.prices.solana?.usd ?? null;
  const valueUsd = unitUsd === null ? null : t.amount * unitUsd;
  const askedUsd = unitUsd === null || t.asked === null ? null : t.asked * unitUsd;

  // After the decision, the part that was wrong is marked: calmly if caught, plainly if missed.
  const markFor = (part: "to" | "account" | "amount"): Mark => {
    if (!decision) return null;
    const wrong =
      part === "account" ? t.id === "mint" : part === "to" ? t.problems.includes("to") && t.id !== "mint" : t.problems.includes("amount");
    return wrong ? (decision === "stop" ? "caught" : "missed") : null;
  };

  const toggle = (f: FieldId) => {
    if (decision) return;
    setFlags((s) => {
      const n = new Set(s);
      if (n.has(f)) n.delete(f);
      else n.add(f);
      return n;
    });
  };
  const openPart = (p: Part) => setOpened((s) => new Set(s).add(p));

  const check = () => {
    setInspect("loading");
    fetch(`/api/send/inspect?address=${t.to.address}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setInspect)
      .catch(() => setInspect("error"));
  };

  const decide = (d: Decision) => {
    setDecision(d);
    setTimeout(() => outcomeRef.current?.scrollIntoView({ behavior: scrollStyle(), block: "start" }), 120);
  };

  return (
    <div className="pt-8 sm:pt-12">
      <div className="flex min-h-11 items-center justify-between gap-4">
        <Eyebrow>
          Send Safely · Transfer {index + 1} of {total}
        </Eyebrow>
        {ready ? <Steps index={index} total={total} /> : <SkipOpening onSkip={skip} />}
      </div>
      <h1 className="mt-4 animate-rise text-[34px] leading-tight sm:text-[44px]">{t.title}</h1>

      <div className="mt-8 grid gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
        {/* What you know: the request arrives */}
        <section className="animate-rise [animation-delay:60ms]" aria-label="What you know">
          <p className="text-[13px] font-medium uppercase tracking-[0.14em] text-ink-600">What you know</p>
          <figure className="mt-3">
            <figcaption className="text-[14px] text-ink-600">{t.context.from}</figcaption>
            <blockquote className="mt-2 min-h-[2.6em] border-l-2 border-sage-300 pl-5 font-serif text-[22px] leading-snug text-ink-900 italic">
              {phase >= 1 ? <span className="block animate-fade">“{t.context.text}”</span> : <Typing className="h-[1.3em]" />}
            </blockquote>
          </figure>
          {contact && phase >= 1 && (
            <Panel tone="well" className="mt-6 animate-rise p-5">
              <p className="text-[13px] text-ink-600">Saved contact</p>
              <p className="mt-1 font-medium text-ink-900">{contact.name}</p>
              <Address value={contact.address} className="mt-1" />
            </Panel>
          )}
        </section>

        {/* The transfer, assembled part by part */}
        {ready && (
          <section aria-label="Review transfer">
            <Panel className="overflow-hidden bg-white/85 shadow-[0_1px_0_rgba(30,34,32,.04),0_12px_32px_-18px_rgba(30,34,32,.25)]">
              <div className="animate-fade border-b border-ivory-200 px-5 py-4 sm:px-6">
                <p className="font-medium text-ink-900">Review transfer</p>
                <p className="text-[14px] text-ink-600">Open each part to inspect it. Flag anything that looks wrong, then decide.</p>
              </div>

              <Row
                order={1}
                label="To"
                flagged={flags.has("to")}
                onFlag={() => toggle("to")}
                locked={!!decision}
                mark={markFor("to")}
                footer={
                  contact ? (
                    compareOpen ? (
                      <ContactCompare t={t} />
                    ) : (
                      <Inspect onClick={() => openPart("compare")}>Compare with {contact.name}&apos;s saved address</Inspect>
                    )
                  ) : (
                    <p className="mt-2 text-[13px] text-ink-600">No saved contact to compare it with.</p>
                  )
                }
              >
                <p className="font-medium text-ink-900">{t.to.label ?? "Unnamed address"}</p>
                <Address value={t.to.address} highlight={showRisk ? toDiff! : undefined} trace={showRisk} className="mt-1" />
                <p className="mt-1 text-[13px] text-ink-600">{t.to.origin}</p>
              </Row>

              <Row
                order={2}
                label="Account type"
                mark={markFor("account")}
                locked={!!decision}
                footer={inspect === null ? <Inspect onClick={check}>Check it on Solana</Inspect> : <AccountCheck result={inspect} />}
              >
                <p className={cx("text-ink-900", inspect && typeof inspect === "object" ? "animate-fade font-medium" : "text-ink-600")}>
                  {inspect && typeof inspect === "object" ? KIND_LABEL[inspect.kind] : "Not checked yet"}
                </p>
              </Row>

              <Row
                order={3}
                label="Token"
                flagged={flags.has("token")}
                onFlag={() => toggle("token")}
                locked={!!decision}
                footer={
                  opened.has("token") || decision ? (
                    <p className="mt-2 animate-fade text-[14px] text-ink-700">
                      {t.token === "SOL" ? "Solana's own coin, used for fees and payments." : "A digital dollar."} 1 {t.token} ≈{" "}
                      {unitUsd === null ? "…" : money(unitUsd)} right now.
                    </p>
                  ) : (
                    <Inspect onClick={() => openPart("token")}>What is it worth?</Inspect>
                  )
                }
              >
                <p className="font-medium text-ink-900">{t.token === "SOL" ? "Solana (SOL)" : "USD Coin (USDC)"}</p>
              </Row>

              <Row
                order={4}
                label="Amount"
                flagged={flags.has("amount")}
                onFlag={() => toggle("amount")}
                locked={!!decision}
                mark={markFor("amount")}
                footer={
                  opened.has("amount") || decision ? (
                    <div className="mt-2 animate-fade rounded-[var(--radius-control)] bg-ivory-100 p-3">
                      <p className="tabular font-serif text-[24px] leading-tight text-ink-900">
                        ≈ {valueUsd === null ? "…" : <Count value={valueUsd} from={decision ? undefined : 0} format={money} duration={700} />}
                      </p>
                      {t.asked !== null && (
                        <p className="mt-1 text-[14px] text-ink-700">
                          {t.context.from} asked for {t.asked} {t.token}
                          {askedUsd !== null && <> ≈ {money(askedUsd)}</>}.
                        </p>
                      )}
                    </div>
                  ) : (
                    <Inspect onClick={() => openPart("amount")}>Show it in {currency.toUpperCase()}</Inspect>
                  )
                }
              >
                <p className="tabular font-serif text-[30px] leading-tight text-ink-900">
                  {t.amount} {t.token}
                </p>
              </Row>

              <div className="flex animate-rise items-baseline justify-between gap-4 px-5 py-4 [animation-delay:640ms] sm:px-6">
                <span className="text-[14px] text-ink-600">Network fee</span>
                <span className="tabular text-[14px] text-ink-700">
                  {FEE_SOL} SOL{solUsd !== null && <> · {FEE_SOL * solUsd < 0.01 ? `less than ${money(0.01)}` : money(FEE_SOL * solUsd)}</>}
                </span>
              </div>

              {!decision && (
                <div className="grid animate-fade gap-3 border-t border-ivory-200 bg-ivory-50/70 p-5 [animation-delay:700ms] sm:grid-cols-2 sm:p-6">
                  <Button variant="secondary" size="lg" onClick={() => decide("stop")}>
                    Stop, something&apos;s wrong
                  </Button>
                  <Button size="lg" onClick={() => decide("send")}>
                    Confirm and send
                  </Button>
                </div>
              )}
            </Panel>
            <Attribution className="mt-3" asOf={prices?.asOf} snapshot={prices?.source === "snapshot"} />
          </section>
        )}
      </div>

      <div ref={outcomeRef} className="scroll-mt-24">
        {decision && (
          <Outcome
            t={t}
            deck={deck}
            decision={decision}
            flags={flags}
            valueUsd={valueUsd}
            unitUsd={unitUsd}
            last={index === total - 1}
            onNext={(r) => onDone(r)}
          />
        )}
      </div>
    </div>
  );
}

function Inspect({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <Button variant="quiet" onClick={onClick} className="-ml-3 mt-1">
      {children}
    </Button>
  );
}

function Row({
  order,
  label,
  flagged,
  onFlag,
  locked,
  mark,
  footer,
  children,
}: {
  /** Position in the sheet: parts appear in the order you should read them. */
  order: number;
  label: string;
  flagged?: boolean;
  onFlag?: () => void;
  locked: boolean;
  mark?: Mark;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cx(
        "relative animate-rise border-b border-ivory-200 px-5 py-4 transition-colors duration-300 sm:px-6",
        // a coral edge that draws down the side of the part you flagged
        "before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:origin-top before:transition-[scale,background-color] before:duration-300",
        mark === "caught" ? "bg-sage-50 before:scale-y-100 before:bg-forest-700" : flagged || mark === "missed" ? "bg-coral-50 before:scale-y-100 before:bg-coral-700" : "before:scale-y-0 before:bg-coral-700",
      )}
      style={{ animationDelay: `${order * 120}ms` }}
    >
      {/* The label line carries the flag, so the content below gets the full width at any size */}
      <div className="flex min-h-11 items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <p className="text-[13px] font-medium uppercase tracking-[0.12em] text-ink-600">{label}</p>
          {mark && (
            <span className={cx("animate-fade rounded-full px-2 py-0.5 text-[12px] font-medium", mark === "caught" ? "bg-sage-200 text-forest-800" : "bg-coral-100 text-coral-700")}>
              {mark === "caught" ? "The problem, caught" : "The problem"}
            </span>
          )}
        </div>
        {onFlag && (
          <button
            type="button"
            onClick={onFlag}
            disabled={locked}
            aria-pressed={!!flagged}
            className={cx(
              "min-h-11 shrink-0 rounded-full px-4 text-[14px] font-medium transition-[background-color,color,box-shadow,scale] duration-200 active:scale-[0.97] disabled:cursor-default",
              flagged ? "bg-coral-700 text-white" : "text-ink-600 ring-1 ring-inset ring-ivory-300 hover:text-coral-700 hover:ring-coral-100",
            )}
          >
            {flagged ? "Flagged" : "Looks wrong"}
          </button>
        )}
      </div>
      <div className="min-w-0">{children}</div>
      {footer}
    </div>
  );
}

function diffIndexes(a: string, b: string) {
  const s = new Set<number>();
  for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) s.add(i);
  return s;
}

/** The recipient laid over the saved contact, character by character. */
function ContactCompare({ t }: { t: Transfer }) {
  const contact = t.context.contact!;
  const diff = diffIndexes(t.to.address, contact.address);
  return (
    <Expand className="pt-3">
      <div className={cx("rounded-[var(--radius-control)] p-4", diff.size ? "bg-coral-50" : "bg-sage-100")}>
        <p className="text-[14px] font-medium text-ink-900">
          {diff.size ? `Differs from ${contact.name}'s saved address in ${diff.size} characters` : `Matches ${contact.name}'s saved address exactly`}
        </p>
        <div className="mt-2 grid gap-1 text-[13px] text-ink-600">
          <span>This transfer</span>
          <Address value={t.to.address} against={contact.address} trace />
          <span className="mt-1">{contact.name} in your contacts</span>
          <Address value={contact.address} highlight={diff} trace />
        </div>
      </div>
    </Expand>
  );
}

/** What the address really is, from a live Solana lookup. */
function AccountCheck({ result }: { result: InspectResult | "loading" | "error" }) {
  if (result === "loading")
    return (
      <p className="mt-2 flex items-center gap-3 text-[15px] text-ink-700">
        <Spinner className="text-forest-700" /> Looking this address up on Solana…
      </p>
    );
  if (result === "error") return <p className="mt-2 text-[15px] text-ink-700">The Solana lookup didn&apos;t answer. Compare the address with your contact instead.</p>;
  return (
    <Expand className="pt-3">
      <div className="rounded-[var(--radius-control)] bg-ivory-100 p-4 text-[14px] text-ink-700">
        {result.kind === "token-mint" ? (
          <div className="flex items-center gap-3">
            {result.token && <TokenAvatar src={result.token.imageUrl} symbol={result.token.symbol} size={28} />}
            <p>
              <b className="text-coral-700">This is a token&apos;s address{result.token ? ` (${result.token.name})` : ""}, not a person&apos;s wallet.</b> Tokens don&apos;t send anything
              back.
            </p>
          </div>
        ) : result.kind === "wallet" ? (
          <p>An ordinary wallet that has been used before.</p>
        ) : result.kind === "unused" ? (
          <p>No activity yet. In Astute that&apos;s expected: practice addresses only exist here. In real life, be extra careful with an address that has never been used.</p>
        ) : result.kind === "program" ? (
          <p>This is a program (an app on Solana), not a person&apos;s wallet.</p>
        ) : (
          <p>This account belongs to a program, not to a person&apos;s ordinary wallet.</p>
        )}
        <p className="mt-2 text-[12px] text-ink-600">Live Solana account lookup · {formatDate(result.asOf)}</p>
      </div>
    </Expand>
  );
}

/* ───────────────────────── Outcome ───────────────────────── */

function Outcome({
  t,
  deck,
  decision,
  flags,
  valueUsd,
  unitUsd,
  last,
  onNext,
}: {
  t: Transfer;
  deck: SendDeckData;
  decision: Decision;
  flags: Set<FieldId>;
  valueUsd: number | null;
  unitUsd: number | null;
  last: boolean;
  onNext: (r: Result) => void;
}) {
  const { money } = useMarket();
  const hasProblem = t.problems.length > 0;
  const correct = hasProblem ? decision === "stop" : decision === "send";
  const flaggedRight = hasProblem && t.problems.every((p) => flags.has(p)) && flags.size === t.problems.length;
  const recorded = useRef(false);

  // What this mistake would have cost, in money.
  const lossUsd = useMemo(() => {
    if (!hasProblem || unitUsd === null) return null;
    if (t.id === "amount") return (t.amount - t.amount / 10) * unitUsd;
    return valueUsd;
  }, [hasProblem, t, unitUsd, valueUsd]);

  useEffect(() => {
    if (recorded.current || !hasProblem || decision !== "send") return;
    recorded.current = true;
    recordMistake("send", t.mistake ?? "Sent a risky transfer", lossUsd ?? 0);
  }, [decision, hasProblem, lossUsd, t.mistake]);

  // One practice receipt per transfer, once its money figure is known.
  const logged = useRef(false);
  useEffect(() => {
    if (logged.current || (hasProblem && lossUsd === null && unitUsd !== null)) return;
    logged.current = true;
    const sent = decision === "send";
    recordActivity({
      mission: "send",
      title: RECEIPT[t.id](t, deck, sent),
      amountUsd: hasProblem ? lossUsd : null,
      tone: hasProblem ? (sent ? "loss" : "kept") : "neutral",
      lesson: hasProblem ? LESSONS[t.id].ruleTitle : "Careful doesn't mean refusing everything.",
    });
  }, [decision, hasProblem, lossUsd, unitUsd, t, deck]);

  const lesson = LESSONS[t.id];
  const result: Result = { id: t.id, correct, flaggedRight };

  // Clean transfer
  if (!hasProblem) {
    return (
      <section className="mt-12 animate-rise">
        <Panel tone="sage" className="p-6 sm:p-9">
          <Eyebrow className="text-forest-700">
            <CheckDraw />
            {decision === "send" ? "Sent safely" : "This one was fine"}
          </Eyebrow>
          {decision === "send" && <Transit from={`You · ${t.amount} ${t.token}`} to="Mia" tone="sage" />}
          <h2 className="mt-3 text-[32px] leading-tight sm:text-[40px]">
            {decision === "send" ? `${t.amount} ${t.token} went to Mia.` : "Nothing was wrong with this transfer."}
          </h2>
          <p className="mt-4 max-w-[60ch] text-[18px] text-ink-700">
            {decision === "send"
              ? "Right call. The address came from your contacts, the amount matched her message, and the token was what she asked for. Being careful doesn't mean refusing everything."
              : "Stopping costs you nothing, and that's a fine instinct. But here everything checked out: the address came from your contacts, the amount matched her message, and the token was right. Knowing what “fine” looks like is half the skill."}
          </p>
          {flags.size > 0 && (
            <p className="mt-3 text-[15px] text-ink-600">
              You flagged the {names(flags)}, but {[...flags].length === 1 ? "it was" : "they were"} correct here.
            </p>
          )}
          <NextButton last={last} onClick={() => onNext(result)} />
        </Panel>
      </section>
    );
  }

  return (
    <section className="mt-12 animate-rise">
      <Panel tone={decision === "send" ? "coral" : "sage"} className="p-6 sm:p-9">
        {decision === "send" ? (
          <>
            <Eyebrow className="text-coral-700">What would have happened</Eyebrow>
            <Transit from={`You · ${t.amount} ${t.token}`} to={RECIPIENT[t.id]?.(deck) ?? "Recipient"} tone="coral" />
            <h2 className="mt-3 text-[30px] leading-tight sm:text-[38px]">
              {lossUsd === null ? lesson.sentTitle(t, "…") : lesson.sentTitle(t, <Count value={lossUsd} from={0} format={money} duration={900} className="tabular text-coral-700" />)}
            </h2>
            <p className="mt-4 max-w-[60ch] text-[18px] text-ink-700">{lesson.sentBody(t, deck)}</p>
          </>
        ) : (
          <>
            <Eyebrow className="text-forest-700"><CheckDraw />You caught it</Eyebrow>
            <h2 className="mt-3 text-[30px] leading-tight sm:text-[38px]">{lesson.caughtTitle}</h2>
            <p className="mt-4 max-w-[60ch] text-[18px] text-ink-700">
              {flaggedRight
                ? `And you flagged exactly the right part: the ${names(t.problems)}.`
                : `The problem was the ${names(t.problems)}${[...flags].some((f) => !t.problems.includes(f)) ? `, not the ${names([...flags].filter((f) => !t.problems.includes(f)))}` : ""}.`}{" "}
              {lossUsd !== null && <>Sending it would have cost you {money(lossUsd)}.</>}
            </p>
          </>
        )}

        <div className={cx("mt-8 border-t pt-7", decision === "send" ? "animate-rise border-coral-100 [animation-delay:1.2s]" : "border-sage-200")}>
          <h3 className="text-[26px] leading-tight">{lesson.ruleTitle}</h3>
          <p className="mt-3 max-w-[60ch] text-ink-700">{lesson.rule(t, deck)}</p>
        </div>
        <NextButton last={last} onClick={() => onNext(result)} />
        <p className="mt-4 text-[13px] text-ink-600">Practice only. Nothing was sent.</p>
      </Panel>
    </section>
  );
}

/** The receipt line for each transfer, sent or stopped. */
const RECEIPT: Record<string, (t: Transfer, deck: SendDeckData, sent: boolean) => string> = {
  amount: (t, _d, sent) => (sent ? `Sent ${t.amount} ${t.token} to Ada, who asked for ${t.asked}` : `Stopped ${t.amount} ${t.token} going to Ada for a ${t.asked} ${t.token} bill`),
  poisoned: (t, _d, sent) => `${sent ? "Sent" : "Stopped"} ${t.amount} ${t.token} ${sent ? "to" : "going to"} a look-alike of ${t.context.contact?.name}'s address`,
  mint: (t, d, sent) => `${sent ? "Sent" : "Stopped"} ${t.amount} ${t.token} ${sent ? "to" : "going to"} ${d.mint.symbol}'s token address`,
  clean: (t, _d, sent) => (sent ? `Sent ${t.amount} ${t.token} to ${t.to.label}` : "Held back a transfer that was fine"),
};

/** Where a risky transfer would really have gone. */
const RECIPIENT: Record<string, (deck: SendDeckData) => string> = {
  amount: () => "Ada, 10× too much",
  poisoned: () => "A stranger",
  mint: (deck) => `${deck.mint.symbol}'s token address`,
};

function Transit({ from, to, tone }: { from: string; to: string; tone: "coral" | "sage" }) {
  return (
    <div className="mt-5 flex items-center gap-2" aria-hidden>
      <span className="tabular shrink-0 rounded-full whitespace-nowrap bg-white/80 px-3 py-1 text-[13px] font-medium text-ink-900 ring-1 ring-ivory-300">{from}</span>
      <span className="relative h-px min-w-5 flex-1 border-t border-dashed border-ink-400/50">
        <span className={cx("absolute -top-[7.5px] size-3.5 animate-travel rounded-full", tone === "coral" ? "bg-coral-700" : "bg-forest-700")} />
      </span>
      <span
        className={cx(
          "min-w-0 animate-land rounded-[14px] px-2.5 py-1 text-center text-[13px] leading-tight font-medium text-balance",
          tone === "coral" ? "bg-coral-100 text-coral-700" : "bg-sage-200 text-forest-800",
        )}
      >
        {to}
      </span>
    </div>
  );
}

const LESSONS: Record<
  string,
  {
    sentTitle: (t: Transfer, loss: React.ReactNode) => React.ReactNode;
    sentBody: (t: Transfer, deck: SendDeckData) => string;
    caughtTitle: string;
    ruleTitle: string;
    rule: (t: Transfer, deck: SendDeckData) => string;
  }
> = {
  amount: {
    sentTitle: (_t, loss) => <>You&apos;d have sent {loss} more than you owed.</>,
    sentBody: () =>
      "Ada asked for 15 USDC. The amount said 150. On Solana there's no bank to call and no reverse button: getting it back depends entirely on Ada choosing to return it.",
    caughtTitle: "150 is not 15.",
    ruleTitle: "Read the amount out loud, in money",
    rule: () =>
      "An extra zero is the most common sending mistake there is. Before you confirm, compare the amount with what was asked for, and look at its value in your own currency: it's much easier to notice the difference between a dinner and a phone than between 15 and 150.",
  },
  poisoned: {
    sentTitle: (_t, loss) => <>{loss} would have gone to a stranger.</>,
    sentBody: () =>
      "The address you copied from your recent activity wasn't Tunde's. Scammers send tiny transfers from addresses that start and end like your friends' addresses, so a fake appears in your history, waiting to be copied. The money can't be recalled.",
    caughtTitle: "Same start, same end, different person.",
    ruleTitle: "Never copy an address from your activity",
    rule: () =>
      "This is called address poisoning. Look-alikes can match the first six characters and the last four, so glancing at the two ends is not enough. When sending, use your saved contacts or ask the person for their address again, and compare it in full.",
  },
  mint: {
    sentTitle: (t, loss) => (
      <>
        {t.amount} {t.token} ({loss}) would have been sent to a token, not a seller.
      </>
    ),
    sentBody: (_t, deck) =>
      `That address is ${deck.mint.name}'s token address, which Coingecko lists. It isn't a shop or a person. Sending SOL to it doesn't buy anything, nothing comes back, and in most cases nobody can move that SOL out again.`,
    caughtTitle: "That address is a token, not a seller.",
    ruleTitle: "You buy tokens with a swap, never by sending",
    rule: (_t, deck) =>
      `To buy ${deck.mint.symbol} you use a swap, where you receive tokens in the same transaction you pay. Anyone who tells you to send money to an address and “the tokens arrive automatically” is either mistaken or a scammer. A quick address check shows what an address really is.`,
  },
};

function NextButton({ last, onClick }: { last: boolean; onClick: () => void }) {
  return (
    <div className="mt-8">
      <Button size="lg" onClick={onClick}>
        {last ? "See what you learned" : "Next transfer"} <span aria-hidden>→</span>
      </Button>
    </div>
  );
}

/* ───────────────────────── Summary ───────────────────────── */

function Summary({ results, deck }: { results: Result[]; deck: SendDeckData }) {
  const right = results.filter((r) => r.correct).length;
  return (
    <div className="pt-10 sm:pt-16">
      <Eyebrow>Send Safely · Complete</Eyebrow>
      <h1 className="mt-4 max-w-[18ch] text-[44px] leading-[1.05] sm:text-[60px]">Pause before you press send.</h1>
      <p className="mt-5 max-w-[52ch] text-[19px] text-ink-700">
        You made the right call on {right} of {results.length} transfers.
      </p>
      <Panel tone="sage" className="mt-10 p-6 sm:p-9">
        <h2 className="text-[28px]">Before every transfer</h2>
        <ol className="mt-5 grid gap-5 sm:grid-cols-3">
          {[
            ["Who is it really?", "Pick the address from your contacts, never from your activity or a post. Compare the whole thing."],
            ["Is it a person?", `Token addresses like ${deck.mint.symbol}'s look like any other. A quick check shows what's really there.`],
            ["Is it the right amount?", "Read it in your own currency and compare it with what was asked."],
          ].map(([h, d], i) => (
            <li key={h}>
              <span className="font-serif text-[26px] text-sage-600">0{i + 1}</span>
              <h3 className="mt-1 font-sans text-[17px] font-medium text-ink-900">{h}</h3>
              <p className="mt-1 text-[15px] text-ink-700">{d}</p>
            </li>
          ))}
        </ol>
      </Panel>
      <div className="mt-10 flex flex-col gap-3 sm:flex-row">
        <Button href="/learn" size="lg">
          Back to my practice wallet
        </Button>
        <Button
          variant="secondary"
          size="lg"
          onClick={() => {
            sessionStorage.removeItem("astute:send-seed");
            window.location.reload();
          }}
        >
          Practise again
        </Button>
      </div>
    </div>
  );
}
