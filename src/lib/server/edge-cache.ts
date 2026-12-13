/**
 * Cache headers for data routes. Vercel's edge keeps a copy for `seconds` and may serve it
 * up to `staleSeconds` longer while it refetches, so visitors never wait for a cold build.
 * Browsers get no such leeway: they always revalidate, so nobody is shown an old copy
 * labelled "live" (and a new day's coins show up at once).
 */
export function edgeCache(seconds: number, staleSeconds: number): HeadersInit {
  return {
    "cache-control": "public, max-age=0, must-revalidate",
    "vercel-cdn-cache-control": `public, s-maxage=${seconds}, stale-while-revalidate=${staleSeconds}`,
  };
}
