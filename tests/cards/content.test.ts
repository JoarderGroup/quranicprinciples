import assert from "node:assert/strict";
import test from "node:test";

import { assertAyahContent, fetchAyahContent, sourceLineFor } from "@/lib/cards/content";
import type { AyahContent } from "@/lib/cards/types";
import { withMockSources } from "./mock-sources";

function withMockedQuranApi<T>(
  responses: Record<string, string>,
  run: () => Promise<T>,
): Promise<T> {
  // Keys are "<edition>:<surah>:<ayah>"; English uses QP's key eng-saheeh,
  // served by AlQuran Cloud's en.sahih range endpoint.
  return withMockSources(
    () => run(),
    (url) => {
      const qa = url.match(/editions\/([^/]+)\/(\d+)\/(\d+)\.json$/);
      if (qa) {
        const text = responses[`${qa[1]}:${qa[2]}:${qa[3]}`];
        return text === undefined
          ? new Response("not found", { status: 404 })
          : new Response(JSON.stringify({ chapter: Number(qa[2]), verse: Number(qa[3]), text }), { status: 200 });
      }
      const ac = url.match(/surah\/(\d+)\/en\.sahih\?offset=(\d+)&limit=(\d+)$/);
      if (ac) {
        const [surah, offset, limit] = [Number(ac[1]), Number(ac[2]), Number(ac[3])];
        const ayahs = Array.from({ length: limit }, (_, i) => ({
          numberInSurah: offset + i + 1,
          text: responses[`eng-saheeh:${surah}:${offset + i + 1}`],
        }));
        if (ayahs.some((a) => a.text === undefined)) return new Response("not found", { status: 404 });
        return new Response(
          JSON.stringify({ code: 200, data: { number: surah, edition: { identifier: "en.sahih" }, ayahs } }),
          { status: 200 },
        );
      }
      return new Response("not found", { status: 404 });
    },
  );
}

test("fetchAyahContent resolves verse text and translation through lib/quran.ts, never a literal", async () => {
  await withMockedQuranApi(
    {
      "ara-quranuthmanihaf:55:7": "arabic seven",
      "ara-quranuthmanihaf:55:8": "arabic eight",
      // lib/quran.ts's real ENGLISH_EDITION after the feat/data-layer merge —
      // TRANSLATION_EDITION is just a display alias for this, the fetch
      // itself always goes through getAyah(..., "en") -> "eng-saheeh".
      "eng-saheeh:55:7": "translation seven",
      "eng-saheeh:55:8": "translation eight",
    },
    async () => {
      const content = await fetchAyahContent({
        surah: 55,
        surahName: "Ar-Raḥmān",
        from: 7,
        to: 8,
        root: "و-ز-ن",
        rootOccurrences: 23,
      });
      assert.equal(content.arabic, "arabic seven ٧ arabic eight ٨");
      assert.equal(content.translation, "translation seven translation eight");
      assert.equal(content.translationEdition, "eng-saheeh");
      assert.equal(content.surahName, "Ar-Raḥmān");
    },
  );
});

test("fetchAyahContent throws rather than shipping a card with partial verse text", async () => {
  await withMockedQuranApi({ "ara-quranuthmanihaf:55:7": "arabic seven" /* translation missing */ }, async () => {
    await assert.rejects(
      () => fetchAyahContent({ surah: 55, surahName: "Ar-Raḥmān", from: 7 }),
      /could not resolve/,
    );
  });
});

test("sourceLineFor renders the chapter, verse range and edition", () => {
  const ayah: AyahContent = {
    surah: 55,
    surahName: "Ar-Raḥmān",
    from: 7,
    to: 9,
    arabic: "...",
    translation: "...",
    translationEdition: "eng-ummmuhammad",
  };
  assert.equal(sourceLineFor(ayah), "Sūrah Ar-Raḥmān 55:7–9 · Saheeh International");
});

test("sourceLineFor labels both Saheeh International edition slugs identically — main's eng-ummmuhammad and feat/data-layer's eng-saheeh", () => {
  const base: AyahContent = {
    surah: 55,
    surahName: "Ar-Raḥmān",
    from: 7,
    to: 9,
    arabic: "...",
    translation: "...",
    translationEdition: "eng-ummmuhammad",
  };
  assert.equal(sourceLineFor(base), "Sūrah Ar-Raḥmān 55:7–9 · Saheeh International");
  assert.equal(
    sourceLineFor({ ...base, translationEdition: "eng-saheeh" }),
    "Sūrah Ar-Raḥmān 55:7–9 · Saheeh International",
  );
});

test("sourceLineFor falls back to the raw edition code for an unlabelled edition", () => {
  const ayah: AyahContent = {
    surah: 1,
    surahName: "Al-Fātiḥah",
    from: 1,
    to: 1,
    arabic: "...",
    translation: "...",
    translationEdition: "some-other-edition",
  };
  assert.equal(sourceLineFor(ayah), "Sūrah Al-Fātiḥah 1:1 · some-other-edition");
});

test("assertAyahContent throws — missing, undefined, or blank-field ayah content", () => {
  assert.throws(() => assertAyahContent(undefined));
  assert.throws(() => assertAyahContent(null));
  assert.throws(() =>
    assertAyahContent({
      surah: 55,
      surahName: "Ar-Raḥmān",
      from: 7,
      to: 9,
      arabic: "",
      translation: "text",
      translationEdition: "eng-ummmuhammad",
    }),
  );
  assert.throws(() =>
    assertAyahContent({
      surah: 55,
      surahName: "",
      from: 7,
      to: 9,
      arabic: "text",
      translation: "text",
      translationEdition: "eng-ummmuhammad",
    }),
  );
});

test("assertAyahContent passes a fully-populated AyahContent through", () => {
  const ayah: AyahContent = {
    surah: 55,
    surahName: "Ar-Raḥmān",
    from: 7,
    to: 9,
    arabic: "text",
    translation: "text",
    translationEdition: "eng-ummmuhammad",
  };
  assert.doesNotThrow(() => assertAyahContent(ayah));
});
