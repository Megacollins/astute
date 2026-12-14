import Link from "next/link";
import { Wordmark } from "@/components/top-bar";
import { Address, Attribution, Button, Eyebrow } from "@/components/ui";
import { solscan } from "@/lib/solscan";
import { lookAlikeAddress, rng } from "@/lib/base58";
import { Reveal } from "@/components/reveal";
import { HeroDemo } from "./home-demo";
import { HomeGraduates } from "./home-graduates";
import { HomeWallet } from "./home-wallet";

const WIF = "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm";
// Built the way scammers do it, and labelled as practice on the page. Same seed, same address, every render.
const LOOK_ALIKE = lookAlikeAddress(WIF, rng(11));
const DIFFERENT = new Set([...WIF].flatMap((ch, i) => (LOOK_ALIKE[i] === ch ? [] : [i])));

const METHOD = [
  ["Live market data", "Every token, price and liquidity figure comes from the Coingecko API at that moment."],
  ["The one check that settles it", "A token is genuine only if its address matches the one Coingecko lists."],
  ["Evidence, never a verdict", "Liquidity, holders and pool age are shown as clues, not safety ratings."],
  ["Real quotes, pretend money", "Swap costs come from live Jupiter quotes; balances and transfers are simulated."],
  ["A real badge", "Graduates receive a non-transferable badge on Solana devnet."],
];
const COLLECTION = process.env.BADGE_COLLECTION_DEVNET;
const SKILLS = [
  ["Spot the Fake", "Token identity"],
  ["Swap Smart", "Swap costs"],
  ["Send Safely", "Transfer checks"],
];

