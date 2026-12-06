/**
 * Re-signs the TEST publication record for the Tahajjud essay so local
 * Playwright builds (`npm run build:test`, which trusts the synthetic test
 * root) can render the reading page. This record is a test fixture: it is
 * never trusted where the founder's root is configured, and it is not a
 * review of the essay. Run after editing the essay: node tests/fixtures/editorial/sign-fixtures.mjs
 */
import crypto from "node:crypto";
import fs from "node:fs";
import { digest, signedPayload } from "../../../scripts/editorial/publication.mjs";

const D = "tests/fixtures/editorial";
const { keys } = JSON.parse(fs.readFileSync(`${D}/test-private-keys.json`, "utf8"));
const file = "content/journal/published/the-hour-when-the-sky-descends.md";
const record = {
  kind: "publish",
  path: file,
  sha256: digest(fs.readFileSync(file, "utf8")),
  date: "2026-12-05",
  summary: "TEST FIXTURE ONLY. Not an editorial or religious review.",
  editorialReview: { by: "Test Publisher (synthetic)", date: "2026-12-05" },
  religiousReview: { by: "Test Religious Reviewer (synthetic)", date: "2026-12-05", scope: "none: test fixture" },
  previous: null,
  signatures: [],
};
for (const k of keys) {
  const pk = crypto.createPrivateKey({ key: Buffer.from(k.privateKey, "base64"), format: "der", type: "pkcs8" });
  record.signatures.push({ keyId: k.keyId, signature: crypto.sign(null, signedPayload(record), pk).toString("base64") });
}
fs.mkdirSync(`${D}/publication-records`, { recursive: true });
fs.writeFileSync(`${D}/publication-records/the-hour-when-the-sky-descends.test.json`, `${JSON.stringify([record], null, 2)}\n`);
console.log("signed test record", record.sha256.slice(0, 12));
