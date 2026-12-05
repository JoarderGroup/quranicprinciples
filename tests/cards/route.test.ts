import assert from "node:assert/strict";
import test from "node:test";

import { GET } from "@/app/api/card/route";
import { withMockSources } from "./mock-sources";

const req = (q: string) => new Request(`http://localhost/api/card?surahName=Test&${q}`);

test("card route refuses unbounded and out-of-sūrah ranges without calling any source (S-09)", async () => {
  await withMockSources(async ({ calls }) => {
    for (const q of [
      "surah=2&from=1&to=286", // whole of al-Baqarah
      "surah=2&from=1&to=100000", // past the end, huge
      "surah=1&from=1&to=8", // 1:8 does not exist
      "surah=2&from=1&to=11", // one over the cap
      "surah=0&from=1",
      "surah=115&from=1",
      "surah=55&from=9&to=7",
      "surah=55&from=x",
      "surah=55&from=1.5",
    ]) {
      const res = await GET(req(q));
      assert.equal(res.status, 400, q);
    }
    const noName = await GET(new Request("http://localhost/api/card?surah=1&from=1"));
    assert.equal(noName.status, 400);
    const longName = await GET(
      new Request(`http://localhost/api/card?surah=1&from=1&surahName=${"a".repeat(81)}`),
    );
    assert.equal(longName.status, 400);
    assert.equal(calls.length, 0);
  });
});

test("single āyah: Arabic, English, edition and attribution", async () => {
  await withMockSources(async ({ calls }) => {
    const res = await GET(req("surah=112&from=1"));
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.arabic, "ara-quranuthmanihaf 112:1 ١");
    assert.equal(body.translation, "en.sahih 112:1");
    assert.equal(body.translationEdition, "eng-saheeh");
    assert.equal(body.sourceLine, "Sūrah Test 112:1 · Saheeh International");
    assert.match(body.attribution, /Saheeh International.*AlQuran Cloud/);
    assert.equal(calls.length, 2);
  });
});

test("multi-āyah range: 3 Arabic requests + 1 English request", async () => {
  await withMockSources(async ({ calls }) => {
    const res = await GET(req("surah=55&from=7&to=9"));
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.translation, "en.sahih 55:7 en.sahih 55:8 en.sahih 55:9");
    assert.equal(body.sourceLine, "Sūrah Test 55:7–9 · Saheeh International");
    assert.equal(calls.length, 4);
  });
});

test("longest āyah (2:282) and a full 10-āyah range succeed", async () => {
  await withMockSources(async () => {
    assert.equal((await GET(req("surah=2&from=282"))).status, 200);
    assert.equal((await GET(req("surah=2&from=277&to=286"))).status, 200);
  });
});

test("missing translation: 502, no verse text in the body", async () => {
  await withMockSources(
    async () => {
      const res = await GET(req("surah=55&from=7"));
      assert.equal(res.status, 502);
      const body = await res.json();
      assert.equal(body.source, "eng-saheeh");
      assert.equal(body.reason, "not_found");
      assert.equal(body.arabic, undefined);
      assert.equal(body.translation, undefined);
      assert.equal(res.headers.get("cache-control"), "no-store");
    },
    (url) => (url.includes("alquran") ? new Response("x", { status: 404 }) : undefined),
  );
});

test("Arabic source down on every mirror: 502", async () => {
  await withMockSources(
    async () => {
      const res = await GET(req("surah=55&from=7"));
      assert.equal(res.status, 502);
      assert.equal((await res.json()).source, "ara-quranuthmanihaf");
    },
    (url) => (url.includes("quran-api") ? new Response("x", { status: 503 }) : undefined),
  );
});

test("source timeout: 504", async () => {
  await withMockSources(
    async () => {
      const res = await GET(req("surah=55&from=7"));
      assert.equal(res.status, 504);
      assert.equal((await res.json()).reason, "timeout");
    },
    (url) => (url.includes("alquran") ? "throw-timeout" : undefined),
  );
});

test("concurrent requests: all succeed, identical ones share upstream calls", async () => {
  await withMockSources(
    async (stats) => {
      const results = await Promise.all(
        Array.from({ length: 25 }, (_, i) => GET(req(i % 2 ? "surah=55&from=7&to=9" : "surah=1&from=1&to=7"))),
      );
      assert.ok(results.every((r) => r.status === 200));
      // 3+1 for 55:7–9 and 7+1 for 1:1–7, however many callers.
      assert.equal(stats.calls.length, 12);
    },
    () => undefined,
    10,
  );
});
