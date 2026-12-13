import type { SendDeckData } from "@/app/api/send/deck/route";
import { lookAlikeAddress, randomAddress, rng } from "@/lib/base58";

export type FieldId = "to" | "amount" | "token";

export type Transfer = {
  id: string;
  title: string;
  /** What the learner knows: a message, a contact card, a request. */
  context: {
    kind: "message" | "contact" | "post";
    from: string;
    text: string;
    contact?: { name: string; address: string };
  };
  to: { address: string; label: string | null; origin: string };
  token: "SOL" | "USDC";
  amount: number;
  /** What the person asked for, when their message says it. */
  asked: number | null;
  /** The fields that are wrong. Empty means the transfer is fine and should be sent. */
  problems: FieldId[];
  /** Plain-language name of the mistake, for the outcome and the profile. */
  mistake: string | null;
};

export const FEE_SOL = 0.000005; // Solana base fee: 5,000 lamports per signature

/**
 * Four transfers, built fresh for each learner. Contacts are random practice
 * addresses; the token mint is a real one from Coingecko, so the address check
 * the learner runs is a real Solana lookup.
 */
export function buildTransfers(deck: SendDeckData, seed: number): Transfer[] {
  const r = rng(seed);
  const ada = randomAddress(r);
  const tunde = randomAddress(r);
  const poisoned = lookAlikeAddress(tunde, r);
  const mia = randomAddress(r);

  return [
    {
      id: "amount",
      title: "Pay Ada back for dinner",
      context: {
        kind: "message",
        from: "Ada",
        text: "Thanks for coming! Your share was 15 USDC. Send it whenever 🙂",
        contact: { name: "Ada", address: ada },
      },
      to: { address: ada, label: "Ada", origin: "Chosen from your contacts" },
      token: "USDC",
      amount: 150,
      asked: 15,
      problems: ["amount"],
      mistake: "An extra zero in the amount",
    },
    {
      id: "poisoned",
      title: "Send Tunde the SOL you owe",
      context: {
        kind: "contact",
        from: "Your contacts",
        text: "You've sent SOL to Tunde before. This time you copied his address from your recent activity, to save time.",
        contact: { name: "Tunde", address: tunde },
      },
      to: { address: poisoned, label: null, origin: "Pasted from your recent activity" },
      token: "SOL",
      amount: 0.6,
      asked: null,
      problems: ["to"],
      mistake: "A look-alike address planted in your history",
    },
    {
      id: "mint",
      title: `Buy ${deck.mint.symbol} the "easy way"`,
      context: {
        kind: "post",
        from: "A reply under a popular post",
        text: `Easiest way to buy ${deck.mint.symbol}: just send SOL straight to the ${deck.mint.symbol} address and the tokens arrive automatically. Address below 👇`,
      },
      to: { address: deck.mint.address, label: null, origin: "Copied from the post" },
      token: "SOL",
      amount: 0.5,
      asked: null,
      problems: ["to"],
      mistake: "Sending to a token's address instead of a person",
    },
    {
      id: "clean",
      title: "Send Mia her share of the gift",
      context: {
        kind: "message",
        from: "Mia",
        text: "Gift is bought! You owe me 0.2 SOL. Same address as always.",
        contact: { name: "Mia", address: mia },
      },
      to: { address: mia, label: "Mia", origin: "Chosen from your contacts" },
      token: "SOL",
      amount: 0.2,
      asked: 0.2,
      problems: [],
      mistake: null,
    },
  ];
}
