import { connection, type NextRequest } from "next/server";
import { cached } from "@/lib/server/cache";
import { CALLS, type CallResult } from "@/lib/under-the-hood";

const KEY = process.env.COINGECKO_API_KEY;
const BASE =
  process.env.COINGECKO_API_BASE || "https://pro-api.coingecko.com/api/v3";

const VALID = {
  none: () => true,
  coin: (s: string) => /^[a-z0-9-]{1,80}$/.test(s),
  token: (s: string) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s),
  query: (s: string) => /^[\p{L}\p{N} $._-]{1,40}$/u.test(s),
};

/**
 * Runs one of Astute's Coingecko calls live and returns the raw response.
 * Only the listed calls can run, inputs are validated, and identical calls are
 * shared for 15 seconds so the page can't be used to burn the key's quota.
 */
export async function GET(req: NextRequest) {
  await connection();
  const id = req.nextUrl.searchParams.get("call");
  const def = CALLS.find((c) => c.id === id);
  if (!def) return Response.json({ error: "Unknown call" }, { status: 400 });
  const input =
    (req.nextUrl.searchParams.get("input") ?? def.defaultInput).trim() ||
    def.defaultInput;
  if (!VALID[def.input](input))
    return Response.json(
      { error: "That input isn't valid for this call." },
      { status: 400 },
    );
  if (!KEY)
    return Response.json(
      { error: "The Coingecko key isn't configured on this server." },
      { status: 503 },
    );

  const path = def.template.replace("{x}", encodeURIComponent(input));
  try {
    const r = await cached<CallResult>(`uth:${path}`, 15_000, async () => {
      const t0 = performance.now();
      const res = await fetch(BASE + path, {
        headers: { accept: "application/json", "x-cg-pro-api-key": KEY },
        cache: "no-store",
        signal: AbortSignal.timeout(12_000),
      });
      const text = await res.text();
      let body: unknown;
      try {
        body = JSON.parse(text);
      } catch {
        body = text.slice(0, 2000);
      }
      return {
        id: def.id,
        path,
        status: res.status,
        ms: Math.round(performance.now() - t0),
        at: new Date().toISOString(),
        bytes: text.length,
        body,
      };
    });
    return Response.json({
      ...r.value,
      reused: Date.now() - r.storedAt > 1_000,
    });
  } catch {
    return Response.json(
      { error: "Coingecko couldn't be reached just now. Try again in a moment." },
      { status: 504 },
    );
  }
}
