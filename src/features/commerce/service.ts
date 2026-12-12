import { cache } from "react";
import { notFound } from "next/navigation";
import { parseCommerce, type CommerceContext } from "./contracts";
import { demoCommerces } from "./fixtures";

export const getCommerce = cache(async (slug: string): Promise<CommerceContext> => {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80) notFound();
  const baseUrl = process.env.HABITUE_API_BASE_URL;
  if (!baseUrl) {
    if (process.env.HABITUE_DEMO_MODE !== "true") notFound();
    const commerce = Object.hasOwn(demoCommerces, slug) ? demoCommerces[slug] : undefined;
    if (!commerce) notFound();
    return { commerce, isPreview: true };
  }
  const origin = new URL(baseUrl);
  if (origin.pathname !== "/" || origin.search || origin.hash || origin.username || origin.password) {
    throw new Error("Configure HABITUE_API_BASE_URL as an origin");
  }
  if (origin.protocol !== "https:" && !(origin.protocol === "http:" &&
      process.env.NODE_ENV === "development" && ["localhost", "127.0.0.1"].includes(origin.hostname))) {
    throw new Error("The public API must use HTTPS");
  }
  const url = new URL(`/api/public/businesses/${encodeURIComponent(slug)}/landing`, origin);
  const response = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000) });
  if (response.status === 404 || response.status === 410) notFound();
  if (!response.ok) throw new Error("Public commerce configuration unavailable");
  return { commerce: parseCommerce(await response.json(), slug), isPreview: false };
});
