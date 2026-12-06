/**
 * Publication gate for repository content (QP-0203 editorial enforcement).
 *
 * Until reviewer accounts exist in Supabase, a page is public only when
 * humans have signed a publication record for the exact bytes of the file.
 *
 * Trust does not come from the checkout. The deployment's environment holds
 * the founder's ROOT public key(s) (QP_EDITORIAL_ROOT_KEYS, set by the
 * founder in Vercel for Production only). A signing key in
 * content/editorial/trusted-keys.json counts only if a root key has endorsed
 * it; an agent can add entries to that file but cannot endorse them. With no
 * root configured (previews, local builds, CI) nothing is trusted and nothing
 * is public.
 *
 * Per file, signed records form a hash chain (`previous` is the digest of the
 * prior record), so records cannot be reordered, and a withdrawal cannot be
 * hidden by moving an older approval after it. Deleting the newest record is
 * the one change a repository alone cannot detect: it shows as a deletion in
 * review, and the Supabase design moves the chain to an append-only table.
 *
 * Rules (all must hold):
 * - frontmatter `status: published` (necessary, never sufficient);
 * - the chain tip names this exact path and the current file digest;
 * - the tip is `publish` or `correction`, not `withdraw`;
 * - the tip is signed by a publisher key, and (when religious review is
 *   required, which is every Journal entry) by a DIFFERENT key holding the
 *   religious_reviewer role;
 * - the names in editorialReview.by / religiousReview.by are the holders of
 *   those signing keys, so the byline shows who actually signed.
 */
import crypto from "node:crypto";

export type EditorialRole = "publisher" | "editor" | "religious_reviewer";
const ROLES: readonly EditorialRole[] = ["publisher", "editor", "religious_reviewer"];

export interface TrustedKey {
  keyId: string;
  /** A real person, as endorsed by the founder's root key. */
  holder: string;
  roles: EditorialRole[];
  /** base64 of the SPKI DER encoding of an Ed25519 public key. */
  publicKey: string;
  /** Set (any date) when a key is retired: none of its signatures count. The
   * environment list QP_EDITORIAL_REVOKED_KEYS also revokes, and cannot be
   * rolled back by editing the repository. */
  revoked?: string | null;
  /** Root signature over the fields above (see keyPayload). */
  endorsement?: { rootKey: string; signature: string } | null;
}

export interface ReviewNote {
  by: string;
  date: string;
  scope?: string;
}

export interface PublicationRecord {
  kind: "publish" | "correction" | "withdraw";
  path: string;
  sha256: string;
  date: string;
  summary: string;
  editorialReview: ReviewNote | null;
  religiousReview: ReviewNote | null;
  /** Digest of the previous record for this path (recordDigest), or null. */
  previous: string | null;
  signatures: { keyId: string; signature: string }[];
  [extra: string]: unknown;
}

export interface SignedReview {
  editor: string;
  religious: string | null;
  date: string;
}

export interface Eligibility {
  publishable: boolean;
  reasons: string[];
  /** The verified chain for this path, oldest first. */
  history: PublicationRecord[];
  digest: string;
  /** Who signed the record that makes the page public. */
  review: SignedReview | null;
}

/* -- Canonical bytes -------------------------------------------------- */

