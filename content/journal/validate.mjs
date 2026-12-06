#!/usr/bin/env node
/**
 * The exact validation command content/journal/README.md documents, and
 * every content-prep agent (Prompt K) must run against every packet it
 * emits. Two layers:
 *
 * 1. JSON Schema (packet.schema.json) — structural/type rules, the
 *    inline-āyah-text guard, the cited/observed source-field rules.
 * 2. This script's own checks — cross-field rules draft-07 JSON Schema
 *    cannot express (claims must reference a real entries[].ordinal;
 *    citation_audit_log can never arrive pre-approved).
 *
 * Usage: node content/journal/validate.mjs <packet.json> [more.json ...]
 * Exit code 0 = every packet valid. Non-zero = at least one failed;
 * failures are printed to stderr, one packet's errors grouped together.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import Ajv from "ajv";
import addFormats from "ajv-formats";

const here = path.dirname(fileURLToPath(import.meta.url));
const schema = JSON.parse(readFileSync(path.join(here, "packet.schema.json"), "utf8"));

const ajv = new Ajv({ allErrors: true, strict: true });
addFormats(ajv);
const validateSchema = ajv.compile(schema);

/** Cross-field checks draft-07 JSON Schema has no way to express. */
export function extraChecks(packet) {
  const errors = [];
  if (!packet || typeof packet !== "object") return errors;

  const ordinals = new Set((packet.entries ?? []).map((e) => e.ordinal));
  for (const claim of packet.claims ?? []) {
    if (!ordinals.has(claim.entry_ordinal)) {
      errors.push(
        `claims: entry_ordinal ${claim.entry_ordinal} does not match any entries[].ordinal (claim: "${String(claim.claim).slice(0, 60)}")`,
      );
    }
  }

  for (const [i, row] of (packet.citation_audit_log ?? []).entries()) {
    if (row.approved === true) {
      errors.push(
        `citation_audit_log[${i}]: approved:true in a draft packet — approval is the human path, Hermes can never emit it`,
      );
    }
  }

  // Content contract: the id carries the series, so a packet cannot be filed
  // under one series and published under another.
  if (packet.content_id && !packet.content_id.startsWith(`qp-journal-${packet.series}-`)) {
    errors.push(`content_id: ${packet.content_id} does not match series "${packet.series}"`);
  }

  // The new contract (content_id present) must state its lifecycle state.
  if (packet.content_id && !packet.lifecycle_state) {
    errors.push("lifecycle_state: required for content-contract packets (content_id is set)");
  }

  // A packet that cites the Qur'an or hadith cannot claim it needs no review,
  // whatever lifecycle state it states or omits.
  const bodies = (packet.entries ?? []).map((e) => e.body_md ?? "").join("\n\n");
  const bodyAyat = [...bodies.matchAll(/\*\*\(\s*Qur['’ʼ]?[aā]n\s*(\d{1,3})\s*:\s*(\d{1,3})(?:\s*[–-]\s*(\d{1,3}))?\s*\)\*\*/gi)].map((m) => ({
    surah: Number(m[1]),
    from: Number(m[2]),
    to: Number(m[3] ?? m[2]),
    range: m[3] !== undefined,
  }));
  const HADITH = { "Sahih al-Bukhari": "bukhari", "Sahih Muslim": "muslim", "Sunan Abi Dawud": "abudawud", "Sunan Abu Dawud": "abudawud", "Jami` at-Tirmidhi": "tirmidhi", "Jami at-Tirmidhi": "tirmidhi", "Sunan an-Nasa'i": "nasai", "Sunan Ibn Majah": "ibnmajah" };
  // Link labels (e.g. a "## References" list) name sources; they are not citations.
  const prose = bodies.replace(/\[[^\]]*\]\([^)]*\)/g, "");
  const bodyHadith = [...prose.matchAll(/\*?(Sahih al-Bukhari|Sahih Muslim|Sunan Abi Dawud|Sunan Abu Dawud|Jami` at-Tirmidhi|Jami at-Tirmidhi|Sunan an-Nasa'i|Sunan Ibn Majah)\*?,\s*no\.\s*(\d{1,5})([a-z])?(?![\w])/g)].map((m) => ({ collection: HADITH[m[1]], number: Number(m[2]), id: `${m[2]}${m[3] ?? ""}` }));
  const cites = (packet.ayah_refs?.length ?? 0) + (packet.hadith_refs?.length ?? 0) + bodyAyat.length + bodyHadith.length;
  if (cites > 0 && packet.editorial_status === "clear" && !packet.review_reason) {
    errors.push("editorial_status: clear is not allowed for a packet that cites the Qur'an or hadith without a review_reason naming the religious review");
  }

  // Every citation in the body must be in the structured references, so the
  // reviewer checks the same list the reader sees.
  for (const a of bodyAyat) {
    if (a.range && a.to <= a.from) {
      errors.push(`body: Qur'an ${a.surah}:${a.from}–${a.to} is a descending or empty range`);
      continue;
    }
    for (let ayah = a.from; ayah <= a.to; ayah++) {
      if (!(packet.ayah_refs ?? []).some((r) => r.surah === a.surah && r.ayah === ayah)) {
        errors.push(`ayah_refs: body cites Qur'an ${a.surah}:${ayah} but ayah_refs does not list it`);
      }
    }
  }
  for (const h of bodyHadith) {
    if (!(packet.hadith_refs ?? []).some((r) => r.collection === h.collection && String(r.number) === h.id)) {
      errors.push(`hadith_refs: body cites ${h.collection} no. ${h.id} but hadith_refs does not list it`);
    }
  }

  // Reviewer identity comes only from a signed publication record
  // (lib/editorial/publication.ts), never from a packet an agent can write.
  if (packet.reviewer != null) {
    errors.push("reviewer: must be null in a packet; a reviewer is recorded by signing a publication record");
  }

  const seenOrdinals = new Set();
  for (const entry of packet.entries ?? []) {
    if (seenOrdinals.has(entry.ordinal)) {
      errors.push(`entries: duplicate ordinal ${entry.ordinal}`);
    }
    seenOrdinals.add(entry.ordinal);
  }

  return errors;
}

/** @returns {{valid: boolean, errors: string[]}} */
export function validatePacket(packet) {
  const schemaOk = validateSchema(packet);
  const schemaErrors = schemaOk
    ? []
    : validateSchema.errors.map((e) => `${e.instancePath || "(root)"} ${e.message}`);
  const extra = extraChecks(packet);
  const errors = [...schemaErrors, ...extra];
  return { valid: errors.length === 0, errors };
}

async function main() {
  const files = process.argv.slice(2);
  if (files.length === 0) {
    console.error("usage: node content/journal/validate.mjs <packet.json> [more.json ...]");
    process.exit(2);
  }

  let allValid = true;
  for (const file of files) {
    let packet;
    try {
      packet = JSON.parse(readFileSync(file, "utf8"));
    } catch (err) {
      console.error(`${file}: could not read/parse — ${err.message}`);
      allValid = false;
      continue;
    }
    const { valid, errors } = validatePacket(packet);
    if (valid) {
      console.log(`${file}: valid`);
    } else {
      allValid = false;
      console.error(`${file}: INVALID`);
      for (const e of errors) console.error(`  - ${e}`);
    }
  }

  process.exit(allValid ? 0 : 1);
}

// Only run as a CLI when invoked directly, not when imported by tests.
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
