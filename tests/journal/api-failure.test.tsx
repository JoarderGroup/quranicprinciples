import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";

import Ayah from "@/components/arabic/Ayah";

/*
 * External API failure: when the Quran API is unreachable or answers with
 * the wrong verse, the page shows the reference and says the text is
 * unavailable. It never falls back to stored or generated text.
 */
async function render(fetchImpl: typeof fetch) {
  const original = globalThis.fetch;
  globalThis.fetch = fetchImpl;
  try {
    return renderToStaticMarkup(await Ayah({ surah: 55, from: 7, to: 9, withTranslation: false }));
  } finally {
    globalThis.fetch = original;
  }
}

test("Ayah: network failure shows the reference and 'text unavailable', no Arabic", async () => {
  const html = await render(async () => {
    throw new TypeError("network down");
  });
  assert.match(html, /Āyah 55:7–9 — text unavailable/);
  assert.doesNotMatch(html, /lang="ar"/);
});

test("Ayah: a 500 or a mismatched verse is treated as unavailable", async () => {
  const fail = await render(async () => new Response("err", { status: 500 }));
  assert.match(fail, /text unavailable/);
  const wrong = await render(async () => new Response(JSON.stringify({ chapter: 1, verse: 1, text: "wrong verse" }), { status: 200 }));
  assert.match(wrong, /text unavailable/);
  assert.doesNotMatch(wrong, /wrong verse/);
});
