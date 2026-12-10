// Creates the app's badge-minting wallet and stores its secret in .env.local.
// The secret is never printed. Only the public address is shown, so it can be funded.
// Usage: node scripts/create-badge-wallet.mjs
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { Keypair } from "@solana/web3.js";
import bs58 from "bs58";

const path = ".env.local";
const env = existsSync(path) ? readFileSync(path, "utf8") : "";
const existing = env.match(/^BADGE_AUTHORITY_SECRET=(.+)$/m);

if (existing && existing[1].trim()) {
  const kp = Keypair.fromSecretKey(bs58.decode(existing[1].trim()));
  console.log("Badge wallet already exists:", kp.publicKey.toBase58());
  process.exit(0);
}

const kp = Keypair.generate();
const line = `BADGE_AUTHORITY_SECRET=${bs58.encode(kp.secretKey)}`;
const next = env.match(/^BADGE_AUTHORITY_SECRET=.*$/m)
  ? env.replace(/^BADGE_AUTHORITY_SECRET=.*$/m, line)
  : `${env.trimEnd()}\n\n# Badge minting wallet (mainnet). Never commit. Fund with a small, fixed amount.\n${line}\n`;
writeFileSync(path, next);
console.log("Created badge wallet:", kp.publicKey.toBase58());
