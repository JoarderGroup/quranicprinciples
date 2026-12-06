import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { validatePacket } from "../../content/journal/validate.mjs";

const example = JSON.parse(readFileSync(new URL("../../content/journal/fixtures/contract-example-tahajjud.json", import.meta.url), "utf8"));
const clone = () => structuredClone(example);

test("content contract: the Tahajjud example packet is valid", () => {
  assert.deepEqual(validatePacket(example), { valid: true, errors: [] });
});

for (const state of ["religious_review", "approved", "scheduled", "published", "revised"]) {
  test(`content contract: an agent packet cannot claim lifecycle_state "${state}"`, () => {
    const p = clone();
    p.lifecycle_state = state;
    assert.equal(validatePacket(p).valid, false);
  });
}

test("content contract: content_id must match the series", () => {
  const p = clone();
  p.content_id = "qp-journal-foundation-004";
  assert.match(validatePacket(p).errors.join("\n"), /does not match series/);
});

test("content contract: no Arabic script in summary or body (āyāt are by reference only)", () => {
  const p = clone();
  p.summary = "وزن";
  assert.equal(validatePacket(p).valid, false);
});

test("content contract: featured media needs a licence and credit", () => {
  const p = clone();
  p.featured_media = { src: "/x.jpg", alt: "x" };
  assert.equal(validatePacket(p).valid, false);
});

/* Codex review of #15: the review check could be skipped. */
test("content contract: a contract packet must state lifecycle_state", () => {
  const p = clone();
  delete p.lifecycle_state;
  assert.match(validatePacket(p).errors.join("\n"), /lifecycle_state: required/);
});

test("content contract: a cited packet cannot be marked clear, with or without a lifecycle state", () => {
  for (const state of ["editorial_review", undefined]) {
    const p = clone();
    p.editorial_status = "clear";
    if (state) p.lifecycle_state = state;
    else delete p.content_id, delete p.lifecycle_state;
    assert.equal(validatePacket(p).valid, false);
  }
});

test("content contract: a body citation must be listed in the structured references", () => {
  const p = clone();
  p.entries[0].body_md += "\n\nA synthetic sentence. **(Qur'an 2:286)**";
  assert.match(validatePacket(p).errors.join("\n"), /ayah_refs: body cites Qur'an 2:286/);
  const h = clone();
  h.entries[0].body_md += "\n\nA synthetic sentence. **(*Sahih Muslim*, no. 75)**";
  assert.match(validatePacket(h).errors.join("\n"), /hadith_refs: body cites muslim no. 75/);
});

test("content contract: a packet cannot name its own reviewer", () => {
  const p = clone();
  p.reviewer = "Any Name";
  assert.match(validatePacket(p).errors.join("\n"), /reviewer: must be null/);
});

test("content contract: a spaced or curly-apostrophe Qur'an citation is still reconciled", () => {
  const p = clone();
  p.entries[0].body_md += "\n\nA synthetic sentence. **( Qur’an 2:286 )**";
  assert.match(validatePacket(p).errors.join("\n"), /ayah_refs: body cites Qur'an 2:286/);
});

test("content contract: a descending Qur'an range is rejected, not silently skipped", () => {
  const p = clone();
  p.entries[0].body_md += "\n\nA synthetic sentence. **(Qur'an 2:286-280)**";
  assert.match(validatePacket(p).errors.join("\n"), /descending or empty range/);
});

test("content contract: a hadith named inside a link label is a source, not a citation", () => {
  const p = clone();
  p.entries[0].body_md += "\n\n[*Sahih Muslim*, no. 75 — synthetic label](https://example.org)";
  assert.doesNotMatch(validatePacket(p).errors.join("\n"), /muslim no. 75/);
});

test("content contract: an equal-endpoint range and a hadith letter suffix are checked exactly", () => {
  const p = clone();
  p.entries[0].body_md += "\n\nA synthetic sentence. **(Qur'an 2:286-286)**";
  assert.match(validatePacket(p).errors.join("\n"), /descending or empty range/);
  const h = clone();
  h.entries[0].body_md += "\n\nA synthetic sentence. **(*Sahih Muslim*, no. 758b)**";
  assert.match(validatePacket(h).errors.join("\n"), /muslim no. 758b/);
});

test("content contract: a suffixed hadith number can be listed and matches only itself (Codex 15-04)", () => {
  const ok = clone();
  ok.entries[0].body_md += "\n\nA synthetic sentence. **(*Sahih Muslim*, no. 758b)**";
  ok.hadith_refs = [...(ok.hadith_refs ?? []), { collection: "muslim", number: "758b" }];
  assert.doesNotMatch(validatePacket(ok).errors.join("\n"), /758b/);
  for (const wrong of [758, "758a"]) {
    const p = clone();
    p.entries[0].body_md += "\n\nA synthetic sentence. **(*Sahih Muslim*, no. 758b)**";
    p.hadith_refs = [...(p.hadith_refs ?? []), { collection: "muslim", number: wrong }];
    assert.match(validatePacket(p).errors.join("\n"), /muslim no. 758b/);
  }
  const bad = clone();
  bad.hadith_refs = [...(bad.hadith_refs ?? []), { collection: "muslim", number: "758bb" }];
  assert.ok(validatePacket(bad).errors.length > 0);
});
