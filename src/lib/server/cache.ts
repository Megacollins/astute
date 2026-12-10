import "server-only";

type Entry = { value: unknown; expires: number; storedAt: number };

const store = new Map<string, Entry>();
const inflight = new Map<string, Promise<unknown>>();
const MAX_ENTRIES = 500;

export type Cached<T> = { value: T; storedAt: number; fresh: boolean };

/**
 * Memory cache with TTL and in-flight de-duplication: concurrent requests for
 * the same key share one upstream call. On upstream failure, a stale value is
 * returned (marked fresh: false) if one exists, otherwise the error is thrown.
 */
export async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<Cached<T>> {
  const now = Date.now();
  const hit = store.get(key);
  if (hit && hit.expires > now) return { value: hit.value as T, storedAt: hit.storedAt, fresh: true };

  let p = inflight.get(key) as Promise<T> | undefined;
  if (!p) {
    p = load().finally(() => inflight.delete(key));
    inflight.set(key, p);
  }
  try {
    const value = await p;
    if (store.size >= MAX_ENTRIES) store.delete(store.keys().next().value as string);
    store.set(key, { value, expires: Date.now() + ttlMs, storedAt: Date.now() });
    return { value, storedAt: Date.now(), fresh: true };
  } catch (err) {
    if (hit) return { value: hit.value as T, storedAt: hit.storedAt, fresh: false };
    throw err;
  }
}

export const TTL = {
  price: 60_000,
  pools: 10 * 60_000,
  tokenInfo: 30 * 60_000,
  coin: 24 * 60 * 60_000,
  quote: 60_000,
  account: 60 * 60_000,
} as const;
