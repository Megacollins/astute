import type { NextRequest } from "next/server";

/** Off-chain metadata (Metaplex JSON standard) for the badge asset and its collection. */
export function GET(req: NextRequest) {
  const site = (process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin).replace(/\/$/, "");
  const isCollection = req.nextUrl.searchParams.get("kind") === "collection";
  const image = `${site}/api/badge/image`;
  return Response.json(
    {
      name: isCollection ? "Astute Graduates" : "Astute Graduate",
      symbol: "ASTUTE",
      description: isCollection
        ? "Graduation badges from Astute, a practice ground for using crypto safely."
        : "Awarded for completing Astute's three safety missions: Spot the Fake, Swap Smart and Send Safely. Non-transferable.",
      image,
      external_url: site,
      attributes: isCollection
        ? []
        : [
            { trait_type: "Missions", value: "Spot the Fake · Swap Smart · Send Safely" },
            { trait_type: "Transferable", value: "No" },
          ],
      properties: { category: "image", files: [{ uri: image, type: "image/png" }] },
    },
    { headers: { "cache-control": "public, max-age=3600" } },
  );
}
