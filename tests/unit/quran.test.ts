import assert from "node:assert/strict";
import test from "node:test";

import {
  ARABIC_EDITION,
  BANGLA_EDITION,
  ENGLISH_EDITION,
  MAX_AYAH_RANGE,
  VERSE_COUNTS,
  assertAyahRange,
  getAyah,
  getAyahRange,
  versesIn,
  EDITIONS,
  FETCH_TIMEOUT_MS,
  MAX_CONCURRENT_FETCHES,
  QuranSourceError,
  getAyahRangeStrict,
  getEditionRange,
} from "../../lib/quran.ts";
import { withMockSources } from "../cards/mock-sources.ts";

test("getAyah asks each locale's source for its own edition", async () => {
  await withMockSources(async ({ calls }) => {
    const [arabic, english, bangla] = await Promise.all([
      getAyah(1, 1, "ar"),
      getAyah(1, 1, "en"),
      getAyah(1, 1, "bn"),
    ]);
    assert.equal(arabic?.edition, ARABIC_EDITION);
    assert.equal(english?.edition, ENGLISH_EDITION);
    assert.equal(bangla?.edition, BANGLA_EDITION);
    assert.ok(calls.some((u) => u.endsWith("/editions/ara-quranuthmanihaf/1/1.json")));
    assert.ok(calls.some((u) => u.endsWith("/editions/ben-muhiuddinkhan/1/1.json")));
    // QP's "eng-saheeh" key resolves to AlQuran Cloud's en.sahih, not quran-api.
    assert.ok(calls.some((u) => u.includes("/surah/1/en.sahih?offset=0&limit=1")));
    assert.ok(!calls.some((u) => u.includes("editions/eng-saheeh")));
  });
});

test("getAyah rejects invalid references before making a network request", async () => {
  await assert.rejects(() => getAyah(0, 1, "en"), RangeError);
  await assert.rejects(() => getAyah(1, 0, "en"), RangeError);
});

test("verse counts cover 114 sūrahs and 6,236 āyāt", () => {
  assert.equal(VERSE_COUNTS.length, 114);
  assert.equal(VERSE_COUNTS.reduce((a, b) => a + b, 0), 6236);
  assert.equal(versesIn(1), 7);
  assert.equal(versesIn(2), 286);
  assert.equal(versesIn(55), 78);
  assert.equal(versesIn(114), 6);
  assert.throws(() => versesIn(0), RangeError);
  assert.throws(() => versesIn(115), RangeError);
});

test("references past the end of a sūrah are rejected before any request", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => {
    calls++;
    return new Response("{}", { status: 200 });
  }) as typeof fetch;
  try {
    await assert.rejects(() => getAyah(1, 8, "ar"), RangeError);
    await assert.rejects(() => getAyahRange(2, 1, 286), RangeError); // whole sūrah: over the cap
    await assert.rejects(() => getAyahRange(2, 1, 11), RangeError); // 11 > MAX_AYAH_RANGE
    await assert.rejects(() => getAyahRange(1, 5, 9), RangeError); // past 1:7
    await assert.rejects(() => getAyahRange(55, 9, 7), RangeError); // reversed
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
  assert.doesNotThrow(() => assertAyahRange(2, 1, MAX_AYAH_RANGE));
  assert.doesNotThrow(() => assertAyahRange(114, 1, 6));
});

test("every edition names a provider, a label and an attribution", () => {
  for (const info of Object.values(EDITIONS)) {
    assert.ok(info.label && info.attribution && info.providerEdition, info.key);
  }
  assert.equal(EDITIONS[ENGLISH_EDITION].providerEdition, "en.sahih");
  assert.equal(EDITIONS[ENGLISH_EDITION].label, "Saheeh International");
});

test("English range is one request, checked āyah by āyah", async () => {
  await withMockSources(async ({ calls }) => {
    const parts = await getEditionRange(ENGLISH_EDITION, 55, 7, 9);
    assert.deepEqual(parts, ["en.sahih 55:7", "en.sahih 55:8", "en.sahih 55:9"]);
    assert.equal(calls.length, 1);
  });
});

test("an answer for the wrong āyāt is rejected, not shown", async () => {
  await withMockSources(
    async () => {
      await assert.rejects(() => getEditionRange(ENGLISH_EDITION, 55, 7, 8), (e: unknown) =>
        e instanceof QuranSourceError && e.kind === "malformed");
    },
    (url) =>
      url.includes("alquran")
        ? new Response(JSON.stringify({ code: 200, data: { number: 55, edition: { identifier: "en.sahih" },
            ayahs: [{ numberInSurah: 8, text: "x" }, { numberInSurah: 9, text: "y" }] } }), { status: 200 })
        : undefined,
  );
});

