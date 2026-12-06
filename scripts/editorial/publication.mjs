#!/usr/bin/env node
/**
 * Human publication records (QP-0203). Run by a person, on their own machine,
 * with private keys that never enter the repository. Every private key is
 * encrypted with a passphrase typed at a terminal; piped input is refused.
 *
 *   status                          every Journal file and why it is or is not public
 *                                   (uses QP_EDITORIAL_ROOT_KEYS from the environment)
 *   keygen  --out <path>            new Ed25519 key pair (root or signing key)
 *   endorse --root <key> --entry <json-file>
 *                                   the FOUNDER's root key endorses a signing key entry
 *                                   {keyId, holder, roles, publicKey, revoked}; prints the
 *                                   entry to add to content/editorial/trusted-keys.json
 *   sign    --file <md> --key <key> --key-id <id> --kind publish|correction|withdraw
 *           --summary "…" --editor "<holder>" [--religious "<holder>" --scope "…"]
 *                                   adds a record to the file's chain and signs it
 *   sign    --file <md> --key <key> --key-id <id> --append
 *                                   a second signer (e.g. religious reviewer) signs the tip
 *
 * Production trusts only keys endorsed by the root public key(s) the founder
 * sets as QP_EDITORIAL_ROOT_KEYS in Vercel (Production environment only).
 * The payload format must match lib/editorial/publication.ts; the tests
 * check that a record signed here verifies there.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const SIGNED_FIELDS = ["kind", "path", "sha256", "date", "summary", "editorialReview", "religiousReview", "previous"];

function canonical(value) {
  if (value === null || value === undefined) return "null";
  if (typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("non-finite number");
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(",")}}`;
}
export function signedPayload(record) {
  const picked = {};
  for (const f of SIGNED_FIELDS) picked[f] = record[f] ?? null;
  return Buffer.from(`qp-publication-v2\n${canonical(picked)}`, "utf8");
}
export function keyPayload(k) {
  return Buffer.from(
    `qp-editorial-key-v1\n${canonical({ keyId: k.keyId, holder: k.holder, roles: [...k.roles].sort(), publicKey: k.publicKey, revoked: k.revoked ?? null })}`,
    "utf8",
  );
}
export function recordDigest(r) {
  return crypto.createHash("sha256").update(signedPayload(r)).digest("hex");
}
export function digest(source) {
  return crypto.createHash("sha256").update(source.replace(/\r\n/g, "\n"), "utf8").digest("hex");
}

function args(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) {
      const k = argv[i].slice(2);
      out[k] = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : true;
    } else out._.push(argv[i]);
  }
  return out;
}

async function passphrase(prompt) {
  if (!process.stdin.isTTY) throw new Error("A passphrase must be typed at a terminal by the key holder (stdin is not a TTY).");
  process.stderr.write(prompt);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  let value = "";
  return new Promise((resolve, reject) => {
    const onData = (buf) => {
      for (const ch of buf.toString("utf8")) {
        if (ch === "\r" || ch === "\n") {
          process.stdin.setRawMode(false);
          process.stdin.pause();
          process.stdin.off("data", onData);
          process.stderr.write("\n");
          return resolve(value);
        }
        if (ch === "\u0003") return reject(new Error("cancelled"));
        if (ch === "\u007f") value = value.slice(0, -1);
        else value += ch;
      }
    };
    process.stdin.on("data", onData);
  });
}

const home = (p) => (typeof p === "string" && p.startsWith("~/") ? path.join(os.homedir(), p.slice(2)) : p);
/** Resolves symlinks, so a link cannot place a key inside the checkout. */
function repoRoot() {
  let dir = fs.realpathSync(process.cwd());
  while (!fs.existsSync(path.join(dir, "package.json")) || !fs.existsSync(path.join(dir, "content", "editorial"))) {
    const up = path.dirname(dir);
    if (up === dir) return fs.realpathSync(process.cwd());
    dir = up;
  }
  return dir;
}
function outsideRepo(p) {
  const repo = repoRoot();
  try {
    if (fs.lstatSync(p).isSymbolicLink() && !fs.existsSync(p)) throw new Error("Refusing a dangling symlink as a key path");
  } catch (e) {
    if (e.message.startsWith("Refusing")) throw e;
  }
  let real;
  try {
    real = fs.realpathSync(p);
  } catch {
    real = path.join(fs.realpathSync(path.dirname(path.resolve(p))), path.basename(p));
  }
  if (real === repo || real.startsWith(repo + path.sep)) throw new Error("Keep private keys outside the repository");
  return real;
}
async function loadKey(file) {
  const real = outsideRepo(home(file));
  const key = crypto.createPrivateKey({ key: fs.readFileSync(real), passphrase: await passphrase(`Passphrase for ${path.basename(real)}: `) });
  if (key.asymmetricKeyType !== "ed25519") throw new Error(`${path.basename(real)} is a ${key.asymmetricKeyType} key; only Ed25519 keys sign publication records.`);
  return key;
}

