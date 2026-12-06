#!/usr/bin/env node
/**
 * Human publication records (QP-0203). Run by a person, on their own machine,
 * with a private key that never enters the repository.
 *
 *   node scripts/editorial/publication.mjs status
 *       Every file in content/journal/published/ and why it is or is not public.
 *
 *   node scripts/editorial/publication.mjs keygen --out ~/.qp-editorial/<name>
 *       Makes an Ed25519 key pair, encrypted with a passphrase typed at a
 *       terminal (never an argument or environment variable). Prints the public entry to paste into
 *       content/editorial/trusted-keys.json (a reviewed, CODEOWNERS change).
 *
 *   node scripts/editorial/publication.mjs sign --file content/journal/published/x.md \
 *        --key ~/.qp-editorial/<name>.key --key-id <id> --kind publish \
 *        --summary "…" --editor "Name" [--religious "Name" --scope "…"] [--append]
 *       Signs a record for the file's current bytes and writes it (or adds a
 *       second signature with --append) to content/editorial/publication-records/<slug>.json.
 *
 * The payload format must match signedPayload() in lib/editorial/publication.ts;
 * tests/journal/publication.test.tsx checks that a record signed here verifies there.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const SIGNED_FIELDS = ["kind", "path", "sha256", "date", "summary", "editorialReview", "religiousReview"];

function canonical(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value ?? null);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(",")}}`;
}
export function signedPayload(record) {
  const picked = {};
  for (const f of SIGNED_FIELDS) picked[f] = record[f] ?? null;
  return Buffer.from(`qp-publication-v1\n${canonical(picked)}`, "utf8");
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
/**
 * Reads a passphrase from a real terminal without echo. Refuses when stdin is
 * not a TTY, so a script or an agent shell cannot feed it in a pipe.
 */
async function passphrase(prompt) {
  if (!process.stdin.isTTY) throw new Error("A passphrase must be typed at a terminal by the key holder (stdin is not a TTY).");
  process.stderr.write(prompt);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  let value = "";
  return new Promise((resolve, reject) => {
    process.stdin.on("data", (buf) => {
      for (const ch of buf.toString("utf8")) {
        if (ch === "\r" || ch === "\n") {
          process.stdin.setRawMode(false);
          process.stdin.pause();
          process.stderr.write("\n");
          return resolve(value);
        }
        if (ch === "\u0003") return reject(new Error("cancelled"));
        if (ch === "\u007f") value = value.slice(0, -1);
        else value += ch;
      }
    });
  });
}

const home = (p) => (p?.startsWith("~/") ? path.join(os.homedir(), p.slice(2)) : p);

async function main() {
  const a = args(process.argv.slice(2));
  const cmd = a._[0];
  if (cmd === "keygen") {
    const out = home(a.out);
    if (!out) throw new Error("--out is required");
    if (path.resolve(out).startsWith(process.cwd())) throw new Error("Keep private keys outside the repository");
    const pass = await passphrase("New passphrase for this signing key: ");
    if (pass.length < 12) throw new Error("Use a passphrase of at least 12 characters");
    if ((await passphrase("Repeat it: ")) !== pass) throw new Error("Passphrases differ");
    const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(`${out}.key`, privateKey.export({ format: "pem", type: "pkcs8", cipher: "aes-256-cbc", passphrase: pass }), { mode: 0o600 });
    const pub = publicKey.export({ format: "der", type: "spki" }).toString("base64");
    console.log(JSON.stringify({ keyId: path.basename(out), holder: "<your name>", roles: ["publisher"], publicKey: pub, revoked: null }, null, 2));
    console.error(`Private key written to ${out}.key (mode 600). Never commit it.`);
    return;
  }
  if (cmd === "sign") {
    const file = a.file;
    if (!file || !fs.existsSync(file)) throw new Error("--file must name an existing file");
    const keyFile = home(a.key);
    if (!keyFile || path.resolve(keyFile).startsWith(process.cwd())) throw new Error("--key must be a private key outside the repository");
    const privateKey = crypto.createPrivateKey({ key: fs.readFileSync(keyFile), passphrase: await passphrase(`Passphrase for ${path.basename(keyFile)}: `) });
    const source = fs.readFileSync(file, "utf8");
    const slug = path.basename(file, ".md");
    const recFile = path.join("content", "editorial", "publication-records", `${slug}.json`);
    const records = fs.existsSync(recFile) ? JSON.parse(fs.readFileSync(recFile, "utf8")) : [];
    let record;
    if (a.append) {
      record = records[records.length - 1];
      if (!record || record.sha256 !== digest(source)) throw new Error("--append needs a latest record for the current bytes of the file");
    } else {
      if (!a.summary || !a.editor) throw new Error("--summary and --editor are required");
      record = {
        kind: a.kind ?? "publish",
        path: file.split(path.sep).join("/"),
        sha256: digest(source),
        date: new Date().toISOString().slice(0, 10),
        summary: a.summary,
        editorialReview: { by: a.editor, date: new Date().toISOString().slice(0, 10) },
        religiousReview: a.religious ? { by: a.religious, date: new Date().toISOString().slice(0, 10), scope: a.scope ?? "" } : null,
        signatures: [],
      };
      records.push(record);
    }
    record.signatures.push({ keyId: a["key-id"], signature: crypto.sign(null, signedPayload(record), privateKey).toString("base64") });
    fs.mkdirSync(path.dirname(recFile), { recursive: true });
    fs.writeFileSync(recFile, `${JSON.stringify(records, null, 2)}\n`);
    console.log(`Signed ${record.kind} for ${record.path} (${record.sha256.slice(0, 12)}…) → ${recFile}`);
    return;
  }
  if (cmd === "status") {
    // Delegates to the site's own gate so the answer is the one the build uses.
    const { spawnSync } = await import("node:child_process");
    const r = spawnSync(
      process.execPath,
      ["--experimental-loader=./tests/cards/alias-loader.mjs", "--no-warnings", "-e",
        "import('@/lib/journal/content').then(m => { for (const r of m.journalPublicationReport()) console.log((r.eligibility.publishable ? 'PUBLIC   ' : 'WITHHELD ') + r.path + (r.eligibility.reasons.length ? '\\n  - ' + r.eligibility.reasons.join('\\n  - ') : '')); })"],
      { stdio: "inherit", env: process.env },
    );
    process.exit(r.status ?? 1);
  }
  console.log("usage: publication.mjs status | keygen --out <path> | sign --file <md> --key <pem> --key-id <id> …");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
