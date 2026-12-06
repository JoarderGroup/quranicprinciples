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
} from "../../lib/quran.ts";

test("getAyah requests the required API edition for each supported locale", async () => {
  const originalFetch = globalThis.fetch;
  const calls: string[] = [];

  globalThis.fetch = async (input) => {
    const url = String(input);
    calls.push(url);
    const [, edition, surah, ayah] = url.match(/editions\/([^/]+)\/(\d+)\/(\d+)\.json$/) ?? [];
    return new Response(JSON.stringify({ chapter: Number(surah), verse: Number(ayah), text: "api text" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };

  try {
    const [arabic, english, bangla] = await Promise.all([
      getAyah(1, 1, "ar"),
      getAyah(1, 1, "en"),
      getAyah(1, 1, "bn"),
    ]);

    assert.equal(arabic?.edition, ARABIC_EDITION);
    assert.equal(english?.edition, ENGLISH_EDITION);
    assert.equal(bangla?.edition, BANGLA_EDITION);
    assert.deepEqual(calls.map((url) => url.match(/editions\/([^/]+)/)?.[1]).sort(), [
      ARABIC_EDITION,
      BANGLA_EDITION,
      ENGLISH_EDITION,
    ].sort());
  } finally {
    globalThis.fetch = originalFetch;
  }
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
