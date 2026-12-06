import assert from "node:assert/strict";
import test from "node:test";
import { CATEGORY, syntheticExample } from "@/lib/knowledge/biography";

test("biography: the only example is synthetic and says so in its names", () => {
  assert.equal(syntheticExample.synthetic, true);
  assert.match(syntheticExample.names.english, /synthetic/i);
  for (const s of syntheticExample.sources) assert.match(s.citation, /synthetic/);
});

test("biography: there is no portrait or image field on the record", () => {
  const keys = Object.keys(syntheticExample);
  for (const k of ["image", "portrait", "photo", "avatar", "illustration"]) assert.equal(keys.includes(k), false);
});

test("biography: every category has a template note", () => {
  assert.deepEqual(Object.keys(CATEGORY).sort(), ["civilization", "golden-age", "imam", "prophetic-history", "sahaba", "scholar"]);
});
