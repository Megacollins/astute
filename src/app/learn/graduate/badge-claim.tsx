"use client";

import { WalletReadyState, type WalletName } from "@solana/wallet-adapter-base";
import { WalletProvider, useWallet } from "@solana/wallet-adapter-react";
import bs58 from "bs58";
import { useEffect, useState } from "react";
import type { ClaimResponse } from "@/app/api/badge/claim/route";
import type { BadgeStatus } from "@/app/api/badge/status/route";
import { Unfold } from "@/components/motion";
import { Address, Button, CheckDraw, Panel, Skeleton, cx } from "@/components/ui";
import { badgeMessage } from "@/lib/badge-message";

export function BadgeClaim() {
  // No adapters listed: wallets that follow the Wallet Standard register themselves.
  return (
    <WalletProvider wallets={[]} autoConnect={false}>
      <BadgeClaimInner />
    </WalletProvider>
  );
}

type Phase =
  | { k: "idle" }
  | { k: "signing" }
  | { k: "minting" }
  | { k: "done"; r: Extract<ClaimResponse, { ok: true }> }
  | { k: "error"; msg: string };

function BadgeClaimInner() {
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
    <section className="mt-16 animate-rise [animation-delay:2400ms]" aria-label="Graduation badge">
      <Panel tone="sage" className="grid gap-8 p-6 sm:grid-cols-[220px_1fr] sm:p-8">
        <div className="relative w-full max-w-[220px] self-start">
          {/* Opens once the three skills above have lit up and the journey is summed up */}
          <Unfold delay={2.7}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/api/badge/image"
              alt="Astute Graduate badge"
              width={220}
              height={220}
              className={cx("h-auto w-full rounded-full", phase.k === "done" && "animate-halo")}
            />
          </Unfold>
          <svg viewBox="0 0 100 100" aria-hidden className="pointer-events-none absolute -inset-2 size-[calc(100%+16px)] -rotate-90 text-forest-700/50">
            <circle cx="50" cy="50" r="49" fill="none" stroke="currentColor" strokeWidth="0.6" pathLength={1} strokeDasharray={1} className="animate-ring [animation-delay:3.1s]" />
          </svg>
        </div>
        <div className="animate-fade [animation-delay:3.2s]">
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
                <p className="mt-2 text-ink-700">No Solana wallet found in this browser. Install any Solana wallet extension, then reload this page.</p>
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
