/**
 * Negative tests for the publication gate (QP-0203 editorial enforcement).
 * Every way an agent could try to publish by editing repository files must
 * leave the page withheld; only records signed by root-endorsed human keys,
 * chained per file, count.
 */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import test from "node:test";

import {
  contentDigest,
  eligibility,
  endorseKey,
  endorsedKeys,
  keyPayload as libKeyPayload,
  recordDigest,
  rootKeysFromEnv,
  signedPayload,
  signRecord,
  type PublicationRecord,
  type TrustedKey,
} from "@/lib/editorial/publication";
import { editorialRegister, getPublishedJournalEntries, journalPublicationReport } from "@/lib/journal/content";
import { notesFor, parseBlock, parseCitation } from "@/lib/journal/citations";
import { digest as scriptDigest, keyPayload as scriptKeyPayload, recordDigest as scriptRecordDigest, signedPayload as scriptPayload } from "../../scripts/editorial/publication.mjs";

const der = (k: crypto.KeyObject) => k.export({ format: "der", type: "spki" }).toString("base64");
const root = crypto.generateKeyPairSync("ed25519");
const ROOT = der(root.publicKey);

function person(keyId: string, holder: string, roles: TrustedKey["roles"], by = root.privateKey, rootPub = ROOT) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
  const key = endorseKey({ keyId, holder, roles, publicKey: der(publicKey), revoked: null }, rootPub, by);
  return { key, privateKey };
}
const publisher = person("pub", "Editor Name", ["publisher", "editor"]);
const scholar = person("rel", "Scholar Name", ["religious_reviewer"]);
const register = [publisher.key, scholar.key];
const keys = endorsedKeys(register, [ROOT]);

const PATH = "content/journal/published/x.md";
const SOURCE = "---\nstatus: published\nslug: x\n---\nBody **(Qur'an 1:1)**\n";

function base(over: Partial<PublicationRecord> = {}): Omit<PublicationRecord, "signatures"> {
  return {
    kind: "publish",
    path: PATH,
    sha256: contentDigest(SOURCE),
    date: "2026-12-05",
    summary: "s",
    editorialReview: { by: "Editor Name", date: "2026-12-05" },
    religiousReview: { by: "Scholar Name", date: "2026-12-05" },
    previous: null,
    ...over,
  };
}
function fullySigned(over: Partial<PublicationRecord> = {}) {
  return signRecord(signRecord(base(over), "pub", publisher.privateKey), "rel", scholar.privateKey);
}
function after(prev: PublicationRecord, over: Partial<PublicationRecord> = {}) {
  return fullySigned({ previous: recordDigest(prev), ...over });
}
const gate = (records: unknown[], source = SOURCE, path = PATH, status = "published", k: TrustedKey[] = keys) =>
  eligibility({ path, source, status, records, keys: k, religiousReviewRequired: true });

test("a chained record signed by two endorsed humans for the exact bytes publishes", () => {
  const r = gate([fullySigned()]);
  assert.deepEqual(r.reasons, []);
  assert.deepEqual(r.review, { editor: "Editor Name", religious: "Scholar Name", date: "2026-12-05" });
});

test("status: published alone does not publish", () => {
  assert.equal(gate([]).publishable, false);
});

test("an agent-written record with a status field and no signature is ignored", () => {
  const r = gate([{ ...base(), status: "published", signatures: [] }]);
  assert.equal(r.publishable, false);
});

test("a key an agent adds to the register without a root endorsement counts for nothing", () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
  const rogue: TrustedKey = { keyId: "agent", holder: "Editor Name", roles: ["publisher", "religious_reviewer"], publicKey: der(publicKey), endorsement: null };
  assert.equal(endorsedKeys([...register, rogue], [ROOT]).some((k) => k.keyId === "agent"), false);
  const rec = signRecord(base(), "agent", privateKey);
  assert.equal(gate([rec], SOURCE, PATH, "published", endorsedKeys([...register, rogue], [ROOT])).publishable, false);
});

test("a key endorsed by a root the deployment does not trust counts for nothing", () => {
  const otherRoot = crypto.generateKeyPairSync("ed25519");
  const rogue = person("agent", "Editor Name", ["publisher"], otherRoot.privateKey, der(otherRoot.publicKey));
  assert.equal(endorsedKeys([rogue.key], [ROOT]).length, 0);
});

