import { connection } from "next/server";
import { getSimplePrice, type SimplePrice } from "@/lib/server/coingecko";
import { CURRENCIES } from "@/lib/format";
import pricesSnapshot from "@/data/snapshots/prices.json";
import { edgeCache } from "@/lib/server/edge-cache";

export type PricesResponse = {
  prices: SimplePrice;
  asOf: string;
  source: "live" | "snapshot";
};

export async function GET() {
  await connection();
  const vs = CURRENCIES.map((c) => c.code);
  try {
    const r = await getSimplePrice(["solana", "usd-coin"], vs);
    const body: PricesResponse = { prices: r.value, asOf: new Date(r.storedAt).toISOString(), source: "live" };
    return Response.json(body, { headers: edgeCache(30, 60) });
  } catch {
    const body: PricesResponse = {
      prices: pricesSnapshot.response as SimplePrice,
      asOf: pricesSnapshot.capturedAt,
      source: "snapshot",
    };
    return Response.json(body);
  }
}
