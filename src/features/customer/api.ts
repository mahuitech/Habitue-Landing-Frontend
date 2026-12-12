import type { RegistrationRequest } from "../membership/validation";

export class CustomerApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, code?: string) {
    super("Customer API request failed");
    this.status = status;
    this.code = code;
  }
}

export const anonymousSession = (error: unknown) =>
  error instanceof CustomerApiError && [401, 403, 404].includes(error.status);

export async function customerApi<T>(
  path: string,
  options: {
    body?: object; post?: boolean; key?: string; signal?: AbortSignal;
    businessSlug?: string; expectedStatus?: number;
  } = {},
): Promise<T> {
  const { businessSlug, expectedStatus } = options;
  const url = businessSlug ? `${path}?${new URLSearchParams({ businessSlug })}` : path;
  const method = options.post || options.body ? "POST" : "GET";
  const body = options.body ? JSON.stringify(options.body) : undefined;
  const headers = new Headers({ Accept: "application/json" });
  if (body !== undefined) headers.set("Content-Type", "application/json");
  if (options.key) headers.set("Idempotency-Key", options.key);

  async function refreshCsrf() {
    const { token } = await customerApi<{ token: string }>("/api/customer/csrf", { signal: options.signal });
    if (typeof token !== "string" || !token) throw new Error("Missing CSRF token");
    headers.set("X-CSRF-Token", token);
  }

  async function send() {
    const signal = AbortSignal.timeout(10000);
    const response = await fetch(url, {
      method,
      headers: new Headers(headers),
      body,
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
      signal: options.signal ? AbortSignal.any([options.signal, signal]) : signal,
    });
    if (!response.ok) {
      const error = await response.json().catch(() => null);
      throw new CustomerApiError(response.status, typeof error?.code === "string" ? error.code : undefined);
    }
    return response;
  }

  if (method === "POST") await refreshCsrf();
  const response = await send().catch(async error => {
    if (method !== "POST" || !(error instanceof CustomerApiError) ||
        error.status !== 403 || error.code !== "CSRF_INVALID") throw error;
    await refreshCsrf();
    return send();
  });
  if (expectedStatus !== undefined && response.status !== expectedStatus) {
    throw new Error("Unexpected customer API response");
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export function sessionFor(slug: string, signal?: AbortSignal) {
  return customerApi<{ authenticated: boolean; businessSlug: string }>("/api/customer/session", { businessSlug: slug, signal });
}

export function logoutFor(slug: string) {
  return customerApi<void>("/api/customer/logout", { businessSlug: slug, post: true });
}

export type RegistrationAttempt = {
  key: string;
  body: RegistrationRequest & { interactionId?: string };
};

export async function registerFor(slug: string, attempt: RegistrationAttempt) {
  const result = await customerApi<{ businessSlug: string; nextAction: string }>(
    `/api/public/businesses/${encodeURIComponent(slug)}/memberships`,
    { ...attempt, expectedStatus: 201 },
  );
  if (result?.nextAction !== "VIEW_MEMBERSHIP" || result.businessSlug !== slug) {
    throw new Error("Invalid membership registration response");
  }
}

export function operationKey(operation: string) {
  const storageKey = `habitue:operation:${operation}`;
  const existing = sessionStorage.getItem(storageKey);
  if (existing) return existing;
  const key = crypto.randomUUID();
  sessionStorage.setItem(storageKey, key);
  return key;
}

export function completeOperation(operation: string) {
  sessionStorage.removeItem(`habitue:operation:${operation}`);
}
