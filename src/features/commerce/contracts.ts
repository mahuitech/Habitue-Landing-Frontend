export type Commerce = {
  slug: string;
  name: string;
  logoUrl: string | null;
  heroImageUrl: string | null;
  primaryColor: string;
  priority: "JOIN_CLUB" | "LEAVE_REVIEW";
  welcomeTitle: string;
  description: string;
  program: { visitsRequired: number; welcomeStamps: number; rewardDescription: string } | null;
  legal: { privacyUrl: string; termsUrl: string; termsVersion: string; marketingVersion: string };
};

export type CommerceContext = { commerce: Commerce; isPreview: boolean };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function text(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}
export function isPublicUrl(value: unknown): value is string {
  if (!text(value)) return false;
  try { return new URL(value).protocol === "https:"; } catch { return false; }
}

export function isCommerceProgram(value: unknown): value is NonNullable<Commerce["program"]> {
  return isRecord(value) && typeof value.visitsRequired === "number" &&
    Number.isInteger(value.visitsRequired) && value.visitsRequired >= 1 && value.visitsRequired <= 1000 &&
    typeof value.welcomeStamps === "number" && Number.isInteger(value.welcomeStamps) &&
    value.welcomeStamps >= 0 && value.welcomeStamps < value.visitsRequired && text(value.rewardDescription);
}

export function parseCommerce(value: unknown, expectedSlug: string): Commerce {
  if (!isRecord(value) || value.slug !== expectedSlug || !text(value.name) ||
    !text(value.welcomeTitle) || !text(value.description) ||
    typeof value.primaryColor !== "string" || !/^#[0-9a-f]{6}$/i.test(value.primaryColor) ||
    (value.priority !== undefined && value.priority !== "JOIN_CLUB" && value.priority !== "LEAVE_REVIEW") ||
    !(value.logoUrl === null || isPublicUrl(value.logoUrl)) ||
    !(value.heroImageUrl === null || isPublicUrl(value.heroImageUrl)) ||
    !isRecord(value.legal) || !isPublicUrl(value.legal.privacyUrl) ||
    !isPublicUrl(value.legal.termsUrl) || !text(value.legal.termsVersion) || !text(value.legal.marketingVersion)) {
    throw new Error("Invalid public commerce configuration");
  }
  if (value.program !== null && !isCommerceProgram(value.program)) {
    throw new Error("Invalid public loyalty program");
  }
  return { ...value, priority: value.priority ?? "JOIN_CLUB" } as Commerce;
}