function canonical(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("non-finite number");
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    return `{${Object.keys(obj)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical(obj[k])}`)
      .join(",")}}`;
  }
  throw new TypeError(`cannot sign a ${typeof value}`);
}

const SIGNED_FIELDS = ["kind", "path", "sha256", "date", "summary", "editorialReview", "religiousReview", "previous"] as const;

export function signedPayload(record: Pick<PublicationRecord, (typeof SIGNED_FIELDS)[number]>) {
  const picked: Record<string, unknown> = {};
  for (const f of SIGNED_FIELDS) picked[f] = record[f] ?? null;
  return Buffer.from(`qp-publication-v2\n${canonical(picked)}`, "utf8");
}

export function keyPayload(k: Pick<TrustedKey, "keyId" | "holder" | "roles" | "publicKey" | "revoked">) {
  return Buffer.from(
    `qp-editorial-key-v1\n${canonical({ keyId: k.keyId, holder: k.holder, roles: [...k.roles].sort(), publicKey: k.publicKey, revoked: k.revoked ?? null })}`,
    "utf8",
  );
}

/**
 * Digest of a record's signed payload, used to chain the next one. Signatures
 * are not part of it, so a second signer can sign a record without breaking
 * the link from its successor.
 */
export function recordDigest(r: Pick<PublicationRecord, (typeof SIGNED_FIELDS)[number]>) {
  return crypto.createHash("sha256").update(signedPayload(r)).digest("hex");
}

export function contentDigest(source: string) {
  return crypto.createHash("sha256").update(source.replace(/\r\n/g, "\n"), "utf8").digest("hex");
}

/* -- Validation --------------------------------------------------------- */

const DATE_SHAPE = /^\d{4}-\d{2}-\d{2}$/;
const DATE = { test: (v: string) => DATE_SHAPE.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v) };
const onlyKeys = (o: object, allowed: string[]) => Object.keys(o).every((k) => allowed.includes(k));
const HEX64 = /^[0-9a-f]{64}$/;
const isName = (v: unknown): v is string => typeof v === "string" && v.trim().length > 1 && v.length < 120;

function validReview(n: unknown, required: boolean): n is ReviewNote | null {
  if (n === null) return !required;
  if (!n || typeof n !== "object") return false;
  const r = n as Record<string, unknown>;
  return onlyKeys(r, ["by", "date", "scope"]) && isName(r.by) && typeof r.date === "string" && DATE.test(r.date) && (r.scope === undefined || typeof r.scope === "string");
}

const RECORD_FIELDS = ["kind", "path", "sha256", "date", "summary", "editorialReview", "religiousReview", "previous", "signatures"];

export function validRecord(r: unknown): r is PublicationRecord {
  if (!r || typeof r !== "object" || Array.isArray(r)) return false;
  const x = r as Record<string, unknown>;
  return (
    onlyKeys(x, RECORD_FIELDS) &&
    (x.kind === "publish" || x.kind === "correction" || x.kind === "withdraw") &&
    typeof x.path === "string" &&
    /^content\/[a-z0-9/_-]+\.md$/.test(x.path) &&
    typeof x.sha256 === "string" &&
    HEX64.test(x.sha256) &&
    typeof x.date === "string" &&
    DATE.test(x.date) &&
    typeof x.summary === "string" &&
    validReview(x.editorialReview, x.kind !== "withdraw") &&
    validReview(x.religiousReview, false) &&
    (x.previous === null || (typeof x.previous === "string" && HEX64.test(x.previous))) &&
    Array.isArray(x.signatures) &&
    x.signatures.every(
      (s) =>
        s &&
        typeof s === "object" &&
        onlyKeys(s, ["keyId", "signature"]) &&
        typeof (s as { keyId?: unknown }).keyId === "string" &&
        typeof (s as { signature?: unknown }).signature === "string",
    )
  );
}

/** Ed25519 only. Any other key type (RSA, EC, ...) is not a key here. */
function publicKeyOf(b64: string) {
  try {
    const k = crypto.createPublicKey({ key: Buffer.from(b64, "base64"), format: "der", type: "spki" });
    return k.asymmetricKeyType === "ed25519" ? k : null;
  } catch {
    return null;
  }
}

function verify(payload: Buffer, b64Key: string, sig: string) {
  const pub = publicKeyOf(b64Key);
  if (!pub) return false;
  try {
    return crypto.verify(null, payload, pub, Buffer.from(sig, "base64"));
  } catch {
    return false;
  }
}

/**
 * Keys from the register that a root key has endorsed. Endorsement is checked
 * first; then any public key or key id that appears more than once among the
 * endorsed keys is dropped entirely, so it cannot count twice and a rotation
 * cannot be ambiguous. Keys listed in `revoked` (from the environment, so a
 * revocation cannot be rolled back by editing the repository) never count.
 */
export function endorsedKeys(register: readonly TrustedKey[], rootKeys: readonly string[], revoked: readonly string[] = []): TrustedKey[] {
  const endorsed = register.filter(
    (k) =>
      !!k &&
      typeof k.keyId === "string" &&
      typeof k.publicKey === "string" &&
      isName(k.holder) &&
      Array.isArray(k.roles) &&
      k.roles.every((r) => ROLES.includes(r)) &&
      !k.revoked &&
      !revoked.includes(k.publicKey) &&
      !revoked.includes(k.keyId) &&
      !revoked.some((r) => rawKey(r) !== null && rawKey(r) === rawKey(k.publicKey)) &&
      rawKey(k.publicKey) !== null &&
      !!k.endorsement &&
      rawKey(k.endorsement.rootKey) !== null &&
      rootKeys.some((r) => rawKey(r) === rawKey(k.endorsement!.rootKey)) &&
      !rootKeys.some((r) => rawKey(r) === rawKey(k.publicKey)) &&
      verify(keyPayload(k), k.endorsement.rootKey, k.endorsement.signature),
  );
  const count = (f: (k: TrustedKey) => string) => {
    const m = new Map<string, number>();
    for (const k of endorsed) m.set(f(k), (m.get(f(k)) ?? 0) + 1);
    return m;
  };
  // Compare raw key bytes, so two encodings of one key are one key.
  const byKey = count((k) => rawKey(k.publicKey) as string);
  const byId = count((k) => k.keyId);
  return endorsed.filter((k) => byKey.get(rawKey(k.publicKey) as string) === 1 && byId.get(k.keyId) === 1);
}

/** Distinct keys whose signatures on this record verify (revocation by date). */
export function signersOf(record: PublicationRecord, keys: readonly TrustedKey[]): TrustedKey[] {
  const payload = signedPayload(record);
  const out: TrustedKey[] = [];
  for (const sig of record.signatures) {
    const key = keys.find((k) => k.keyId === sig.keyId);
    if (!key || out.includes(key)) continue;
    if (verify(payload, key.publicKey, sig.signature)) out.push(key);
  }
  return out;
}

/* -- The gate ------------------------------------------------------------ */

export interface GateInput {
  path: string;
  source: string;
  status: string | undefined;
  records: readonly unknown[];
  /**
   * The records in this file's own ledger (publication-records/<file>.json).
   * Every one must be a valid record for this exact path: a damaged or
   * re-pathed record in the ledger withholds the file instead of vanishing.
   */
  ledger?: readonly unknown[];
  /** Endorsed keys only (endorsedKeys). */
  keys: readonly TrustedKey[];
  religiousReviewRequired: boolean;
  /** Records naming this path found in another file's ledger. */
  misplaced?: number;
  /** Set when a ledger that matches no file holds malformed records. */
  ledgerStoreDamaged?: string;
}

/**
 * The chain for one path: genesis (previous=null) to tip, linked by the
 * digest of each record's signed fields. Fails closed: any record naming this
 * path that is malformed or not on the single chain makes the whole file
 * withheld (`broken`), so a damaged withdrawal can never revive an earlier
 * approval. Ancestors need no currently trusted signature: each is pinned by
 * the digest its successor signed, and only the tip must carry two trusted
 * signatures. So revoking a key withholds what it signed last, and a new
 * publisher recovers by signing a correction on top of the existing chain.
 */
export function chainFor(path: string, records: readonly unknown[], keys: readonly TrustedKey[]) {
  const named = records.filter((r) => !!r && typeof r === "object" && (r as { path?: unknown }).path === path);
  const valid = named.filter(validRecord);
  void keys;
  const chain: PublicationRecord[] = [];
  let prev: string | null = null;
  let forked = false;
  for (;;) {
    const next = valid.filter((r) => r.previous === prev);
    if (next.length > 1) forked = true;
    if (next.length !== 1) break;
    chain.push(next[0]);
    prev = recordDigest(next[0]);
  }
  const broken = named.length - chain.length;
  return { chain, forked, broken };
}

const normalizeHolder = (h: string) => h.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();

export function eligibility(input: GateInput): Eligibility {
  const digest = contentDigest(input.source);
  const reasons: string[] = [];
  if (input.status !== "published") reasons.push(`frontmatter status is "${input.status ?? "draft"}", not "published"`);
  if (input.keys.length === 0) reasons.push("no endorsed signing keys: this build has no editorial trust root (QP_EDITORIAL_ROOT_KEYS)");

  // One authoritative ledger per path: when the reader supplies this file's
  // ledger, only that ledger counts. Records naming this path anywhere else
  // (a renamed or misplaced ledger) withhold the file instead of feeding it.
  const { chain, forked, broken } = chainFor(input.path, input.ledger ?? input.records, input.keys);
  if ((input.misplaced ?? 0) > 0) reasons.push(`${input.misplaced} record(s) naming this file sit outside its own ledger: the file is withheld until a human repairs the ledgers`);
  if (input.ledgerStoreDamaged) reasons.push(`the ledger store is damaged (${input.ledgerStoreDamaged}): every file is withheld until a human repairs it`);
  if (forked) reasons.push("the record chain for this file forks (two records claim the same predecessor)");
  if (broken > 0) reasons.push(`${broken} record(s) for this file are malformed or off the chain: the file is withheld until a human repairs the records`);
  const foreign = (input.ledger ?? []).filter((r) => !validRecord(r) || r.path !== input.path).length;
  if (foreign > 0) reasons.push(`${foreign} record(s) in this file's ledger are malformed or name another path: the file is withheld until a human repairs the ledger`);

  const tip = chain[chain.length - 1];
  if (!tip) {
    reasons.push("no signed publication record for this file");
    return { publishable: false, reasons, history: chain, digest, review: null };
  }
  if (tip.kind === "withdraw") reasons.push(`withdrawn on ${tip.date}`);
  if (tip.sha256 !== digest) reasons.push("the file changed after the last signed record (approval is stale until a human signs this revision)");

  const signers = signersOf(tip, input.keys);
  // Match each role to the signer the record names, so the order of
  // signatures does not matter and the byline is the person who signed.
  const publisher = signers.find((k) => k.roles.includes("publisher") && k.holder === tip.editorialReview?.by);
  if (!publisher) reasons.push("the record must be signed by a publisher key whose holder is editorialReview.by");
  let religious: TrustedKey | undefined;
  if (input.religiousReviewRequired) {
    religious = signers.find((k) => k.roles.includes("religious_reviewer") && k.holder === tip.religiousReview?.by);
    if (!religious) reasons.push("religious review is required: a religious_reviewer key whose holder is religiousReview.by must sign");
    else if (publisher && normalizeHolder(religious.holder) === normalizeHolder(publisher.holder)) {
      reasons.push("the religious reviewer must be a different person from the publisher");
    }
  }
  const publishable = reasons.length === 0;
  return {
    publishable,
    reasons,
    history: chain,
    digest,
    review: publishable && publisher ? { editor: publisher.holder, religious: religious?.holder ?? null, date: tip.date } : null,
  };
}

