import assert from "node:assert/strict";
import test from "node:test";

import { GET } from "@/app/api/card/route";

/** Counts upstream Quran API calls; every verse resolves to placeholder text. */
async function withCountingFetch<T>(run: (calls: () => number) => Promise<T>): Promise<T> {
  const original = globalThis.fetch;
  let n = 0;
  globalThis.fetch = (async (input: string | URL | Request) => {
    n++;
    const m = String(input).match(/editions\/[^/]+\/(\d+)\/(\d+)\.json$/);
    return new Response(JSON.stringify({ chapter: Number(m?.[1]), verse: Number(m?.[2]), text: "api text" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;
  try {
    return await run(() => n);
  } finally {
    globalThis.fetch = original;
  }
}

const req = (q: string) => new Request(`http://localhost/api/card?surahName=Test&${q}`);

test("card route refuses unbounded and out-of-sūrah ranges without calling the Quran API (S-09)", async () => {
  await withCountingFetch(async (calls) => {
    for (const q of [
      "surah=2&from=1&to=286", // whole of al-Baqarah
      "surah=2&from=1&to=100000", // past the end, huge
      "surah=1&from=1&to=8", // 1:8 does not exist
      "surah=2&from=1&to=11", // one over the cap
      "surah=0&from=1",
      "surah=55&from=9&to=7",
      "surah=55&from=x",
    ]) {
      const res = await GET(req(q));
      assert.equal(res.status, 400, q);
    }
    assert.equal(calls(), 0);
  });
});

test("card route still serves a short in-range passage", async () => {
  await withCountingFetch(async (calls) => {
    const res = await GET(req("surah=55&from=7&to=9"));
    assert.equal(res.status, 200);
    assert.ok(calls() <= 6, "3 Arabic + 3 translation requests at most");
  });
});
