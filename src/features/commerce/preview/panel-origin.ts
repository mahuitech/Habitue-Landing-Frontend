export function getPanelOrigin(value: string | undefined): string | null {
  if (!value) return null;

  try {
    const url = new URL(value);
    if (value !== url.origin && value !== `${url.origin}/`) return null;

    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (url.protocol === "http:" && loopback) return url.origin;
    if (url.protocol === "https:" && (/^[a-z0-9.-]+$/.test(url.hostname) || loopback)) return url.origin;
  } catch {
    return null;
  }
  return null;
}