const LESSONS = [
  {
    n: "01",
    title: "Spot the Fake",
    line: "Tokens that share a name like WIF. Only one is real. Learn the one check that settles it.",
    verb: "Investigate",
  },
  {
    n: "02",
    title: "Swap Smart",
    line: "Same amount, two pools, different costs. See what thin liquidity costs you.",
    verb: "Experiment",
  },
  {
    n: "03",
    title: "Send Safely",
    line: "Four transfers, three hidden mistakes. Catch them before you press confirm.",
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

      {/* minmax(0, …): a long token name in the story must not widen the column past the screen */}
      <section className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)] gap-10 px-5 pt-8 pb-12 sm:pt-16 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-10">
        <div>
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
        </div>
        <HeroDemo />
      </section>

      {/* Specimen: the one thing a scammer cannot copy */}
      <Reveal>
        <section className="border-y border-ivory-200 bg-ivory-100/70">
          <div className="mx-auto grid max-w-5xl gap-8 px-5 py-10 sm:grid-cols-[1fr_1.2fr] sm:items-center sm:py-12">
            <div>
              <h2 className="text-[30px] leading-tight sm:text-[36px]">A name, a logo and a ticker can be copied for free.</h2>
              <p className="mt-4 max-w-[40ch] text-ink-700">
                The token&apos;s address cannot. But even the start and end can be faked. Astute teaches you to compare the whole
                address against a source you trust.
              </p>
            </div>
            <div className="rounded-[var(--radius-panel)] bg-ivory-50 p-6 ring-1 ring-ivory-200 sm:p-8">
              <p className="text-[13px] uppercase tracking-[0.14em] text-ink-600">Coingecko lists dogwifhat as</p>
              <Address value={WIF} className="mt-2 text-[16px] leading-7 sm:text-[17px]" />
              <div className="mt-5 border-t border-ivory-200 pt-5">
                <p className="text-[13px] uppercase tracking-[0.14em] text-ink-600">A practice look-alike</p>
                <Address value={LOOK_ALIKE} highlight={DIFFERENT} trace className="mt-2 text-[16px] leading-7 sm:text-[17px]" />
                <p className="mt-3 text-[14px] text-ink-600">
                  Same first four, same last four. <b className="font-medium text-coral-700">{DIFFERENT.size} characters in between are different.</b>
                </p>
              </div>
              <Attribution className="mt-5" />
            </div>
          </div>
        </section>
      </Reveal>

      <Reveal>
        <section className="mx-auto max-w-5xl px-5 py-12">
          <Eyebrow>Three short missions</Eyebrow>
          <ol className="mt-6 divide-y divide-ivory-200 border-y border-ivory-200" data-stagger>
            {LESSONS.map((l) => (
              <li key={l.n} className="grid grid-cols-[3rem_1fr] gap-x-4 py-5 sm:grid-cols-[4rem_14rem_1fr_auto] sm:items-baseline">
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
      </Reveal>

      {/* How Astute works */}
      <Reveal>
        <section className="mx-auto max-w-5xl px-5 pb-12" aria-labelledby="method">
          <h2 id="method" className="text-[30px] leading-tight sm:text-[36px]">
            How Astute works
          </h2>
          <ol className="mt-6 grid gap-x-10 gap-y-6 sm:grid-cols-2" data-stagger>
            {METHOD.map(([title, detail], i) => (
              <li key={title} className="grid grid-cols-[2.5rem_1fr] gap-x-3">
                <span className="font-serif text-[24px] leading-none text-sage-600">{i + 1}</span>
                <div>
                  <h3 className="font-sans text-[17px] font-medium text-ink-900">{title}</h3>
                  <p className="mt-1 text-[15px] text-ink-700">{detail}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-8 max-w-[70ch] rounded-[var(--radius-control)] bg-ivory-100 px-4 py-3 text-[14px] text-ink-700">
            Holder data from Coingecko is in beta and is used only as a supporting clue. The badge is a learning keepsake:
            mission completion is checked in the browser, and minting is limited to one per wallet.
          </p>
          <Attribution className="mt-4" />
        </section>
      </Reveal>

      {/* The badge */}
      <Reveal>
        <section className="border-t border-ivory-200 bg-ivory-100/70" aria-labelledby="badge">
          <div className="mx-auto grid max-w-5xl gap-8 px-5 py-12 sm:grid-cols-[240px_1fr] sm:items-center sm:gap-12">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/api/badge/image"
              alt="The Astute Graduate badge: a dark green seal"
              width={240}
              height={240}
              loading="lazy"
              className="size-[200px] justify-self-center rounded-full sm:size-[240px]"
            />
            <div>
              <h2 id="badge" className="text-[30px] leading-tight sm:text-[36px]">
                Three skills, one badge
              </h2>
              <ul className="mt-5 grid gap-x-8 gap-y-3 sm:grid-cols-3" data-stagger>
                {SKILLS.map(([mission, skill]) => (
                  <li key={mission} className="border-l-2 border-sage-300 pl-4">
                    <p className="font-medium text-ink-900">{skill}</p>
                    <p className="text-[14px] text-ink-600">{mission}</p>
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-ink-700">Finish all three missions, then claim it with any Solana wallet.</p>
              {COLLECTION && (
                <a
                  href={solscan(COLLECTION, { kind: "account", cluster: "devnet" })}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex min-h-11 items-center text-[15px] font-medium text-forest-700 underline decoration-sage-300 underline-offset-2"
                >
                  See the Astute Graduates collection on Solscan (devnet) ↗
                </a>
              )}
              <HomeGraduates />
            </div>
          </div>
        </section>
      </Reveal>

      <Reveal>
        <HomeWallet />
      </Reveal>

      <footer className="mx-auto max-w-5xl px-5 py-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <nav className="flex flex-wrap gap-x-6" aria-label="Footer">
            <Link href="/under-the-hood" className="inline-flex min-h-11 items-center text-[15px] font-medium text-forest-700 underline decoration-sage-300 underline-offset-2">
              Under the hood
            </Link>
            <a
              href="https://github.com/Megacollins/astute"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center text-[15px] font-medium text-forest-700 underline decoration-sage-300 underline-offset-2"
            >
              GitHub
            </a>
          </nav>
          <Attribution />
        </div>
        <p className="mt-4 text-[14px] text-ink-600">Astute is for learning. It is not financial advice.</p>
      </footer>
    </main>
  );
}

