"use client";

import { WalletReadyState, type WalletName } from "@solana/wallet-adapter-base";
import { WalletProvider, useWallet } from "@solana/wallet-adapter-react";
import bs58 from "bs58";
import { useEffect, useState } from "react";
import type { ClaimResponse } from "@/app/api/badge/claim/route";
import type { BadgeStatus } from "@/app/api/badge/status/route";
import { Count } from "@/components/count";
import { Unfold } from "@/components/motion";
import { useMarket } from "@/components/providers";
import { Address, Attribution, Button, CheckDraw, Eyebrow, Panel, Skeleton, cx } from "@/components/ui";
import { badgeMessage } from "@/lib/badge-message";
import { formatDate } from "@/lib/format";
import { useProgress, type MissionId } from "@/lib/progress";

const MISSIONS: Array<{ id: MissionId; title: string; href: string; habit: string }> = [
  { id: "spot", title: "Spot the Fake", href: "/learn/spot-the-fake", habit: "Checks a token's address against Coingecko's listing" },
  { id: "swap", title: "Swap Smart", href: "/learn/swap-smart", habit: "Weighs a swap against the pool's liquidity" },
  { id: "send", title: "Send Safely", href: "/learn/send-safely", habit: "Reads every field of a transfer before confirming" },
];

export function Graduate() {
  // No adapters listed: Wallet Standard wallets (Phantom, Solflare, Backpack…) register themselves.
  return (
    <WalletProvider wallets={[]} autoConnect={false}>
      <GraduateInner />
    </WalletProvider>
  );
}