/** Used by scripts and tests; never called by the site. */
export function signRecord(
  record: Omit<PublicationRecord, "signatures"> & { signatures?: PublicationRecord["signatures"] },
  keyId: string,
  privateKey: crypto.KeyObject,
): PublicationRecord {
  const signature = crypto.sign(null, signedPayload(record as PublicationRecord), privateKey).toString("base64");
  return { ...record, signatures: [...(record.signatures ?? []), { keyId, signature }] } as PublicationRecord;
}

export function endorseKey(k: Omit<TrustedKey, "endorsement">, rootPublicKey: string, rootPrivate: crypto.KeyObject): TrustedKey {
  return { ...k, endorsement: { rootKey: rootPublicKey, signature: crypto.sign(null, keyPayload(k), rootPrivate).toString("base64") } };
}

/**
 * Root keys from the environment. Comma-separated base64 SPKI.
 * On Vercel, only the Production environment may trust a root: previews and
 * development deployments publish nothing, whatever their environment holds.
 */
export function rootKeysFromEnv(env: Record<string, string | undefined> = process.env) {
  if ((env.VERCEL || env.VERCEL_ENV) && env.VERCEL_ENV !== "production") return [];
  return (env.QP_EDITORIAL_ROOT_KEYS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function revokedFromEnv(env: Record<string, string | undefined> = process.env) {
  return (env.QP_EDITORIAL_REVOKED_KEYS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Raw 32-byte Ed25519 key, so encodings of the same key compare equal. */
export function rawKey(b64: string) {
  const k = publicKeyOf(b64);
  return k ? k.export({ format: "jwk" }).x ?? null : null;
}
