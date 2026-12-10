const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const B58 = BigInt(58);

export function encodeBigInt(n: bigint): string {
  let out = "";
  while (n > BigInt(0)) {
    out = ALPHABET[Number(n % B58)] + out;
    n /= B58;
  }
  return out || "1";
}

export function decodeBigInt(s: string): bigint {
  let n = BigInt(0);
  for (const ch of s) {
    const i = ALPHABET.indexOf(ch);
    if (i < 0) throw new Error("Invalid base58");
    n = n * B58 + BigInt(i);
  }
  return n;
}

/** Seeded PRNG (mulberry32) so a session's addresses stay stable across reloads. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MAX = (BigInt(1) << BigInt(256)) - BigInt(1);

/** A random 32-byte public-key-shaped address (top byte non-zero, so 43–44 chars). */
export function randomAddress(rand: () => number) {
  let n = BigInt(Math.floor(rand() * 200) + 40);
  for (let i = 1; i < 32; i++) n = (n << BigInt(8)) | BigInt(Math.floor(rand() * 256));
  return encodeBigInt(n);
}

/**
 * Address poisoning, for teaching: an address with the same first four and last
 * four characters as `target`, but different in the middle. Adding a multiple of
 * 58^4 leaves the last four digits untouched; keeping it small leaves the first four.
 */
export function lookAlikeAddress(target: string, rand: () => number) {
  const n = decodeBigInt(target);
  const L = target.length;
  const step = B58 ** BigInt(4);
  for (let attempt = 0; attempt < 200; attempt++) {
    // a multiplier spanning the middle digits: between 58^(L-14) and 58^(L-9)
    let r = BigInt(1);
    const digits = L - 14 + Math.floor(rand() * 5);
    for (let i = 0; i < digits; i++) r = r * B58 + BigInt(Math.floor(rand() * 58));
    const sign = rand() < 0.5 ? BigInt(-1) : BigInt(1);
    const p = n + sign * r * step;
    if (p <= BigInt(0) || p > MAX) continue;
    const s = encodeBigInt(p);
    if (s.length === L && s.slice(0, 4) === target.slice(0, 4) && s.slice(-4) === target.slice(-4) && s !== target) return s;
  }
  throw new Error("Could not build a look-alike");
}