function GraduateInner() {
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

type Phase =
  | { k: "idle" }
  | { k: "signing" }
  | { k: "minting" }
  | { k: "done"; r: Extract<ClaimResponse, { ok: true }> }
  | { k: "error"; msg: string };

function BadgeClaim() {
  const { wallets, wallet, select, connect, connected, connecting, publicKey, signMessage, disconnect } = useWallet();
  const [status, setStatus] = useState<BadgeStatus | null>(null);
  const [phase, setPhase] = useState<Phase>({ k: "idle" });
  const address = publicKey?.toBase58() ?? null;

  useEffect(() => {
    fetch(`/api/badge/status${address ? `?wallet=${address}` : ""}`)
      .then((r) => r.json())
      .then(setStatus)
      .catch(() => setStatus({ enabled: false, cluster: "mainnet", remaining: null, claimed: null }));
  }, [address]);

  // After select(), connect once the adapter is set.
  const [wantConnect, setWantConnect] = useState(false);
  useEffect(() => {
    if (!wantConnect || !wallet || connected || connecting) return;
    connect()
      .catch(() => setPhase({ k: "error", msg: "The wallet didn't connect. You can try again." }))
      .finally(() => setWantConnect(false));
  }, [wantConnect, wallet, connected, connecting, connect]);

  const installed = wallets.filter((w) => w.readyState === WalletReadyState.Installed);

  const claim = async () => {
    if (!address || !signMessage) return;
    try {
      setPhase({ k: "signing" });
      const message = badgeMessage(address, crypto.randomUUID(), new Date().toISOString());
      const sig = await signMessage(new TextEncoder().encode(message));
      setPhase({ k: "minting" });
      const res = await fetch("/api/badge/claim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ wallet: address, message, signature: bs58.encode(sig) }),
      });
      const j = (await res.json()) as ClaimResponse;
      if (!j.ok) return setPhase({ k: "error", msg: j.error });
      setPhase({ k: "done", r: j });
    } catch {
      setPhase({ k: "error", msg: "Signing was cancelled. Nothing happened, and you can try again." });
    }
  };

  const network = status?.cluster === "devnet" ? "Solana devnet (a test network)" : "Solana";

  return (
    <section className="mt-16 animate-rise [animation-delay:160ms]" aria-label="Graduation badge">
      <Panel tone="sage" className="grid gap-8 p-6 sm:grid-cols-[220px_1fr] sm:p-8">
        <Unfold className="max-w-[220px] self-start">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/api/badge/image"
            alt="Astute Graduate badge"
            width={220}
            height={220}
            className={cx("h-auto w-full rounded-full", phase.k === "done" && "animate-halo")}
          />
        </Unfold>
        <div>
          <h2 className="text-[30px] leading-tight">Your graduation badge</h2>
          <p className="mt-2 max-w-[58ch] text-ink-700">
            A collectible on {network} that says you finished Astute. It can&apos;t be sold or sent on, and Astute pays the network fee. One per wallet.
          </p>

          {!status ? (
            <div className="mt-6" aria-live="polite">
              <p className="text-ink-700">Checking the badge fund…</p>
              <Skeleton className="mt-3 h-12 w-44" />
            </div>
          ) : phase.k === "done" || status.claimed ? (
            <Claimed asset={phase.k === "done" ? phase.r.asset : status.claimed!.asset} cluster={status.cluster} already={phase.k === "done" ? phase.r.already : true} />
          ) : !status.enabled ? (
            <p className="mt-6 rounded-[var(--radius-control)] bg-ivory-50 p-4 text-ink-700">
              Badge claiming isn&apos;t switched on yet. Your safety profile above is saved in this browser, so you can come back and claim it later.
            </p>
          ) : status.remaining === 0 ? (
            <p className="mt-6 rounded-[var(--radius-control)] bg-ivory-50 p-4 text-ink-700">All badges for this round have been claimed. Your profile above still counts.</p>
          ) : !connected || !address ? (
            <div className="mt-6">
              <p className="font-medium text-ink-900">Connect a Solana wallet to receive it</p>
              {installed.length ? (
                <div className="mt-3 flex flex-wrap gap-3">
                  {installed.map((w) => (
                    <Button
                      key={w.adapter.name}
                      variant="secondary"
                      disabled={connecting}
                      onClick={() => {
                        setPhase({ k: "idle" });
                        select(w.adapter.name as WalletName);
                        setWantConnect(true);
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={w.adapter.icon} alt="" width={20} height={20} className="rounded" /> {w.adapter.name}
                    </Button>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-ink-700">No Solana wallet found in this browser. Phantom, Solflare and Backpack all work.</p>
              )}
            </div>
          ) : (
            <div className="mt-6">
              <p className="text-[14px] text-ink-600">Badge will go to</p>
              <Address value={address} compact className="mt-1" />
              <p className="mt-4 max-w-[56ch] text-[15px] text-ink-700">
                Your wallet will ask you to <b className="font-medium text-ink-900">sign a message</b>. That only proves the wallet is yours: it is not a
                transaction and can&apos;t move funds. Practise the habit: read it before you sign.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Button size="lg" onClick={claim} disabled={phase.k === "signing" || phase.k === "minting" || !signMessage}>
                  {phase.k === "signing" ? "Waiting for your signature…" : phase.k === "minting" ? "Minting your badge…" : "Sign and claim"}
                </Button>
                <button onClick={() => disconnect()} className="min-h-11 px-2 text-[14px] text-ink-600 underline underline-offset-2">
                  Use a different wallet
                </button>
              </div>
              {!signMessage && <p className="mt-3 text-[14px] text-coral-700">This wallet can&apos;t sign messages. Try another.</p>}
            </div>
          )}

          {phase.k === "error" && <p className="mt-4 text-[15px] text-coral-700">{phase.msg}</p>}
        </div>
      </Panel>
    </section>
  );
}

function Claimed({ asset, cluster, already }: { asset: string; cluster: string; already: boolean }) {
  const href = `https://solscan.io/token/${asset}${cluster === "devnet" ? "?cluster=devnet" : ""}`;
  return (
    <div className="mt-6 animate-rise">
      <p className="font-medium text-forest-700">
        <CheckDraw />
        {already ? "This wallet already holds its badge." : "Your badge is in your wallet."}
      </p>
      <p className="mt-2 text-[14px] text-ink-600">Badge address</p>
      <Address value={asset} compact className="mt-1" />
      <a href={href} target="_blank" rel="noreferrer" className="mt-3 inline-block font-medium text-forest-700 underline decoration-sage-300 underline-offset-2">
        See it on Solscan
      </a>
    </div>
  );
}
