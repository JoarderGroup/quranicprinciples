/**
 * Negative tests for the publication gate (QP-0203 editorial enforcement).
 * Every way an agent could try to publish by editing repository files must
 * leave the page withheld; only records signed by trusted human keys count.
 */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import test from "node:test";

import { eligibility, signRecord, type PublicationRecord, type TrustedKey } from "@/lib/editorial/publication";
import { contentDigest } from "@/lib/editorial/publication";
import { getPublishedJournalEntries, journalPublicationReport } from "@/lib/journal/content";
import { notesFor, parseBlock, parseCitation } from "@/lib/journal/citations";
import { digest as scriptDigest, signedPayload as scriptPayload } from "../../scripts/editorial/publication.mjs";

function person(keyId: string, roles: TrustedKey["roles"]) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
  const key: TrustedKey = { keyId, holder: keyId, roles, publicKey: publicKey.export({ format: "der", type: "spki" }).toString("base64") };
  return { key, privateKey };
}
const publisher = person("pub", ["publisher", "editor"]);
const scholar = person("rel", ["religious_reviewer"]);
const outsider = person("agent", ["publisher", "religious_reviewer"]); // never in the register
const keys = [publisher.key, scholar.key];

const PATH = "content/journal/published/x.md";
const SOURCE = "---\nstatus: published\nslug: x\n---\nBody **(Qur'an 1:1)**\n";

function base(over: Partial<PublicationRecord> = {}): Omit<PublicationRecord, "signatures"> {
  return {
    kind: "publish",
    path: PATH,
    sha256: contentDigest(SOURCE),
    date: "2026-12-05",
    summary: "s",
    editorialReview: { by: "Editor", date: "2026-12-05" },
    religiousReview: { by: "Scholar", date: "2026-12-05" },
    ...over,
  };
}
function fullySigned(over: Partial<PublicationRecord> = {}) {
  return signRecord(signRecord(base(over), "pub", publisher.privateKey), "rel", scholar.privateKey);
}
const gate = (records: PublicationRecord[], source = SOURCE, path = PATH, status = "published") =>
  eligibility({ path, source, status, records, keys, religiousReviewRequired: true });

test("a human-signed record for the exact bytes publishes", () => {
  const r = gate([fullySigned()]);
  assert.deepEqual(r.reasons, []);
  assert.equal(r.publishable, true);
});

test("status: published alone does not publish", () => {
  assert.equal(gate([]).publishable, false);
});

test("an agent-written record with a status field and no signature is ignored", () => {
  const r = gate([{ ...base(), status: "published", signatures: [] } as unknown as PublicationRecord]);
  assert.equal(r.publishable, false);
  assert.match(r.reasons.join(" "), /no valid signature/);
});

test("supplying an owner role in the record grants nothing", () => {
  const forged = signRecord(base({ role: "owner", actor: "owner", roles: ["publisher"] } as never), "agent", outsider.privateKey);
  assert.equal(gate([forged]).publishable, false);
});

test("a key id that claims a trusted holder but signs with another key fails", () => {
  const forged = signRecord(base(), "pub", outsider.privateKey);
  assert.equal(gate([forged]).publishable, false);
});

test("religiousReviewDone: true is not religious review", () => {
  const r = gate([signRecord(base({ religiousReviewDone: true } as never), "pub", publisher.privateKey)]);
  assert.equal(r.publishable, false);
  assert.match(r.reasons.join(" "), /religious_reviewer role/);
});

test("moving a file into published/ without its own record withholds it", () => {
  const r = gate([fullySigned()], SOURCE, "content/journal/published/moved.md");
  assert.equal(r.publishable, false);
});

test("a draft status withholds even a signed file", () => {
  assert.equal(gate([fullySigned()], SOURCE, PATH, "draft").publishable, false);
});

test("any edit after signing makes the approval stale", () => {
  const r = gate([fullySigned()], SOURCE.replace("Body", "Body, edited"));
  assert.equal(r.publishable, false);
  assert.match(r.reasons.join(" "), /stale/);
});

test("editing a signed record's fields breaks its signature", () => {
  const rec = fullySigned();
  const tampered = { ...rec, path: "content/journal/published/other.md" };
  assert.equal(gate([tampered], SOURCE, "content/journal/published/other.md").publishable, false);
});

