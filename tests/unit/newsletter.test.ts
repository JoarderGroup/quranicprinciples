import assert from "node:assert/strict";
import test from "node:test";

import { parseFrequency, subscribe } from "../../lib/newsletter.ts";

/* The newsletter adapter is the website's only path to qp-mail (Mailflare).
 * No subscriber is stored on the QP side, and nothing is sent until
 * QP_MAIL_SUBSCRIBE_URL is configured. */

test("weekly is the default; daily only by explicit choice", () => {
  assert.equal(parseFrequency(undefined), "weekly");
  assert.equal(parseFrequency("anything"), "weekly");
  assert.equal(parseFrequency("daily"), "daily");
});

test("without QP_MAIL_SUBSCRIBE_URL nothing is sent and the form reports not_connected", async () => {
  const original = globalThis.fetch;
  let called = false;
  globalThis.fetch = (async () => {
    called = true;
    return new Response(null, { status: 200 });
  }) as typeof fetch;
  try {
    assert.deepEqual(await subscribe({ email: "reader@example.com", frequency: "daily", locale: "en" }, {}), { status: "not_connected" });
    assert.equal(called, false);
  } finally {
    globalThis.fetch = original;
  }
});

test("an invalid address is rejected before any request", async () => {
  assert.deepEqual(await subscribe({ email: "not-an-email", frequency: "weekly", locale: "en" }, { QP_MAIL_SUBSCRIBE_URL: "https://mail.invalid/s" }), { status: "invalid" });
});

test("with the endpoint set: one JSON POST with email, frequency, locale and source", async () => {
  const original = globalThis.fetch;
  const calls: { url: string; init: RequestInit }[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(null, { status: 202 });
  }) as typeof fetch;
  try {
    const r = await subscribe(
      { email: " Reader@Example.com ", frequency: "daily", locale: "bn" },
      { QP_MAIL_SUBSCRIBE_URL: "https://mail.invalid/subscribe", QP_MAIL_SUBSCRIBE_TOKEN: "t" },
    );
    assert.deepEqual(r, { status: "ok" });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].init.method, "POST");
    assert.deepEqual(JSON.parse(String(calls[0].init.body)), {
      email: "reader@example.com",
      frequency: "daily",
      locale: "bn",
      source: "quranicprinciples.com",
    });
    assert.equal((calls[0].init.headers as Record<string, string>).authorization, "Bearer t");
  } finally {
    globalThis.fetch = original;
  }
});

test("a server error or network failure reports failed, never ok", async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = (async () => new Response("no", { status: 500 })) as typeof fetch;
    assert.deepEqual(await subscribe({ email: "a@b.co", frequency: "weekly", locale: "en" }, { QP_MAIL_SUBSCRIBE_URL: "https://mail.invalid/s" }), { status: "failed" });
    globalThis.fetch = (async () => {
      throw new TypeError("down");
    }) as typeof fetch;
    assert.deepEqual(await subscribe({ email: "a@b.co", frequency: "weekly", locale: "en" }, { QP_MAIL_SUBSCRIBE_URL: "https://mail.invalid/s" }), { status: "failed" });
  } finally {
    globalThis.fetch = original;
  }
});
