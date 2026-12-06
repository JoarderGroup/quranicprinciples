import assert from "node:assert/strict";
import test from "node:test";

import { citationsIn, notesFor, parseCitation } from "@/lib/journal/citations";
import { parseJournalFileUnchecked } from "@/lib/journal/content";
import { articleRef, articleRelations, principleRelations, relationsFrom, relationsTo, summarize, wordRelations } from "@/lib/knowledge/relations";
import { vocabulary } from "@/lib/knowledge/vocabulary";
import { canTransition, needsReligiousReview, AGENT_STATES } from "@/lib/editorial/lifecycle";
import { activeKey, NAV_ITEMS } from "@/components/shell/nav";

// Parsed without the publication gate: these tests are about parsing, not publication.
const tahajjud = parseJournalFileUnchecked("the-hour-when-the-sky-descends.md");
const entries = [tahajjud];

test("citations: Qur'an and hadith markers parse; ordinary bold does not", () => {
  assert.deepEqual(parseCitation("Qur'an 51:17–18"), { kind: "quran", surah: 51, from: 17, to: 18, label: "Qur'an 51:17–18", url: "https://quran.com/51/17-18" });
  const h = parseCitation("*Sahih al-Bukhari*, no. 1145; *Sahih Muslim*, no. 758", tahajjud.references);
  assert.equal(h?.kind, "hadith");
  assert.equal(h?.kind === "hadith" && h.refs.length, 2);
  // The note links to the URL the author listed, not one we built.
  assert.equal(h?.url, "https://sunnah.com/bukhari:1145");
  assert.equal(parseCitation("not a citation"), null);
});

test("notes: one numbered note per marker, in reading order, across sections", () => {
  let next = 1;
  for (const s of tahajjud.sections) {
    const notes = notesFor(s.body, tahajjud.references, next);
    assert.ok(notes.length <= citationsIn(s.body).length);
    notes.forEach((n, i) => assert.equal(n.n, next + i));
    next += notes.length;
  }
  assert.ok(next > 10, "the Tahajjud essay carries more than ten citations");
});

test("relations: the essay cites exactly the āyāt its author marked", () => {
  const ayat = articleRelations(tahajjud).filter((r) => r.to.kind === "ayah").map((r) => r.to.id).sort();
  assert.deepEqual(ayat, ["17:79", "3:135", "39:53", "40:60", "51:17-18", "51:18", "73:6"].sort());
});

test("relations: nothing links the Tahajjud essay to a principle or a word (no invented edges)", () => {
  const out = relationsFrom(articleRef(tahajjud), entries);
  assert.equal(out.filter((r) => r.to.kind === "principle" || r.to.kind === "word").length, 0);
});

test("relations: Al-Mīzān → 55:7–9 and its word; the word points back", () => {
  const p = principleRelations();
  assert.deepEqual(p.filter((r) => r.to.kind === "ayah").map((r) => r.to.id), ["55:7", "55:8", "55:9"]);
  assert.ok(p.some((r) => r.kind === "names" && r.to.id === "mizan"));
  assert.ok(wordRelations().some((r) => r.kind === "named-by" && r.to.id === "al-mizan"));
  assert.ok(relationsTo({ kind: "principle", id: "al-mizan" }).some((r) => r.from.kind === "word"));
  for (const r of [...p, ...wordRelations()]) assert.ok(r.basis.length > 0, "every edge names its source record");
});

test("summaries carry an honest review state", () => {
  assert.equal(summarize({ kind: "principle", id: "al-mizan" })?.review, "sample");
  assert.equal(summarize({ kind: "word", id: "mizan" })?.review, "draft");
  assert.equal(summarize({ kind: "ayah", id: "55:7" })?.review, "by-reference");
  assert.equal(summarize({ kind: "principle", id: "does-not-exist" }), null);
});

test("vocabulary: unreviewed counts stay unverified and empty notes stay empty", () => {
  for (const w of vocabulary) {
    if (w.review !== "approved") assert.equal(w.occurrences?.verified ?? false, false);
    assert.ok(w.references.length > 0);
    assert.ok(w.attribution.length > 0);
  }
  assert.equal(vocabulary[0].linguisticNote, null);
});

test("lifecycle: agents stop at editorial review", () => {
  assert.deepEqual([...AGENT_STATES], ["draft", "research_complete", "editorial_review"]);
  const facts = { ayahRefs: 3, hadithRefs: 1 };
  assert.equal(canTransition("draft", "research_complete", "agent", facts).ok, true);
  assert.equal(canTransition("research_complete", "editorial_review", "agent", facts).ok, true);
  assert.equal(canTransition("editorial_review", "approved", "agent", facts).ok, false);
  assert.equal(canTransition("approved", "published", "agent", facts).ok, false);
  assert.equal(canTransition("scheduled", "published", "agent", facts).ok, false);
});

test("lifecycle: religious review cannot be skipped when the piece cites the Qur'an or hadith", () => {
  const facts = { ayahRefs: 2, hadithRefs: 0 };
  assert.equal(needsReligiousReview(facts), true);
  const skip = canTransition("editorial_review", "approved", "editor", facts);
  assert.equal(skip.ok, false);
  assert.equal(canTransition("editorial_review", "religious_review", "editor", facts).ok, true);
  assert.equal(canTransition("religious_review", "approved", "editor", facts).ok, false);
  assert.equal(canTransition("religious_review", "approved", "religious_reviewer", facts).ok, true);
  assert.equal(canTransition("editorial_review", "approved", "editor", { ayahRefs: 0, hadithRefs: 0 }).ok, true);
  assert.equal(canTransition("draft", "published", "owner", facts).ok, false);
});

test("navigation: the current section is found for nested routes", () => {
  assert.equal(activeKey("/", NAV_ITEMS), "home");
  assert.equal(activeKey("/p/al-mizan", NAV_ITEMS), "principles");
  assert.equal(activeKey("/principles", NAV_ITEMS), "principles");
  assert.equal(activeKey("/words/mizan", NAV_ITEMS), "vocabulary");
  assert.equal(activeKey("/journal/soul/the-hour-when-the-sky-descends", NAV_ITEMS), "journal");
  assert.equal(activeKey("/journalism", NAV_ITEMS), null);
  assert.equal(activeKey("/lab/foundation", NAV_ITEMS), null);
});

test("ids join the archived graph instead of duplicating it", async () => {
  const { archiveGraphId } = await import("@/lib/knowledge/types");
  assert.equal(archiveGraphId({ kind: "ayah", id: "55:7-9" }), "v:55:7-9");
  assert.equal(vocabulary[0].graphId, "c:mizan");
  assert.equal(archiveGraphId({ kind: "word", id: "mizan" }, { "word:mizan": vocabulary[0].graphId }), "c:mizan");
  assert.equal(archiveGraphId({ kind: "article", id: "en/soul/x" }), null);
});
