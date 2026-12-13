// Saves the current live data as dated fallbacks, shown in the UI as
// "Recent example from <date>" when live calls fail.
// Usage: node scripts/snapshot.mjs [baseUrl]   (dev server must be running with a key)
import { writeFileSync } from "node:fs";
const base = process.argv[2] || "http://localhost:3420";

// Every coin that can be built right now, so the fallback can still rotate by day.
const deck = await fetch(`${base}/api/spot/cases?all=1`).then((r) => r.json());
if (deck.source !== "live" || !deck.cases?.length) throw new Error("Deck is not live; refusing to overwrite the snapshot.");
// Send Safely reads the Bonk case from this file, and the rotation needs a payment case.
if (!deck.cases.some((c) => c.coinId === "bonk")) throw new Error("No Bonk case; refusing to overwrite the snapshot.");
if (!deck.cases.some((c) => c.scenario.consequence.kind === "receive")) throw new Error("No receive case; refusing to overwrite the snapshot.");
writeFileSync("src/data/snapshots/spot-deck.json", JSON.stringify({ ...deck, source: "snapshot" }, null, 2));
console.log(`spot-deck.json: ${deck.cases.length} cases from ${deck.asOf}`);

const prices = await fetch(`${base}/api/prices`).then((r) => r.json());
if (prices.source === "live") {
  writeFileSync("src/data/snapshots/prices.json", JSON.stringify({ capturedAt: prices.asOf, endpoint: "/simple/price", response: prices.prices }, null, 2));
  console.log(`prices.json from ${prices.asOf}`);
}

const pair = await fetch(`${base}/api/swap/pair`).then((r) => r.json());
if (pair.source === "live") {
  const rest = { deep: pair.deep, thin: pair.thin, asOf: pair.asOf };
  writeFileSync("src/data/snapshots/swap-pair.json", JSON.stringify(rest, null, 2));
  console.log(`swap-pair.json: ${pair.deep.symbol} vs ${pair.thin.symbol} from ${pair.asOf}`);
}
