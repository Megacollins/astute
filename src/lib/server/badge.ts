import "server-only";
import { create, fetchAssetsByOwner, fetchCollection, mplCore } from "@metaplex-foundation/mpl-core";
import { generateSigner, keypairIdentity, publicKey } from "@metaplex-foundation/umi";
import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";
import { ed25519 } from "@noble/curves/ed25519.js";
import bs58 from "bs58";
import { parseBadgeMessage } from "@/lib/badge-message";
import { getRecord, lock, saveRecord, unlock, type BadgeRecord } from "./badge-store";

export const CLUSTER = process.env.BADGE_CLUSTER === "devnet" ? "devnet" : "mainnet";
const RPC =
  CLUSTER === "devnet"
    ? process.env.SOLANA_DEVNET_RPC_URL || "https://api.devnet.solana.com"
    : process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
const SECRET = process.env.BADGE_AUTHORITY_SECRET;
const COLLECTION = CLUSTER === "devnet" ? process.env.BADGE_COLLECTION_DEVNET : process.env.BADGE_COLLECTION;
const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
/** Hard cap on badges, on top of the minting wallet only holding a fixed amount. */
const MAX_MINTS = Number(process.env.BADGE_MAX_MINTS || 60);
/** Keep enough for one more badge (~0.004 SOL) plus fees. */
const MIN_BALANCE_LAMPORTS = 6_000_000;

export class ClaimError extends Error {
  constructor(public code: string, message: string, public status = 400) {
    super(message);
  }
}

function umi() {
  if (!SECRET) throw new ClaimError("not_configured", "The badge wallet is not configured.", 503);
  const u = createUmi(RPC, "confirmed").use(mplCore());
  const kp = u.eddsa.createKeypairFromSecretKey(bs58.decode(SECRET));
  return u.use(keypairIdentity(kp));
}

export function badgeConfig() {
  const siteOk = /^https:\/\//.test(SITE) && !/localhost|127\.0\.0\.1/.test(SITE);
  return {
    cluster: CLUSTER,
    configured: Boolean(SECRET && COLLECTION && (siteOk || CLUSTER === "devnet")),
    collection: COLLECTION ?? null,
    authority: SECRET ? bs58.encode(bs58.decode(SECRET).slice(32)) : null,
    site: SITE || null,
    maxMints: MAX_MINTS,
  };
}

export function verifySignedClaim(wallet: string, message: string, signatureB58: string) {
  const parsed = parseBadgeMessage(message);
  if (!parsed || parsed.wallet !== wallet) throw new ClaimError("bad_message", "That message doesn't match this wallet.");
  const age = Date.now() - Date.parse(parsed.issuedAt);
  if (!(age >= -60_000 && age < 10 * 60_000)) throw new ClaimError("expired", "That signature has expired. Please sign again.");
  let ok = false;
  try {
    ok = ed25519.verify(bs58.decode(signatureB58), new TextEncoder().encode(message), bs58.decode(wallet));
  } catch {
    ok = false;
  }
  if (!ok) throw new ClaimError("bad_signature", "The signature didn't verify for this wallet.");
}

/** The chain is the source of truth: does this wallet already own a badge from our collection? */
export async function findBadgeOnChain(wallet: string): Promise<string | null> {
  if (!COLLECTION) return null;
  const assets = await fetchAssetsByOwner(umi(), wallet, { skipDerivePlugins: true });
  const mine = assets.find((a) => a.updateAuthority.type === "Collection" && a.updateAuthority.address?.toString() === COLLECTION);
  return mine ? mine.publicKey.toString() : null;
}

/** Badges minted so far, read from the collection account. */
export async function mintedOnChain(): Promise<number> {
  if (!COLLECTION) return 0;
  return (await fetchCollection(umi(), publicKey(COLLECTION))).numMinted;
}

export async function claimBadge(wallet: string, metadataUri: string): Promise<BadgeRecord & { already?: boolean }> {
  const cfg = badgeConfig();
  if (!cfg.configured) throw new ClaimError("not_configured", "Badge claiming isn't switched on yet.", 503);

  const existing = await getRecord(wallet);
  if (existing) return { ...existing, already: true };
  if (!(await lock(wallet))) throw new ClaimError("in_progress", "A claim for this wallet is already in progress.", 409);

  try {
    const onChain = await findBadgeOnChain(wallet);
    if (onChain) return { wallet, asset: onChain, signature: "", cluster: CLUSTER, at: new Date().toISOString(), already: true };
    const u = umi();
    const balance = await u.rpc.getBalance(u.identity.publicKey);
    if (Number(balance.basisPoints) < MIN_BALANCE_LAMPORTS)
      throw new ClaimError("out_of_funds", "The badge fund has run out for now.", 409);

    const collection = await fetchCollection(u, publicKey(COLLECTION!));
    if (collection.numMinted >= MAX_MINTS) throw new ClaimError("cap_reached", "All graduation badges for this round have been claimed.", 409);
    const asset = generateSigner(u);
    const res = await create(u, {
      asset,
      collection,
      owner: publicKey(wallet),
      name: "Astute Graduate",
      uri: metadataUri,
      plugins: [
        // Non-transferable: frozen forever, and nobody holds the power to unfreeze it.
        { type: "PermanentFreezeDelegate", frozen: true, authority: { type: "None" } },
      ],
    }).sendAndConfirm(u, { confirm: { commitment: "confirmed" } });

    const record: BadgeRecord = {
      wallet,
      asset: asset.publicKey.toString(),
      signature: bs58.encode(res.signature),
      cluster: CLUSTER,
      at: new Date().toISOString(),
    };
    await saveRecord(record);
    return record;
  } finally {
    await unlock(wallet);
  }
}
