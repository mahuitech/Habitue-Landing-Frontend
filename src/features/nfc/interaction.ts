export type NfcInteraction = {
  id: string;
  businessSlug: string;
  location: { id: string; name: string };
  expiresAt: string;
  serverTime: string;
  visitStatus: string;
  reviewEligible: boolean;
};

export function saveInteraction(interaction: NfcInteraction) {
  const remaining = Date.parse(interaction.expiresAt) - Date.parse(interaction.serverTime);
  if (typeof interaction.id !== "string" || !interaction.id ||
      typeof interaction.businessSlug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(interaction.businessSlug) ||
      typeof interaction.location?.name !== "string" || !Number.isFinite(remaining)) {
    throw new Error("Invalid NFC interaction");
  }
  if (remaining <= 0) throw new Error("Expired NFC interaction");
  sessionStorage.setItem(`habitue:nfc:${interaction.businessSlug}`, JSON.stringify({
    ...interaction, validUntil: Date.now() + remaining,
  }));
}

export function currentInteraction(slug: string): (NfcInteraction & { validUntil: number }) | null {
  const key = `habitue:nfc:${slug}`;
  try {
    const interaction = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (interaction?.businessSlug === slug && interaction.validUntil > Date.now()) return interaction;
    sessionStorage.removeItem(key);
  } catch {
    return null;
  }
  return null;
}
