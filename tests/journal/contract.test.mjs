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
