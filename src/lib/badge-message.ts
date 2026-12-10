/** The exact text a learner signs to claim their badge. Shared by client and server. */
export function badgeMessage(wallet: string, nonce: string, issuedAt: string) {
  return [
    "Astute graduation badge",
    "",
    "I'm claiming my Astute graduation badge for this wallet:",
    wallet,
    "",
    "This is a message, not a transaction. Signing it cannot move any funds.",
    "",
    `Nonce: ${nonce}`,
    `Issued: ${issuedAt}`,
  ].join("\n");
}

export function parseBadgeMessage(text: string) {
  const lines = text.split("\n");
  const wallet = lines[3];
  const nonce = lines.find((l) => l.startsWith("Nonce: "))?.slice(7);
  const issuedAt = lines.find((l) => l.startsWith("Issued: "))?.slice(8);
  if (!wallet || !nonce || !issuedAt) return null;
  if (badgeMessage(wallet, nonce, issuedAt) !== text) return null;
  return { wallet, nonce, issuedAt };
}