test("a build with no root configured trusts nothing", () => {
  assert.equal(endorsedKeys(register, []).length, 0);
  assert.match(gate([fullySigned()], SOURCE, PATH, "published", []).reasons.join(" "), /no endorsed signing keys/);
});

test("editing an endorsed entry (roles, holder) breaks its endorsement", () => {
  const widened = { ...scholar.key, roles: ["religious_reviewer", "publisher"] as TrustedKey["roles"] };
  assert.equal(endorsedKeys([publisher.key, widened], [ROOT]).some((k) => k.keyId === "rel"), false);
});

test("one key registered twice under two ids counts for neither", () => {
  const { endorsement: _e, ...rest } = publisher.key;
  const twin = endorseKey({ ...rest, keyId: "pub2" }, ROOT, root.privateKey);
  assert.equal(endorsedKeys([publisher.key, twin, scholar.key], [ROOT]).filter((k) => k.publicKey === publisher.key.publicKey).length, 0);
});

test("supplying an owner role or religiousReviewDone in a record grants nothing", () => {
  const r = gate([signRecord(base({ role: "owner", religiousReviewDone: true } as never), "pub", publisher.privateKey)]);
  assert.equal(r.publishable, false);
  assert.match(r.reasons.join(" "), /malformed/);
});

test("a key id that claims a trusted holder but signs with another key fails", () => {
  const { privateKey } = crypto.generateKeyPairSync("ed25519");
  assert.equal(gate([signRecord(signRecord(base(), "pub", privateKey), "rel", scholar.privateKey)]).publishable, false);
});

test("one person holding both roles cannot satisfy both signatures", () => {
  const both = person("both", "Same Person", ["publisher", "religious_reviewer"]);
  const k = endorsedKeys([both.key], [ROOT]);
  const rec = signRecord(base({ editorialReview: { by: "Same Person", date: "2026-12-05" }, religiousReview: { by: "Same Person", date: "2026-12-05" } }), "both", both.privateKey);
  assert.equal(gate([rec], SOURCE, PATH, "published", k).publishable, false);
});

test("reviewer names must be the holders of the keys that signed", () => {
  const r = gate([fullySigned({ religiousReview: { by: "Someone Else", date: "2026-12-05" } })]);
  assert.equal(r.publishable, false);
  assert.match(r.reasons.join(" "), /holder is religiousReview.by/);
});

test("moving a file into published/ without its own record withholds it", () => {
  assert.equal(gate([fullySigned()], SOURCE, "content/journal/published/moved.md").publishable, false);
});

test("a draft status withholds even a signed file", () => {
  assert.equal(gate([fullySigned()], SOURCE, PATH, "draft").publishable, false);
});

test("any edit after signing makes the approval stale", () => {
  const r = gate([fullySigned()], SOURCE.replace("Body", "Body, edited"));
  assert.match(r.reasons.join(" "), /stale/);
});

test("editing a signed record's fields breaks its signature", () => {
  const tampered = { ...fullySigned(), path: "content/journal/published/other.md" };
  assert.equal(gate([tampered], SOURCE, "content/journal/published/other.md").publishable, false);
});

test("malformed values (non-finite numbers, wrong types, unknown kinds) are rejected", () => {
  const rec = fullySigned();
  assert.equal(gate([{ ...rec, editorialReview: { by: 1e999, date: "2026-12-05" } }]).publishable, false);
  assert.equal(gate([{ ...rec, kind: "approve" }]).publishable, false);
  assert.equal(gate([{ ...rec, sha256: "x" }]).publishable, false);
});

test("a withdrawal cannot be undone by reordering records", () => {
  const first = fullySigned();
  const withdraw = after(first, { kind: "withdraw", date: "2026-12-06", religiousReview: null, editorialReview: { by: "Editor Name", date: "2026-12-06" } });
  assert.equal(gate([first, withdraw]).publishable, false);
  assert.equal(gate([withdraw, first]).publishable, false, "order in the file does not matter: the chain decides");
});

test("an old approval re-added after a withdrawal is off the chain and ignored", () => {
  const first = fullySigned();
  const withdraw = after(first, { kind: "withdraw", date: "2026-12-06", religiousReview: null, editorialReview: { by: "Editor Name", date: "2026-12-06" } });
  const copy = { ...first };
  assert.equal(gate([first, withdraw, copy]).publishable, false);
});

