/**
 * Publication gate for repository content (QP-0203 editorial enforcement).
 *
 * Until reviewer accounts exist in Supabase, a page is public only when a
 * human has signed a publication record for the exact bytes of the file.
 * Nothing an agent can write into the repository is enough on its own:
 *
 * - `status: published` in frontmatter is necessary but never sufficient;
 * - moving a file into `published/` does nothing without a record;
 * - a record's own fields (roles, "owner", `religiousReviewDone`, …) carry no
 *   authority: roles come only from the trusted-key register, and a record
 *   counts only if its Ed25519 signatures verify against those keys;
 * - a record names the SHA-256 of the file, so any later edit (substantive or
 *   not) makes the approval stale until a human signs the new revision;
 * - religious review is required for every Journal entry and needs a
 *   signature from a key that holds the `religious_reviewer` role.
 *
 * The private keys never enter the repository. The trusted-key register and
 * this file are listed in CODEOWNERS so that a change to who may publish is a
 * reviewed human change. Rendering, the sitemap and alternates all read
 * eligibility from here, so they cannot disagree.
 */
import crypto from "node:crypto";

export type EditorialRole = "publisher" | "editor" | "religious_reviewer";

export interface TrustedKey {
  keyId: string;
  /** A real person, written by that person or the founder. Never an agent. */
  holder: string;
  roles: EditorialRole[];
  /** base64 of the SPKI DER encoding of an Ed25519 public key. */
  publicKey: string;
  revoked?: string | null;
}

export interface ReviewNote {
  by: string;
  date: string;
  scope?: string;
}

export interface PublicationRecord {
  kind: "publish" | "correction" | "withdraw";
  /** Repository path of the file, forward slashes. */
  path: string;
  /** SHA-256 of the file's bytes (CRLF normalised to LF), hex. */
  sha256: string;
  date: string;
  summary: string;
  editorialReview: ReviewNote | null;
  religiousReview: ReviewNote | null;
  signatures: { keyId: string; signature: string }[];
  [extra: string]: unknown;
}

export interface Eligibility {
  publishable: boolean;
  reasons: string[];
  /** Records for this path, oldest first, whose signatures verified. */
  history: PublicationRecord[];
  digest: string;
}

/** The fields a signature covers, in a fixed order. Extra fields are ignored. */
const SIGNED_FIELDS = ["kind", "path", "sha256", "date", "summary", "editorialReview", "religiousReview"] as const;

function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value ?? null);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${canonical(obj[k])}`)
    .join(",")}}`;
}

export function signedPayload(record: Pick<PublicationRecord, (typeof SIGNED_FIELDS)[number]>) {
  const picked: Record<string, unknown> = {};
  for (const f of SIGNED_FIELDS) picked[f] = record[f] ?? null;
  return Buffer.from(`qp-publication-v1\n${canonical(picked)}`, "utf8");
}

export function contentDigest(source: string) {
  return crypto.createHash("sha256").update(source.replace(/\r\n/g, "\n"), "utf8").digest("hex");
}

function publicKeyOf(k: TrustedKey) {
  try {
    return crypto.createPublicKey({ key: Buffer.from(k.publicKey, "base64"), format: "der", type: "spki" });
  } catch {
    return null;
  }
}

/** Roles proven by valid signatures on this record (from the key register only). */
export function verifiedRoles(record: PublicationRecord, keys: readonly TrustedKey[]) {
  const roles = new Set<EditorialRole>();
  const signers: string[] = [];
  const payload = signedPayload(record);
  for (const sig of Array.isArray(record.signatures) ? record.signatures : []) {
    const key = keys.find((k) => k.keyId === sig.keyId && !k.revoked);
    const pub = key && publicKeyOf(key);
    if (!key || !pub || typeof sig.signature !== "string") continue;
    let ok = false;
    try {
      ok = crypto.verify(null, payload, pub, Buffer.from(sig.signature, "base64"));
    } catch {
      ok = false;
    }
    if (!ok) continue;
    signers.push(key.holder);
    for (const r of key.roles) roles.add(r);
  }
  return { roles, signers };
}

export interface GateInput {
  /** Repository path, e.g. content/journal/published/x.md */
  path: string;
  source: string;
  /** Parsed frontmatter `status`. */
  status: string | undefined;
  records: readonly PublicationRecord[];
  keys: readonly TrustedKey[];
  /** Journal entries always need religious review; other kinds may pass false. */
  religiousReviewRequired: boolean;
}

export function eligibility(input: GateInput): Eligibility {
  const digest = contentDigest(input.source);
  const reasons: string[] = [];
  if (input.status !== "published") reasons.push(`frontmatter status is "${input.status ?? "draft"}", not "published"`);

  const mine = input.records.filter((r) => r && r.path === input.path);
  const history = mine.filter((r) => verifiedRoles(r, input.keys).roles.size > 0);
  const unsigned = mine.length - history.length;
  if (unsigned > 0) reasons.push(`${unsigned} record(s) for this file have no valid signature from a trusted key and were ignored`);

  const latest = history[history.length - 1];
  if (!latest) {
    reasons.push("no signed publication record for this file");
    return { publishable: false, reasons, history, digest };
  }
  if (latest.kind === "withdraw") reasons.push(`withdrawn on ${latest.date}`);
  if (latest.sha256 !== digest) {
    reasons.push("the file changed after the last signed record (approval is stale until a human signs this revision)");
  }

  const { roles } = verifiedRoles(latest, input.keys);
  if (!roles.has("publisher")) reasons.push("the latest record is not signed by a key with the publisher role");
  if (!latest.editorialReview?.by) reasons.push("the latest record names no editorial reviewer");
  if (input.religiousReviewRequired) {
    if (!latest.religiousReview?.by) reasons.push("religious review is required and the record names no religious reviewer");
    if (!roles.has("religious_reviewer")) {
      reasons.push("religious review is required and the record is not signed by a key with the religious_reviewer role");
    }
  }
  return { publishable: reasons.length === 0, reasons, history, digest };
}

/** Used by the signing script; never called by the site. */
export function signRecord(
  record: Omit<PublicationRecord, "signatures"> & { signatures?: PublicationRecord["signatures"] },
  keyId: string,
  privateKey: crypto.KeyObject,
): PublicationRecord {
  const signature = crypto.sign(null, signedPayload(record as PublicationRecord), privateKey).toString("base64");
  return { ...record, signatures: [...(record.signatures ?? []), { keyId, signature }] } as PublicationRecord;
}
