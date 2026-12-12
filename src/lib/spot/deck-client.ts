import type { SpotDeck } from "./types";

/** One request for today's cases, shared by everything on the page that needs them. */
let pending: Promise<SpotDeck> | null = null;

export function loadDeck(): Promise<SpotDeck> {
  pending ??= fetch("/api/spot/cases")
    .then((r) => (r.ok ? (r.json() as Promise<SpotDeck>) : Promise.reject(new Error("Cases unavailable"))))
    .catch((e) => {
      pending = null; // let a later visit try again
      throw e;
    });
  return pending;
}
