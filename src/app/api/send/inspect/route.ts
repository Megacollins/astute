import { connection, type NextRequest } from "next/server";
import { classifyAddress, isBase58Address, type AccountKind } from "@/lib/server/solana";
import { getTokenInfo } from "@/lib/server/coingecko";

export type InspectResult = {
  address: string;
  kind: AccountKind;
  /** Present when the address is a token mint Coingecko knows. */
  token: { name: string; symbol: string; imageUrl: string | null } | null;
  asOf: string;
};

/**
 * What is this address, really? A live Solana account lookup, plus the token's
 * name from Coingecko when the address turns out to be a token mint.
 */
export async function GET(req: NextRequest) {
  await connection();
  const address = req.nextUrl.searchParams.get("address") ?? "";
  if (!isBase58Address(address)) return Response.json({ error: "That doesn't look like a Solana address." }, { status: 400 });

  try {
    const { kind } = (await classifyAddress(address)).value;
    let token: InspectResult["token"] = null;
    if (kind === "token-mint") {
      try {
        const a = (await getTokenInfo(address)).value.data.attributes;
        token = { name: a.name, symbol: a.symbol, imageUrl: a.image_url ?? null };
      } catch {
        /* unknown to Coingecko: still a mint */
      }
    }
    const body: InspectResult = { address, kind, token, asOf: new Date().toISOString() };
    return Response.json(body);
  } catch {
    return Response.json({ error: "Solana lookup failed. Try again in a moment." }, { status: 502 });
  }
}