test("a fork (two records after the same predecessor) withholds the page", () => {
  const first = fullySigned();
  const a = after(first, { kind: "correction", summary: "a" });
  const b = after(first, { kind: "correction", summary: "b" });
  assert.match(gate([first, a, b]).reasons.join(" "), /forks/);
});

test("a signed correction after a withdrawal restores the page, with full history", () => {
  const first = fullySigned();
  const withdraw = after(first, { kind: "withdraw", date: "2026-12-06", religiousReview: null, editorialReview: { by: "Editor Name", date: "2026-12-06" } });
  const corrected = SOURCE.replace("Body", "Body, corrected");
  const correction = after(withdraw, { kind: "correction", sha256: contentDigest(corrected), date: "2026-12-07" });
  const r = gate([first, withdraw, correction], corrected);
  assert.equal(r.publishable, true);
  assert.equal(r.history.length, 3);
});

test("a revoked key never counts, whether marked in the register or in the deployment environment", () => {
  const { endorsement: _e, ...rest } = publisher.key;
  const marked = endorsedKeys([endorseKey({ ...rest, revoked: "2026-12-05" }, ROOT, root.privateKey), scholar.key], [ROOT]);
  assert.equal(gate([fullySigned()], SOURCE, PATH, "published", marked).publishable, false);
  const older = fullySigned({ date: "2026-12-04", editorialReview: { by: "Editor Name", date: "2026-12-04" } });
  assert.equal(gate([older], SOURCE, PATH, "published", marked).publishable, false, "revocation is not date-scoped: dates are signer-chosen");
  for (const id of [publisher.key.publicKey, "pub"]) {
    const envRevoked = endorsedKeys(register, [ROOT], [id]);
    assert.equal(gate([fullySigned()], SOURCE, PATH, "published", envRevoked).publishable, false);
  }
});

test("the signing script and the site agree on every signed byte", () => {
  const rec = base();
  assert.equal(scriptDigest(SOURCE), contentDigest(SOURCE));
  assert.deepEqual(scriptKeyPayload(publisher.key), libKeyPayload(publisher.key));
  assert.deepEqual(scriptPayload(rec), signedPayload(rec as PublicationRecord));
  const sig = crypto.sign(null, scriptPayload(rec), publisher.privateKey).toString("base64");
  const signed = signRecord({ ...rec, signatures: [{ keyId: "pub", signature: sig }] }, "rel", scholar.privateKey);
  assert.equal(gate([signed]).publishable, true);
  assert.equal(scriptRecordDigest(signed), recordDigest(signed));
});

test("appending a signature does not change a record's chain digest; signature order is irrelevant", () => {
  const one = signRecord(base(), "pub", publisher.privateKey);
  const two = signRecord(one, "rel", scholar.privateKey);
  assert.equal(recordDigest(one), recordDigest(two));
  const reversed = { ...two, signatures: [...two.signatures].reverse() };
  assert.equal(gate([reversed]).publishable, true);
});

test("a withdrawal that fails validation still withholds: the chain fails closed", () => {
  const first = fullySigned();
  const badWithdraw = { ...after(first, { kind: "withdraw", date: "2026-12-06", religiousReview: null, editorialReview: { by: "Editor Name", date: "2026-12-06" } }), signatures: [] };
  assert.equal(gate([first, badWithdraw]).publishable, false);
});

test("a damaged or re-pathed record in the file's own ledger withholds it", () => {
  const first = fullySigned();
  const withdraw = after(first, { kind: "withdraw", date: "2026-12-06", religiousReview: null, editorialReview: { by: "Editor Name", date: "2026-12-06" } });
  const damaged = { ...withdraw, path: undefined };
  const moved = { ...withdraw, path: "content/journal/published/other.md" };
  for (const bad of [damaged, moved, { junk: true }]) {
    const r = eligibility({ path: PATH, source: SOURCE, status: "published", records: [first, bad], ledger: [first, bad], keys, religiousReviewRequired: true });
    assert.equal(r.publishable, false);
  }
});

test("revoking a publisher does not strand history: a new publisher signs a correction on the chain", () => {
  const first = fullySigned();
  const { endorsement: _e, ...rest } = publisher.key;
  const next = person("pub-new", "New Editor", ["publisher"]);
  const k = endorsedKeys([endorseKey({ ...rest, revoked: "2026-12-06" }, ROOT, root.privateKey), scholar.key, next.key], [ROOT]);
  assert.equal(gate([first], SOURCE, PATH, "published", k).publishable, false, "what the revoked key signed last is withheld");
  const correction = signRecord(
    signRecord(base({ previous: recordDigest(first), kind: "correction", date: "2026-12-07", editorialReview: { by: "New Editor", date: "2026-12-07" } }), "pub-new", next.privateKey),
    "rel",
    scholar.privateKey,
  );
  const r = gate([first, correction], SOURCE, PATH, "published", k);
  assert.equal(r.publishable, true);
  assert.equal(r.history.length, 2);
});

