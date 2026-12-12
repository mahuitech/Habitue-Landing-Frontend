type PendingAttempt = { key: string; body: object };

export function loadPendingAttempt<T extends PendingAttempt>(storageKey: string): T | null {
  try {
    const attempt = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
    return typeof attempt?.key === "string" && attempt.key && attempt.body && typeof attempt.body === "object"
      ? attempt : null;
  } catch {
    return null;
  }
}

export function savePendingAttempt(storageKey: string, attempt: PendingAttempt | null) {
  try {
    if (attempt) sessionStorage.setItem(storageKey, JSON.stringify(attempt));
    else sessionStorage.removeItem(storageKey);
  } catch {
    // The current screen can still offer a retry when browser storage is unavailable.
  }
}