test("empty text from a source is an error", async () => {
  await withMockSources(
    async () => {
      await assert.rejects(() => getEditionRange(ARABIC_EDITION, 1, 1), /no text/);
    },
    () => new Response(JSON.stringify({ chapter: 1, verse: 1, text: "  " }), { status: 200 }),
  );
});

test("404 is not retried; 5xx and timeouts are retried once", async () => {
  await withMockSources(async ({ calls }) => {
    await assert.rejects(() => getEditionRange(ENGLISH_EDITION, 1, 1), (e: unknown) =>
      e instanceof QuranSourceError && e.kind === "not_found");
    assert.equal(calls.length, 1);
  }, () => new Response("gone", { status: 404 }));

  await withMockSources(async ({ calls }) => {
    await assert.rejects(() => getEditionRange(ENGLISH_EDITION, 1, 1), (e: unknown) =>
      e instanceof QuranSourceError && e.kind === "unavailable");
    assert.equal(calls.length, 2, "one retry");
  }, () => new Response("down", { status: 503 }));

  await withMockSources(async ({ calls }) => {
    await assert.rejects(() => getEditionRange(ENGLISH_EDITION, 1, 1), (e: unknown) =>
      e instanceof QuranSourceError && e.kind === "timeout");
    assert.equal(calls.length, 2);
  }, () => "throw-timeout");

  await withMockSources(async ({ calls }) => {
    await assert.rejects(() => getEditionRange(ENGLISH_EDITION, 1, 1));
    assert.equal(calls.length, 1, "rate limit is not hammered");
  }, () => new Response("slow down", { status: 429 }));
});

test("a transient failure followed by success resolves", async () => {
  let first = true;
  await withMockSources(async () => {
    assert.deepEqual(await getEditionRange(ENGLISH_EDITION, 1, 1), ["en.sahih 1:1"]);
  }, () => (first ? ((first = false), "throw-network") : undefined));
});

test("per-request timeout is bounded", () => {
  assert.ok(FETCH_TIMEOUT_MS <= 5000);
});

test("Arabic fetches for a 10-āyah range never exceed the concurrency cap", async () => {
  await withMockSources(async (stats) => {
    const parts = await getEditionRange(ARABIC_EDITION, 2, 1, 10);
    assert.equal(parts.length, 10);
    assert.ok(stats.maxInFlight <= MAX_CONCURRENT_FETCHES, `max ${stats.maxInFlight}`);
  }, () => undefined, 5);
});

test("identical concurrent requests share one upstream call", async () => {
  await withMockSources(async ({ calls }) => {
    await Promise.all(Array.from({ length: 20 }, () => getEditionRange(ENGLISH_EDITION, 55, 7, 9)));
    assert.equal(calls.length, 1);
  }, () => undefined, 5);
});

test("strict range throws when the translation is missing; lenient range returns null for it", async () => {
  const noEnglish = (url: string) => (url.includes("alquran") ? new Response("x", { status: 404 }) : undefined);
  await withMockSources(async () => {
    await assert.rejects(() => getAyahRangeStrict(55, 7, 8), QuranSourceError);
    const lenient = await getAyahRange(55, 7, 8);
    assert.equal(lenient.translation, null);
    assert.equal(lenient.arabic, "ara-quranuthmanihaf 55:7 ٧ ara-quranuthmanihaf 55:8 ٨");
  }, noEnglish);
});

test("ranges are validated before any request", async () => {
  await withMockSources(async ({ calls }) => {
    await assert.rejects(() => getEditionRange(ENGLISH_EDITION, 2, 1, 11), RangeError);
    await assert.rejects(() => getAyahRangeStrict(1, 1, 8), RangeError);
    assert.equal(calls.length, 0);
  });
});

test("Arabic: a jsDelivr 403 falls through to .min.json, then to the GitHub mirror of the same files", async () => {
  await withMockSources(async ({ calls }) => {
    assert.deepEqual(await getEditionRange(ARABIC_EDITION, 112, 3), ["ara-quranuthmanihaf 112:3"]);
    assert.deepEqual(
      calls.map((u) => new URL(u).hostname + " " + u.split("/").pop()),
      ["cdn.jsdelivr.net 3.json", "cdn.jsdelivr.net 3.min.json", "raw.githubusercontent.com 3.json"],
    );
  }, (url) => (url.includes("jsdelivr") ? new Response("Package size exceeded", { status: 403 }) : undefined));
});

test("Arabic: every mirror failing is an error, never other text", async () => {
  await withMockSources(async ({ calls }) => {
    await assert.rejects(() => getEditionRange(ARABIC_EDITION, 112, 3), QuranSourceError);
    assert.ok(calls.every((u) => u.includes("quran-api")), "only quran-api files are ever asked for");
  }, () => new Response("no", { status: 403 }));
});