test("a revoked key no longer counts", () => {
  const r = eligibility({ path: PATH, source: SOURCE, status: "published", records: [fullySigned()], keys: [{ ...publisher.key, revoked: "2026-12-06" }, scholar.key], religiousReviewRequired: true });
  assert.equal(r.publishable, false);
});

test("a signed withdrawal takes the page down; a later signed correction restores it", () => {
  const withdraw = fullySigned({ kind: "withdraw", date: "2026-12-06" });
  assert.equal(gate([fullySigned(), withdraw]).publishable, false);
  const corrected = "---\nstatus: published\nslug: x\n---\nBody, corrected **(Qur'an 1:1)**\n";
  const correction = fullySigned({ kind: "correction", sha256: contentDigest(corrected), summary: "Fixed a reference" });
  const r = gate([fullySigned(), withdraw, correction], corrected);
  assert.equal(r.publishable, true);
  assert.equal(r.history.length, 3, "history keeps every signed record (auditable corrections)");
});

test("the signing script and the site agree on the signed bytes", () => {
  const rec = base();
  assert.equal(scriptDigest(SOURCE), contentDigest(SOURCE));
  const sig = crypto.sign(null, scriptPayload(rec), publisher.privateKey).toString("base64");
  const withScholar = signRecord({ ...rec, signatures: [{ keyId: "pub", signature: sig }] }, "rel", scholar.privateKey);
  assert.equal(gate([withScholar]).publishable, true);
});

test("the repository has no trusted keys yet, so nothing is public by default", () => {
  delete process.env.QP_EDITORIAL_TEST_KEYS;
  assert.deepEqual(JSON.parse(fs.readFileSync("content/editorial/trusted-keys.json", "utf8")), []);
  assert.equal(getPublishedJournalEntries().length, 0);
  const tahajjud = journalPublicationReport().find((r) => r.slug === "the-hour-when-the-sky-descends");
  assert.equal(tahajjud?.eligibility.publishable, false);
});

test("test keys work only in a local test build, never on Vercel", () => {
  process.env.QP_EDITORIAL_TEST_KEYS = "1";
  assert.equal(getPublishedJournalEntries().length, 1);
  process.env.VERCEL = "1";
  assert.equal(getPublishedJournalEntries().length, 0);
  delete process.env.VERCEL;
  delete process.env.QP_EDITORIAL_TEST_KEYS;
});

/* -- Citation targeting (Codex review of #15) ----------------------------- */

test("a quotation with two citations is held, and later markers keep their own numbers", () => {
  const body = [
    `> "Synthetic quotation." **(Qur'an 1:1)** and **(Qur'an 1:2)**`,
    `A paragraph. **(Sahih Muslim, no. 1)**`,
  ].join("\n\n");
  const notes = notesFor(body, []);
  assert.equal(parseBlock(body.split("\n\n")[0]).kind, "held-quote");
  assert.deepEqual(notes.map((n) => [n.n, n.block, n.citation.label]), [
    [1, 0, "Qur'an 1:1"],
    [2, 0, "Qur'an 1:2"],
    [3, 1, "Sahih Muslim, no. 1"],
  ]);
});

test("a citation inside a link label is not a marker and takes no number", () => {
  const notes = notesFor(`See [this **(Qur'an 2:1)**](https://example.org) then **(Qur'an 2:2)**`, []);
  assert.deepEqual(notes.map((n) => n.citation.label), ["Qur'an 2:2"]);
});

test("punctuation after a Qur'an citation holds the quotation instead of printing it", () => {
  assert.equal(parseBlock(`> "Synthetic quotation." **(Qur'an 17:79)**.`).kind, "held-quote");
  assert.equal(parseBlock(`> "Synthetic quotation." (Qur'an 17:79)`).kind, "held-quote");
  assert.equal(parseBlock(`> "Synthetic quotation." **(Qur'an 17:79)**`).kind, "quran-quote");
  assert.equal(parseBlock(`> "A reflection with no reference."`).kind, "quote");
});

test("a hadith note links only to the exact collection and number", () => {
  const refs = [{ label: "Sahih Muslim, no. 758 — x", url: "https://sunnah.com/muslim:758" }];
  const h = parseCitation("*Sahih Muslim*, no. 75", refs);
  assert.equal(h?.kind === "hadith" && h.url, undefined);
  const exact = parseCitation("*Sahih Muslim*, no. 758", refs);
  assert.equal(exact?.kind === "hadith" && exact.url, "https://sunnah.com/muslim:758");
});