test("unknown top-level fields make a record malformed", () => {
  assert.equal(gate([{ ...fullySigned(), extra: 1 }]).publishable, false);
});

test("two encodings of the same public key count as one key, so neither counts", () => {
  const { endorsement: _e, ...rest } = publisher.key;
  // Same DER bytes, different base64 text (a line break the decoder ignores).
  const respelled = publisher.key.publicKey.slice(0, 20) + "\n" + publisher.key.publicKey.slice(20);
  const alt = endorseKey({ ...rest, keyId: "pub-alt", publicKey: respelled }, ROOT, root.privateKey);
  const k = endorsedKeys([publisher.key, alt, scholar.key], [ROOT]);
  assert.equal(k.some((x) => x.keyId === "pub" || x.keyId === "pub-alt"), false);
});

test("a child record signed only by the religious reviewer withholds the page", () => {
  const first = fullySigned();
  const child = signRecord(base({ previous: recordDigest(first), kind: "correction", summary: "rel only" }), "rel", scholar.privateKey);
  assert.equal(gate([first, child]).publishable, false);
});

test("two keys held by one person cannot sign as two people", () => {
  const twin = person("rel2", "editor  NAME", ["religious_reviewer"]);
  const k = endorsedKeys([publisher.key, twin.key], [ROOT]);
  const rec = signRecord(
    signRecord(base({ religiousReview: { by: "editor  NAME", date: "2026-12-05" } }), "pub", publisher.privateKey),
    "rel2",
    twin.privateKey,
  );
  assert.equal(gate([rec], SOURCE, PATH, "published", k).publishable, false);
});

test("duplicate key ids among endorsed keys count for neither", () => {
  const impostor = person("pub", "Other Person", ["publisher"]);
  const k = endorsedKeys([publisher.key, impostor.key, scholar.key], [ROOT]);
  assert.equal(k.some((x) => x.keyId === "pub"), false);
});

test("previews and development deployments trust no root", () => {
  assert.deepEqual(rootKeysFromEnv({ QP_EDITORIAL_ROOT_KEYS: ROOT, VERCEL: "1", VERCEL_ENV: "preview" }), []);
  assert.deepEqual(rootKeysFromEnv({ QP_EDITORIAL_ROOT_KEYS: ROOT, VERCEL_ENV: "development" }), []);
  assert.deepEqual(rootKeysFromEnv({ QP_EDITORIAL_ROOT_KEYS: ROOT, VERCEL: "1", VERCEL_ENV: "production" }), [ROOT]);
});

test("a root set in a .env file in the checkout makes the build refuse", () => {
  const f = ".env.qp-test-root";
  fs.writeFileSync(f, `QP_EDITORIAL_ROOT_KEYS=${ROOT}\n`);
  try {
    assert.throws(() => editorialRegister({}), /\.env file/);
  } finally {
    fs.unlinkSync(f);
  }
});

test("without a root in the environment, nothing in the repository is public", () => {
  const { keys: k } = editorialRegister({});
  assert.equal(k.length, 0);
  delete process.env.QP_EDITORIAL_ROOT_KEYS;
  assert.equal(getPublishedJournalEntries().length, 0);
  const tahajjud = journalPublicationReport().find((r) => r.slug === "the-hour-when-the-sky-descends");
  assert.equal(tahajjud?.eligibility.publishable, false);
});

