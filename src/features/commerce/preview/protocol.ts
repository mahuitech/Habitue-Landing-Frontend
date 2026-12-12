import { isCommerceProgram, type Commerce } from "../contracts";

export const PREVIEW_VERSION = 1;
export const PREVIEW_READY = "habitue:welcome-preview:ready";
export const PREVIEW_UPDATE = "habitue:welcome-preview:update";

export type PreviewScenario = "STANDARD" | "NFC_REVIEW";
type PreviewImage = string | Blob | null;

export type PreviewSnapshot = Pick<Commerce, "name" | "welcomeTitle" | "description" | "primaryColor" | "priority"> & {
  logo: PreviewImage;
  heroImage: PreviewImage;
  scenario: PreviewScenario;
  program?: Commerce["program"];
};

const imageTypes = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"]);
const maxImageBytes = 10 * 1024 * 1024;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isText(value: unknown, limit: number): value is string {
  return typeof value === "string" && value.length <= limit;
}

function isPreviewImage(value: unknown): value is PreviewImage {
  if (value === null) return true;
  if (value instanceof Blob) {
    return imageTypes.has(value.type) && value.size > 0 && value.size <= maxImageBytes;
  }
  if (typeof value !== "string" || value.length > 4096 || !value.startsWith("https://") ||
    /[\s\u0000-\u001f\u007f\\]/.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function readPreviewUpdate(data: unknown): PreviewSnapshot | null {
  if (!isRecord(data) || data.type !== PREVIEW_UPDATE || data.version !== PREVIEW_VERSION) return null;

  const { payload } = data;
  if (!isRecord(payload)) return null;

  const { name, welcomeTitle, description, logo, heroImage, primaryColor, priority, scenario, program } = payload;
  if (!isText(name, 200) || !isText(welcomeTitle, 300) || !isText(description, 3000) ||
    !isPreviewImage(logo) || !isPreviewImage(heroImage) ||
    typeof primaryColor !== "string" || primaryColor.length !== 7 || !/^#[0-9a-f]{6}$/i.test(primaryColor) ||
    (priority !== "JOIN_CLUB" && priority !== "LEAVE_REVIEW") ||
    (scenario !== "STANDARD" && scenario !== "NFC_REVIEW") ||
    (program != null && (!isCommerceProgram(program) || program.rewardDescription.length > 3000))) return null;

  return { name, welcomeTitle, description, logo, heroImage, primaryColor, priority, scenario, program: program ?? null };
}
