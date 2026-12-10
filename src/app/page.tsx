import Link from "next/link";
import { Wordmark } from "@/components/top-bar";
import { Address, Button, Eyebrow } from "@/components/ui";
import { HomeWallet } from "./home-wallet";

const LESSONS = [
  {
    n: "01",
    title: "Spot the Fake",
    line: "Three tokens called WIF. Only one is real. Learn the one check that settles it.",
    verb: "Investigate",
  },
  {
    n: "02",
    title: "Swap Smart",
    line: "Same amount, two pools, very different results. See what thin liquidity costs you.",
    verb: "Experiment",
  },
  {
    n: "03",
    title: "Send Safely",
    line: "A transfer with three hidden mistakes. Catch them before you press confirm.",
    verb: "Decide",
  },
];

export default function Home() {
  return (
    <main className="flex-1">
      <header className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
        <Wordmark />
        <Link href="/under-the-hood" className="min-h-11 content-center text-[14px] text-ink-600 hover:text-forest-700">
          Under the hood
        </Link>
      </header>

      <section className="mx-auto max-w-5xl px-5 pt-10 pb-16 sm:pt-20">
        <Eyebrow className="animate-rise">Be smarter before you sign</Eyebrow>
        <h1 className="mt-5 max-w-[15ch] animate-rise text-[44px] leading-[1.02] [animation-delay:60ms] sm:text-[68px]">
          Make your first crypto mistakes <em className="text-forest-700">here</em>, not with your money.
        </h1>
        <p className="mt-6 max-w-[44ch] animate-rise text-[19px] leading-relaxed text-ink-700 [animation-delay:120ms]">
          Astute is a practice ground for using crypto safely. Investigate real Solana tokens, test real swap quotes and
          inspect transfers, all with a pretend wallet.
        </p>
        <div className="mt-9 flex animate-rise flex-col gap-3 [animation-delay:180ms] sm:flex-row sm:items-center">
          <Button href="/learn" size="lg">
            Start practising
            <span aria-hidden>→</span>
          </Button>
          <p className="text-[14px] text-ink-600 sm:ml-3">No sign-up. No real money. About 10 minutes.</p>
        </div>
      </section>

      {/* Specimen: the one thing a scammer cannot copy */}
      <section className="border-y border-ivory-200 bg-ivory-100/70">
        <div className="mx-auto grid max-w-5xl gap-8 px-5 py-12 sm:grid-cols-[1fr_1.2fr] sm:items-center sm:py-16">
          <div>
            <h2 className="text-[30px] leading-tight sm:text-[36px]">A name, a logo and a ticker can be copied for free.</h2>
            <p className="mt-4 max-w-[40ch] text-ink-700">
              The token&apos;s address cannot. Astute teaches you to check it the way careful people do: the first four
              characters, the last four, and against a source you trust.
            </p>
          </div>
          <div className="rounded-[var(--radius-panel)] bg-ivory-50 p-6 ring-1 ring-ivory-200 sm:p-8">
            <p className="text-[13px] uppercase tracking-[0.14em] text-ink-600">dogwifhat · WIF · Solana mint</p>
            <Address value="EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm" className="mt-3 text-[17px] leading-8 sm:text-[19px]" />
            <div className="mt-5 flex items-center gap-3 text-[14px] text-ink-600">
              <span className="h-px flex-1 bg-ivory-200" />
              Start · <b className="font-mono font-medium text-ink-900">EKpQ</b> End · <b className="font-mono font-medium text-ink-900">zcjm</b>
              <span className="h-px flex-1 bg-ivory-200" />
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 py-16">
        <Eyebrow>Three short missions</Eyebrow>
        <ol className="mt-6 divide-y divide-ivory-200 border-y border-ivory-200">
          {LESSONS.map((l) => (
            <li key={l.n} className="grid grid-cols-[3rem_1fr] gap-x-4 py-7 sm:grid-cols-[4rem_14rem_1fr_auto] sm:items-baseline">
              <span className="font-serif text-[26px] text-sage-600">{l.n}</span>
              <h3 className="text-[26px] leading-tight">{l.title}</h3>
              <p className="col-start-2 mt-1 max-w-[46ch] text-ink-700 sm:col-start-3 sm:mt-0">{l.line}</p>
              <span className="col-start-2 mt-2 text-[13px] uppercase tracking-[0.14em] text-forest-700 sm:col-start-4 sm:mt-0">{l.verb}</span>
            </li>
          ))}
        </ol>
        <p className="mt-8 max-w-[56ch] text-ink-700">
          Finish all three and you graduate. Connect a Solana wallet at the end to claim a graduation badge, the only
          moment Astute asks for a wallet at all.
        </p>
      </section>

      <HomeWallet />
    </main>
  );
}
