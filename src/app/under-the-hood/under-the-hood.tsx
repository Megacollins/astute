"use client";

import { useState } from "react";
import { Attribution, Button, Eyebrow, Panel, Spinner, cx } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { CALLS, type CallDef, type CallResult } from "@/lib/under-the-hood";

type State = { k: "idle" } | { k: "loading" } | { k: "done"; r: CallResult } | { k: "error"; msg: string };

export function UnderTheHood() {
  return (
    <div className="pt-8 sm:pt-12">
      <Eyebrow>Under the hood</Eyebrow>
      <h1 className="mt-4 max-w-[20ch] text-[36px] leading-[1.08] sm:text-[48px]">Every number in Astute comes from a real call.</h1>
      <p className="mt-4 max-w-[62ch] text-[18px] text-ink-700">
        These are the Coingecko API calls the missions make. Run any of them now and you&apos;ll see the raw response, exactly as Coingecko returned it.
        Astute&apos;s server makes the call, so the API key never reaches your browser.
      </p>
      <Attribution className="mt-4" onchain />

      <ol className="mt-10 grid gap-6">
        {CALLS.map((c, i) => (
          <li key={c.id} className="min-w-0">
            <CallCard def={c} n={i + 1} />
          </li>
        ))}
      </ol>

      <section className="mt-16 max-w-[66ch]">
        <h2 className="text-[30px]">The rules Astute follows with this data</h2>
        <ul className="mt-4 grid gap-3 text-ink-700">
          <li>
            <b className="font-medium text-ink-900">One test for “genuine”.</b> A token is the real one only if its mint matches the Solana address in
            Coingecko&apos;s coin listing. Everything else is evidence, never a verdict.
          </li>
          <li>
            <b className="font-medium text-ink-900">Nothing invented.</b> If a call fails, the app says so or shows a saved example labelled with its date.
          </li>
          <li>
            <b className="font-medium text-ink-900">Beta data is a supporting signal.</b> Top holders (at most 40 on Solana) never decides an answer.
          </li>
        </ul>
        <h2 className="mt-12 text-[30px]">Other sources</h2>
        <p className="mt-3 text-ink-700">
          Swap Smart asks <b className="font-medium text-ink-900">Jupiter</b> for real swap quotes (nothing is ever swapped). Send Safely asks a{" "}
          <b className="font-medium text-ink-900">Solana RPC</b> node what kind of account an address is. The graduation badge is a{" "}
          <b className="font-medium text-ink-900">Metaplex Core</b> asset on Solana.
        </p>
      </section>
    </div>
  );
}

function CallCard({ def, n }: { def: CallDef; n: number }) {
  const [input, setInput] = useState(def.defaultInput);
  const [state, setState] = useState<State>({ k: "idle" });
  const [open, setOpen] = useState(true);

  const run = async () => {
    setState({ k: "loading" });
    try {
      const res = await fetch(`/api/under-the-hood?call=${def.id}&input=${encodeURIComponent(input)}`);
      const j = await res.json();
      if (!res.ok) return setState({ k: "error", msg: j.error || "That call didn't work." });
      setState({ k: "done", r: j });
      setOpen(true);
    } catch {
      setState({ k: "error", msg: "Couldn't reach Astute's server." });
    }
  };

  const label = def.input === "coin" ? "Coin ID" : def.input === "token" ? "Solana token address" : "Search";
  const shown = def.template.replace("{x}", input ? encodeURIComponent(input) : "{x}");

  return (
    <Panel className="min-w-0 p-5 sm:p-7">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span className="font-serif text-[24px] text-sage-600">{String(n).padStart(2, "0")}</span>
        <h2 className="text-[24px] leading-tight">{def.title}</h2>
        <span className="text-[13px] uppercase tracking-[0.12em] text-ink-600">{def.usedIn.join(" · ")}</span>
      </div>
      <p className="mt-2 max-w-[66ch] text-ink-700">{def.why}</p>

      <p className="mt-4 break-all rounded-[var(--radius-control)] bg-ivory-100 px-3 py-2 font-mono text-[13px] text-ink-900">
        <span className="text-forest-700">{def.method}</span> {shown}
      </p>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        {def.input !== "none" && (
          <label className="grid min-w-0 flex-1 gap-1 text-[13px] text-ink-600 sm:max-w-md">
            {label}
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              spellCheck={false}
              className="min-h-11 rounded-[var(--radius-control)] bg-white px-3 font-mono text-[14px] text-ink-900 ring-1 ring-inset ring-ivory-300 outline-none focus:ring-forest-600"
            />
          </label>
        )}
        <Button onClick={run} disabled={state.k === "loading"} variant={state.k === "done" ? "secondary" : "primary"}>
          {state.k === "loading" ? (
            <>
              <Spinner /> Calling Coingecko…
            </>
          ) : state.k === "done" ? (
            "Run again"
          ) : (
            "Run live call"
          )}
        </Button>
      </div>

      <details className="mt-4 text-[14px] text-ink-700">
        <summary className="cursor-pointer text-ink-600">Fields Astute reads</summary>
        <ul className="mt-2 grid gap-1 font-mono text-[13px] [overflow-wrap:anywhere]">
          {def.fields.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      </details>

      {state.k === "error" && <p className="mt-4 text-coral-700">{state.msg}</p>}
      {state.k === "done" && (
        <div className="mt-5 animate-fade">
          <div className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-ink-600">
            <p className="tabular">
              <span className={cx("font-medium", state.r.status === 200 ? "text-forest-700" : "text-coral-700")}>HTTP {state.r.status}</span> ·{" "}
              {state.r.ms} ms · {(state.r.bytes / 1024).toFixed(1)} KB · {formatDate(state.r.at)}
              {state.r.reused && " · reused from a call in the last 15 seconds"}
            </p>
            <button onClick={() => setOpen((o) => !o)} className="min-h-9 underline underline-offset-2">
              {open ? "Hide response" : "Show response"}
            </button>
          </div>
          {open && (
            <pre className="mt-2 max-h-[420px] overflow-auto rounded-[var(--radius-control)] bg-ink-900 p-4 font-mono text-[12px] leading-relaxed text-ivory-100">
              {JSON.stringify(state.r.body, null, 2)}
            </pre>
          )}
          <Attribution className="mt-3" onchain={def.id !== "simple-price" && def.id !== "coin"} asOf={state.r.at} />
        </div>
      )}
    </Panel>
  );
}
