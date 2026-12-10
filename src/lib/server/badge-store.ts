import "server-only";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * One record per wallet. Uses Upstash Redis over REST in production (Vercel's
 * Upstash integration sets KV_REST_API_URL / KV_REST_API_TOKEN). Locally, with
 * no Redis configured, falls back to a git-ignored JSON file. On Vercel without
 * Redis, there is no store: the one-per-wallet check and the cap are read from
 * the chain instead.
 */
export type BadgeRecord = { wallet: string; asset: string; signature: string; cluster: string; at: string };

const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const CLUSTER = process.env.BADGE_CLUSTER === "devnet" ? "devnet" : "mainnet";
const P = `astute:badge:${CLUSTER}:`;

async function redis<T>(...cmd: (string | number)[]): Promise<T> {
  const res = await fetch(URL_!, {
    method: "POST",
    headers: { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" },
    body: JSON.stringify(cmd),
    cache: "no-store",
  });
  const j = (await res.json()) as { result?: T; error?: string };
  if (j.error) throw new Error(j.error);
  return j.result as T;
}

const FILE = path.join(process.cwd(), ".data", `badges-${CLUSTER}.json`);
type FileDb = { records: Record<string, BadgeRecord>; locks: Record<string, number> };
const readFile = (): FileDb => (existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : { records: {}, locks: {} });
const writeFile_ = (db: FileDb) => {
  mkdirSync(path.dirname(FILE), { recursive: true });
  writeFileSync(FILE, JSON.stringify(db, null, 2));
};

/** "none" on Vercel without Redis: the chain itself is then the record (see badge.ts). */
export const storeKind = URL_ && TOKEN ? "redis" : process.env.VERCEL ? "none" : "file";
const memLocks = new Map<string, number>();

export async function getRecord(wallet: string): Promise<BadgeRecord | null> {
  if (storeKind === "redis") {
    const v = await redis<string | null>("GET", P + wallet);
    return v ? (JSON.parse(v) as BadgeRecord) : null;
  }
  if (storeKind === "file") return readFile().records[wallet] ?? null;
  return null;
}

/** Takes a short lock so two simultaneous claims for one wallet can't both mint. */
export async function lock(wallet: string): Promise<boolean> {
  if (storeKind === "redis") return (await redis<string | null>("SET", P + "lock:" + wallet, "1", "NX", "EX", 120)) === "OK";
  if (storeKind === "file") {
    const db = readFile();
    if (db.locks[wallet] && db.locks[wallet] > Date.now()) return false;
    db.locks[wallet] = Date.now() + 120_000;
    writeFile_(db);
    return true;
  }
  const until = memLocks.get(wallet);
  if (until && until > Date.now()) return false;
  memLocks.set(wallet, Date.now() + 120_000);
  return true;
}

export async function unlock(wallet: string) {
  if (storeKind === "redis") await redis("DEL", P + "lock:" + wallet);
  else if (storeKind === "file") {
    const db = readFile();
    delete db.locks[wallet];
    writeFile_(db);
  } else memLocks.delete(wallet);
}

export async function saveRecord(r: BadgeRecord) {
  if (storeKind === "redis") {
    await redis("SET", P + r.wallet, JSON.stringify(r));
  } else if (storeKind === "file") {
    const db = readFile();
    db.records[r.wallet] = r;
    writeFile_(db);
  }
}