test("the synthetic test root publishes the fixture locally and refuses hosted builds", () => {
  const testRoot = JSON.parse(fs.readFileSync("tests/fixtures/editorial/test-root.json", "utf8")).publicKey;
  process.env.QP_EDITORIAL_ROOT_KEYS = testRoot;
  const entries = getPublishedJournalEntries();
  assert.equal(entries.length, 1);
  assert.equal(entries[0].signedReview?.editor, "Test Publisher (synthetic)");
  assert.throws(() => editorialRegister({ QP_EDITORIAL_ROOT_KEYS: testRoot, VERCEL: "1" }), /test root/);
  assert.throws(() => editorialRegister({ QP_EDITORIAL_ROOT_KEYS: testRoot, VERCEL_ENV: "preview" }), /test root/);
  delete process.env.QP_EDITORIAL_ROOT_KEYS;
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

test("a curly apostrophe is the same citation; a spaced one cannot slip a quotation through", () => {
  assert.equal(parseBlock(`> "Synthetic quotation." **(Qur’an 17:79)**`).kind, parseBlock(`> "Synthetic quotation." **(Qur'an 17:79)**`).kind);
  assert.notEqual(parseBlock(`> "Synthetic quotation." **(Qur’an 17:79)**`).kind, "quote");
  assert.equal(parseBlock(`> "Synthetic quotation." **( Qur'an 17:79)**`).kind, "held-quote");
});

test("hadith links match letter suffixes exactly", () => {
  const refs = [{ label: "Sahih Muslim, no. 758b — x", url: "https://example.org/758b" }];
  const a = parseCitation("*Sahih Muslim*, no. 758a", refs);
  assert.equal(a?.kind === "hadith" && a.url, undefined);
  const b = parseCitation("*Sahih Muslim*, no. 758b", refs);
  assert.equal(b?.kind === "hadith" && b.url, "https://example.org/758b");
});

// --- Final review (Codex 15-01, 15-02) -------------------------------------

test("only the file's own ledger counts: an approval in a renamed ledger does not publish", () => {
  const first = fullySigned();
  // The reader found no ledger under this file's name; the approval sits in
  // the global pool (a renamed ledger). It must not count.
  const r = eligibility({ path: PATH, source: SOURCE, status: "published", records: [first], ledger: [], keys, religiousReviewRequired: true });
  assert.equal(r.publishable, false);
  assert.ok(r.reasons.some((x) => /no signed publication record/.test(x)));
});

test("records naming a file from another ledger withhold it", () => {
  const first = fullySigned();
  const r = eligibility({ path: PATH, source: SOURCE, status: "published", records: [first], ledger: [first], misplaced: 1, keys, religiousReviewRequired: true });
  assert.equal(r.publishable, false);
  assert.ok(r.reasons.some((x) => /outside its own ledger/.test(x)));
});

test("reader: a renamed ledger holding a damaged withdrawal withholds every file", () => {
  const dir = "tests/fixtures/editorial/publication-records";
  const renamed = `${dir}/renamed-ledger.test.json`;
  const misplaced = `${dir}/someone-else.test.json`;
  fs.writeFileSync(renamed, JSON.stringify([{ kind: "withdraw", sha256: "0".repeat(64), previous: null, signatures: [] }]));
  try {
    const t = journalPublicationReport().find((x) => x.slug === "the-hour-when-the-sky-descends");
    assert.ok(t);
    assert.equal(t.eligibility.publishable, false);
    assert.ok(t.eligibility.reasons.some((x) => /ledger store is damaged \(renamed-ledger\)/.test(x)));
  } finally {
    fs.unlinkSync(renamed);
  }
  fs.writeFileSync(misplaced, JSON.stringify([{ ...base({ path: "content/journal/published/the-hour-when-the-sky-descends.md" }), signatures: [] }]));
  try {
    const t = journalPublicationReport().find((x) => x.slug === "the-hour-when-the-sky-descends");
    assert.ok(t?.eligibility.reasons.some((x) => /outside its own ledger/.test(x)));
  } finally {
    fs.unlinkSync(misplaced);
  }
});

test("only Ed25519 keys count: an RSA signer key or an RSA root is refused", () => {
  const rsa = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  const rsaKey = endorseKey({ keyId: "rsa", holder: "Rsa Holder", roles: ["publisher"], publicKey: der(rsa.publicKey), revoked: null }, ROOT, root.privateKey);
  assert.deepEqual(endorsedKeys([rsaKey], [ROOT]).map((k) => k.keyId), []);
  const rsaRootPub = der(rsa.publicKey);
  const signer = crypto.generateKeyPairSync("ed25519");
  const viaRsaRoot = endorseKey({ keyId: "e", holder: "Ed Holder", roles: ["publisher"], publicKey: der(signer.publicKey), revoked: null }, rsaRootPub, rsa.privateKey);
  assert.deepEqual(endorsedKeys([viaRsaRoot], [rsaRootPub]).map((k) => k.keyId), []);
});