async function main() {
  const a = args(process.argv.slice(2));
  const cmd = a._[0];
  const today = new Date().toISOString().slice(0, 10);

  if (cmd === "keygen") {
    if (!a.out) throw new Error("--out is required");
    const out = home(a.out);
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    outsideRepo(`${out}.key`);
    const pass = await passphrase("New passphrase for this key: ");
    if (pass.length < 12) throw new Error("Use a passphrase of at least 12 characters");
    if ((await passphrase("Repeat it: ")) !== pass) throw new Error("Passphrases differ");
    const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
    if (fs.existsSync(`${out}.key`)) throw new Error("A key already exists at that path");
    fs.writeFileSync(outsideRepo(`${out}.key`), privateKey.export({ format: "pem", type: "pkcs8", cipher: "aes-256-cbc", passphrase: pass }), { mode: 0o600 });
    console.log(publicKey.export({ format: "der", type: "spki" }).toString("base64"));
    console.error(`Encrypted private key written to ${out}.key. The line above is the public key.`);
    return;
  }

  if (cmd === "endorse") {
    const entry = JSON.parse(fs.readFileSync(a.entry, "utf8"));
    console.error(`About to endorse:\n  keyId  ${entry.keyId}\n  holder ${entry.holder}\n  roles  ${(entry.roles ?? []).join(", ")}\n  key    ${entry.publicKey}`);
    console.error("Run this only from a reviewed checkout of main: this script will hold your unlocked root key.");
    if ((await passphrase("Type the holder's name exactly to confirm: ")) !== entry.holder) throw new Error("Not confirmed; nothing was endorsed");
    const rootPriv = await loadKey(a.root);
    const rootPub = crypto.createPublicKey(rootPriv).export({ format: "der", type: "spki" }).toString("base64");
    const k = { keyId: entry.keyId, holder: entry.holder, roles: entry.roles, publicKey: entry.publicKey, revoked: entry.revoked ?? null };
    console.log(JSON.stringify({ ...k, endorsement: { rootKey: rootPub, signature: crypto.sign(null, keyPayload(k), rootPriv).toString("base64") } }, null, 2));
    return;
  }

  if (cmd === "sign") {
    const file = a.file;
    if (!file || !fs.existsSync(file)) throw new Error("--file must name an existing file");
    if (!a["key-id"]) throw new Error("--key-id is required");
    const repoPath = path.relative(repoRoot(), fs.realpathSync(file)).split(path.sep).join("/");
    // Read and fix the bytes BEFORE asking for the passphrase, and show them.
    const sha = digest(fs.readFileSync(file, "utf8"));
    const slug = path.basename(file, ".md");
    const recFile = path.join(repoRoot(), "content", "editorial", "publication-records", `${slug}.json`);
    const recordsRaw = fs.existsSync(recFile) ? fs.readFileSync(recFile, "utf8") : "[]";
    const records = JSON.parse(recordsRaw);
    const mine = records.filter((r) => r.path === repoPath);
    const leaves = mine.filter((r) => !mine.some((n) => n.previous === recordDigest(r)));
    if (leaves.length > 1) throw new Error("The record chain for this file has more than one tip; repair it before signing");
    const tip = leaves[0] ?? null;
    let record;
    if (a.append) {
      if (!tip || tip.path !== repoPath || tip.sha256 !== sha) throw new Error("--append needs a chain tip for this exact path and the file's current bytes");
      record = tip;
    } else {
      if (!a.summary || !a.editor) throw new Error("--summary and --editor are required");
      record = {
        kind: a.kind ?? "publish",
        path: repoPath,
        sha256: sha,
        date: today,
        summary: a.summary,
        editorialReview: { by: a.editor, date: today },
        religiousReview: a.religious ? { by: a.religious, date: today, ...(a.scope ? { scope: a.scope } : {}) } : null,
        previous: tip ? recordDigest(tip) : null,
        signatures: [],
      };
    }
    console.error(`Signing ${record.kind} for ${record.path}\n  sha256 ${record.sha256}\n  editor ${record.editorialReview?.by ?? "-"} · religious ${record.religiousReview?.by ?? "-"}`);
    const priv = await loadKey(a.key);
    if (digest(fs.readFileSync(file, "utf8")) !== sha) throw new Error("The file changed while waiting for the passphrase; nothing was signed");
    // One signer at a time: an exclusive lock file around check-and-write.
    fs.mkdirSync(path.dirname(recFile), { recursive: true });
    let lock;
    try {
      lock = fs.openSync(`${recFile}.lock`, "wx");
    } catch {
      throw new Error(`Another signing is in progress (${recFile}.lock exists). If it is stale, delete it and run again; nothing was signed.`);
    }
    process.on("exit", () => { try { fs.closeSync(lock); fs.unlinkSync(`${recFile}.lock`); } catch {} });
    const nowRaw = fs.existsSync(recFile) ? fs.readFileSync(recFile, "utf8") : "[]";
    if (nowRaw !== recordsRaw) throw new Error("The publication records changed while waiting for the passphrase (someone else signed). Run the command again; nothing was signed.");
    const signature = crypto.sign(null, signedPayload(record), priv).toString("base64");
    if (a.append) {
      // The tip's digest changes when it gains a signature; nothing points at it yet.
      record.signatures.push({ keyId: a["key-id"], signature });
    } else {
      record.signatures.push({ keyId: a["key-id"], signature });
      records.push(record);
    }
    fs.mkdirSync(path.dirname(recFile), { recursive: true });
    fs.writeFileSync(recFile, `${JSON.stringify(records, null, 2)}\n`);
    console.log(`Signed → ${recFile}`);
    return;
  }

  if (cmd === "status") {
    const { spawnSync } = await import("node:child_process");
    const r = spawnSync(
      process.execPath,
      ["--experimental-loader=./tests/cards/alias-loader.mjs", "--no-warnings", "-e",
        "import('@/lib/journal/content').then(m => { for (const r of m.journalPublicationReport()) console.log((r.eligibility.publishable ? 'PUBLIC   ' : 'WITHHELD ') + r.path + (r.eligibility.reasons.length ? '\\n  - ' + r.eligibility.reasons.join('\\n  - ') : '')); })"],
      { stdio: "inherit", env: process.env },
    );
    process.exit(r.status ?? 1);
  }
  console.log("usage: publication.mjs status | keygen | endorse | sign (see the header of this file)");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
