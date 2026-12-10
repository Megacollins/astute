// One-time setup: creates the "Astute Graduates" Metaplex Core collection,
// paid by the badge wallet, and saves its address to .env.local.
// Usage: node --env-file=.env.local scripts/create-collection.mjs devnet|mainnet <siteUrl>
import { readFileSync, writeFileSync } from "node:fs";
import { createCollection, fetchCollection, mplCore } from "@metaplex-foundation/mpl-core";
import { generateSigner, keypairIdentity } from "@metaplex-foundation/umi";
import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";
import bs58 from "bs58";

const cluster = process.argv[2];
const site = (process.argv[3] || "").replace(/\/$/, "");
if (!["devnet", "mainnet"].includes(cluster)) throw new Error("First argument must be devnet or mainnet");
if (cluster === "mainnet" && !/^https:\/\//.test(site)) throw new Error("Mainnet needs the deployed https site URL as the second argument");

const envKey = cluster === "devnet" ? "BADGE_COLLECTION_DEVNET" : "BADGE_COLLECTION";
if (process.env[envKey]) {
  console.log(`${envKey} already set: ${process.env[envKey]}`);
  process.exit(0);
}

const rpc = cluster === "devnet" ? "https://api.devnet.solana.com" : process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
const umi = createUmi(rpc, "confirmed").use(mplCore());
umi.use(keypairIdentity(umi.eddsa.createKeypairFromSecretKey(bs58.decode(process.env.BADGE_AUTHORITY_SECRET))));

const bal = await umi.rpc.getBalance(umi.identity.publicKey);
console.log(`Badge wallet ${umi.identity.publicKey} has ${Number(bal.basisPoints) / 1e9} SOL on ${cluster}`);
if (Number(bal.basisPoints) < 3_000_000) throw new Error("Not enough SOL to create the collection (needs ~0.003)");

const collection = generateSigner(umi);
const uri = `${site || "http://localhost:3420"}/api/badge/metadata?kind=collection`;
await createCollection(umi, { collection, name: "Astute Graduates", uri }).sendAndConfirm(umi);
const fetched = await fetchCollection(umi, collection.publicKey);
console.log(`Created collection ${fetched.publicKey} (${fetched.name})`);

const env = readFileSync(".env.local", "utf8");
writeFileSync(".env.local", `${env.trimEnd()}\n${envKey}=${collection.publicKey}\n`);
console.log(`Saved ${envKey} to .env.local`);
