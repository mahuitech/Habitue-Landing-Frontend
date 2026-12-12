import test from "node:test";
import assert from "node:assert/strict";
import { customerApi, CustomerApiError, logoutFor, registerFor, sessionFor } from "../src/features/customer/api.ts";
import { loadPendingAttempt, savePendingAttempt } from "../src/features/customer/pending-attempt.ts";

test("obtains CSRF before writing and sends the cookie and operation key on the same origin", async (t) => {
  const mockFetch = t.mock.method(globalThis, "fetch", async (path, options) => {
    assert.equal(options.credentials, "same-origin");
    assert.equal(options.redirect, "error");
    assert.equal(options.cache, "no-store");

    if (path === "/api/customer/csrf") {
      assert.equal(options.method, "GET");
      return Response.json({ token: "csrf-token" });
    }

    assert.equal(path, "/api/public/nfc-interactions");
    assert.equal(options.method, "POST");
    assert.equal(options.headers.get("X-CSRF-Token"), "csrf-token");
    assert.equal(options.headers.get("Idempotency-Key"), "same-operation");
    assert.deepEqual(JSON.parse(options.body), { token: "opaque-token" });
    return Response.json({ id: "tap-1" }, { status: 201 });
  });

  const interaction = await customerApi("/api/public/nfc-interactions", {
    body: { token: "opaque-token" },
    key: "same-operation",
  });

  assert.equal(mockFetch.mock.callCount(), 2);
  assert.equal(mockFetch.mock.calls[0].arguments[0], "/api/customer/csrf");
  assert.deepEqual(interaction, { id: "tap-1" });
});

test("does not send a write when the CSRF endpoint fails", async (t) => {
  const mockFetch = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ code: "TEMPORARILY_UNAVAILABLE" }, { status: 503 }),
  );

  await assert.rejects(customerApi("/api/customer/logout", { post: true }), error =>
    error instanceof CustomerApiError && error.status === 503 && error.code === "TEMPORARILY_UNAVAILABLE",
  );
  assert.equal(mockFetch.mock.callCount(), 1);
});

test("renewing an invalid CSRF token preserves the review request and idempotency key", async (t) => {
  let tokens = 0;
  const posts = [];
  t.mock.method(globalThis, "fetch", async (path, options) => {
    if (path === "/api/customer/csrf") return Response.json({ token: `token-${++tokens}` });
    assert.equal(options.method, "POST");
    posts.push({ path, body: options.body, key: options.headers.get("Idempotency-Key"), token: options.headers.get("X-CSRF-Token") });
    if (posts.length === 1) return Response.json({ code: "CSRF_INVALID" }, { status: 403 });
    return Response.json({ url: "https://g.page/example/review" });
  });

  const path = "/api/public/review-outbounds";
  const options = { body: { interactionId: "tap-1" }, key: "review-1" };
  assert.deepEqual(await customerApi(path, options), { url: "https://g.page/example/review" });
  const original = { path, body: JSON.stringify(options.body), key: options.key };
  assert.deepEqual(posts, [{ ...original, token: "token-1" }, { ...original, token: "token-2" }]);
});

test("only a POST with CSRF_INVALID gets one automatic retry", async (t) => {
  for (const [code, expectedPosts] of [["CSRF_INVALID", 2], ["ORIGIN_NOT_ALLOWED", 1], ["INTERACTION_EXPIRED", 1]]) {
    const mockFetch = t.mock.method(globalThis, "fetch", async (path) => path === "/api/customer/csrf"
      ? Response.json({ token: "token" })
      : Response.json({ code }, { status: code === "INTERACTION_EXPIRED" ? 410 : 403 }));
    await assert.rejects(customerApi("/api/public/review-outbounds", { body: { interactionId: "tap-1" }, key: "review-1" }),
      error => error instanceof CustomerApiError && error.code === code);
    assert.equal(mockFetch.mock.callCount(), expectedPosts * 2);
    mockFetch.mock.restore();
  }
});

