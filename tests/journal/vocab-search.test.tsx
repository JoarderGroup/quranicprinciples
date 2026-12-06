import assert from "node:assert/strict";
import test from "node:test";
import { foldLatin, normalizeArabic, rootsOf, searchVocabulary } from "@/lib/knowledge/search";
import { vocabulary } from "@/lib/knowledge/vocabulary";

test("Arabic search ignores tashkīl, alif forms and the article", () => {
  for (const q of ["الميزان", "ميزان", "المِيزَان", "ٱلميزان"]) assert.equal(searchVocabulary(vocabulary, { q }).length, 1, q);
  assert.equal(normalizeArabic("مِيزَانٌ"), "ميزان");
});

test("transliteration search folds diacritics and the article", () => {
  for (const q of ["mizan", "Mīzān", "al-mizan", "balance"]) assert.equal(searchVocabulary(vocabulary, { q }).length, 1, q);
  assert.equal(foldLatin("Al-Mīzān"), "mizan");
});

test("root filter uses roots present in the records only", () => {
  assert.deepEqual(rootsOf(vocabulary), ["و-ز-ن"]);
  assert.equal(searchVocabulary(vocabulary, { root: "و-ز-ن" }).length, 1);
  assert.equal(searchVocabulary(vocabulary, { root: "ع-د-ل" }).length, 0);
});

test("search never invents a result", () => {
  assert.equal(searchVocabulary(vocabulary, { q: "قسط" }).length, 0);
  assert.equal(searchVocabulary(vocabulary, { q: "justice" }).length, 0);
});

test("the archive id and the unverified count are preserved", () => {
  assert.equal(vocabulary[0].graphId, "c:mizan");
  assert.equal(vocabulary[0].occurrences?.verified, false);
  assert.equal(vocabulary.length, 1, "no mass population of entries");
});