test("logging out of one club leaves the other club session active", async (t) => {
  const sessions = new Set(["costra", "fresh-food"]);
  t.mock.method(globalThis, "fetch", async (path, options) => {
    const url = new URL(path, "https://habitue.example");
    if (url.pathname === "/api/customer/csrf") return Response.json({ token: "csrf-token" });
    const businessSlug = url.searchParams.get("businessSlug");
    assert.ok(businessSlug);
    assert.equal(options.credentials, "same-origin");
    if (url.pathname === "/api/customer/logout") {
      assert.equal(options.method, "POST");
      assert.equal(options.body, undefined);
      assert.equal(options.headers.get("X-CSRF-Token"), "csrf-token");
      sessions.delete(businessSlug);
      return new Response(null, { status: 204 });
    }
    assert.equal(url.pathname, "/api/customer/session");
    return Response.json({ authenticated: sessions.has(businessSlug), businessSlug });
  });

  assert.equal((await sessionFor("costra")).authenticated, true);
  assert.equal((await sessionFor("fresh-food")).authenticated, true);
  await logoutFor("costra");
  assert.equal((await sessionFor("costra")).authenticated, false);
  assert.equal((await sessionFor("fresh-food")).authenticated, true);
});

test("a lost registration response can be recovered with the same key and serialized body", async (t) => {
  const requests = [];
  t.mock.method(globalThis, "fetch", async (path, options) => {
    if (path === "/api/customer/csrf") return Response.json({ token: "csrf-token" });
    assert.equal(path, "/api/public/businesses/costra/memberships");
    requests.push({ key: options.headers.get("Idempotency-Key"), body: options.body });
    if (requests.length === 1) throw new TypeError("lost response");
    return Response.json({ nextAction: "VIEW_MEMBERSHIP", businessSlug: "costra" }, { status: requests.length === 2 ? 201 : 200 });
  });

  const attempt = {
    key: "registration-1",
    body: {
      name: "Ana", contact: { type: "PHONE", value: "+34612345678" }, birthday: null,
      consents: [{ purpose: "CLUB_TERMS", textVersion: "1.0", accepted: true }], interactionId: "tap-1",
    },
  };
  await assert.rejects(registerFor("costra", attempt), /lost response/);
  await registerFor("costra", attempt);
  assert.deepEqual(requests, Array(2).fill({ key: attempt.key, body: JSON.stringify(attempt.body) }));
  await assert.rejects(registerFor("costra", attempt), /Unexpected customer API response/);
});

test("a pending registration and redemption survive a reload with their original data", () => {
  const entries = new Map();
  const previous = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    value: { getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value), removeItem: key => entries.delete(key) },
  });
  try {
    const registration = { key: "join-1", body: { name: "Ana", contact: { type: "PHONE", value: "+34612345678" } } };
    const redemption = { key: "redeem-1", rewardId: "reward-1", body: { expectedVersion: "v1", interactionId: "tap-1" } };
    const registrationKey = "habitue:pending:registration:costra";
    const redemptionKey = "habitue:pending:redemption:costra:member-1";
    savePendingAttempt(registrationKey, registration);
    savePendingAttempt(redemptionKey, redemption);
    assert.equal(JSON.stringify(loadPendingAttempt(registrationKey)), JSON.stringify(registration));
    assert.equal(JSON.stringify(loadPendingAttempt(redemptionKey)), JSON.stringify(redemption));
    assert.equal(loadPendingAttempt("habitue:pending:redemption:costra:member-2"), null);
    savePendingAttempt(registrationKey, null);
    savePendingAttempt(redemptionKey, null);
    assert.equal(loadPendingAttempt(registrationKey), null);
    assert.equal(loadPendingAttempt(redemptionKey), null);
  } finally {
    if (previous) Object.defineProperty(globalThis, "sessionStorage", previous);
    else delete globalThis.sessionStorage;
  }
});
