#!/usr/bin/env node
/**
 * QP-0202 controlled import of the archived knowledge graph (Qp-tree-archive)
 * into the knowledge tables, in REVIEW state only.
 *
 *   node scripts/knowledge/import-archive.mjs --archive <dir> [--sample mizan|all]
 *        [--apply] [--report <file.json>]
 *   node scripts/knowledge/import-archive.mjs --rollback <batch-uuid>
 *
 * Dry run is the default: nothing is written, the report says what would be.
 * --apply writes to the database named by SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY
 * and refuses anything that is not a local address unless
 * QP_IMPORT_ALLOW_REMOTE=yes (a founder decision, never an agent's).
 *
 * What is imported: ids, kinds, English titles, short Arabic labels,
 * transliterations, relation types, confidence, the stated basis, and
 * references. What is NOT imported: verse Arabic, verse translations, verse
 * transliterations (āyah text comes only from the verified Quran interface),
 * and revelation-period labels (unsourced claims). Archive summaries become
 * research notes marked ai_generated + interpretation, never node facts.
 * Every row lands unreviewed; the database refuses anything else.
 */
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync, mkdtempSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";

const RELATIONS = new Set([
  "mentions", "commands", "prohibits", "explains", "clarifies", "fulfilled_by", "connected_to",
  "example_of", "contrasts_with", "supports", "references", "revealed_after", "revealed_before",
  "related_to", "derived_from", "contains", "has_root", "teacher_of", "authored", "lived_in",
  "occurred_in", "during_period",
]);
const KIND = {
  concept: "concept", verse: "verse_ref", surah: "surah", person: "figure", nation: "nation",
  place: "place", event: "event", law: "law", practice: "practice", book: "work",
  scholar: "figure", tafsir: "work", hadith: "hadith_ref",
};
const CONFIDENCE = new Set(["settled", "likely", "contested"]);
const SOURCE_KIND = new Set(["quran", "tafsir", "hadith", "lexicon", "scholarship"]);
const ID_RE = /^[a-z]{1,4}:[A-Za-z0-9._:-]{1,80}$/;

/** Site records (lib/knowledge) that the import must join, not duplicate. */
const SITE_PRINCIPLES = { "c:mizan": { slug: "al-mizan", kind: "principle" } };
const SITE_EXTRA = {
  nodes: [
    { id: "w:mizan", kind: "word", slug: "mizan", title: "mīzān (balance)", arabic: "مِيزَان",
      transliteration: "mīzān", provenanceNote: "site vocabulary record w-mizan (prototype p01, awaiting review)" },
    { id: "r:wzn", kind: "root", slug: null, title: "Root w-z-n", arabic: "و ز ن", transliteration: "w-z-n",
      provenanceNote: "site principle record p01 root_letters (awaiting review)" },
  ],
  word: { id: "w:mizan", arabic: "مِيزَان", transliteration: "mīzān", root: "r:wzn", gloss: null },
  root: { id: "r:wzn", letters: "و ز ن" },
  edges: [
    { source: "w:mizan", target: "r:wzn", type: "has_root", confidence: "settled",
      basis: "Morphology of mīzān (mif'āl pattern of w-z-n); to be confirmed by a reviewer against a lexicon." },
    { source: "w:mizan", target: "c:mizan", type: "connected_to", confidence: "settled",
      basis: "The principle Al-Mīzān is named by this word (site record p01)." },
  ],
};

function args(argv) {
  const out = { sample: "mizan", apply: false };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--apply") out.apply = true;
    else if (a === "--archive") out.archive = argv[++i];
    else if (a === "--sample") out.sample = argv[++i];
    else if (a === "--report") out.report = argv[++i];
    else if (a === "--rollback") out.rollback = argv[++i];
    else throw new Error(`unknown argument ${a}`);
  }
  return out;
}

export async function loadArchive(dir) {
  const root = resolve(dir);
  const out = mkdtempSync(join(tmpdir(), "qp-archive-"));
  const outfile = join(out, "graph.mjs");
  await build({
    entryPoints: [join(root, "data/index.ts")], bundle: true, format: "esm", platform: "node",
    outfile, absWorkingDir: root, tsconfig: join(root, "tsconfig.json"), logLevel: "error",
  });
  const mod = await import(pathToFileURL(outfile).href);
  const files = readdirSync(join(root, "data")).filter((f) => f.endsWith(".ts")).sort();
  const h = createHash("sha256");
  for (const f of files) h.update(f).update(readFileSync(join(root, "data", f)));
  return { nodes: mod.allNodes, edges: mod.allEdges, revision: `data-sha256:${h.digest("hex")}` };
}

/** Pick a representative sample: Al-Mīzān's neighbourhood plus one scholar. */
export function selectSample(archive, sample) {
  if (sample === "all") return new Set(archive.nodes.map((n) => n.id));
  if (sample !== "mizan") throw new Error(`unknown sample ${sample}`);
  const ids = new Set(["c:mizan", "sc:tabari"]);
  for (const e of archive.edges) {
    if (e.source === "c:mizan") ids.add(e.target);
    if (e.target === "c:mizan") ids.add(e.source);
  }
  return ids;
}

const edgeKey = (e) => `${e.source}->${e.target}:${e.type}`;

/** Build the import plan and report. Pure: no I/O. */
export function plan(archive, ids, { revision }) {
  const report = {
    source: "Qp-tree-archive", revision, sample: [...ids].sort(),
    counts: {}, duplicates: [], invalid: [], missingSources: [], notImported: [],
    aiLabelled: 0, skippedEdges: [], conflicts: [],
  };
  const seen = new Map();
  const nodes = [], words = [], roots = [], verseRefs = [], historical = [], notes = [];
  const sources = new Map(), nodeSources = [];

  for (const n of archive.nodes) {
    if (!ids.has(n.id)) continue;
    if (seen.has(n.id)) { report.duplicates.push({ id: n.id, reason: "id appears twice in the archive" }); continue; }
    seen.set(n.id, n);
    if (!ID_RE.test(n.id)) { report.invalid.push({ id: n.id, reason: "id does not match the graph id pattern" }); continue; }
    const site = SITE_PRINCIPLES[n.id];
    const kind = site?.kind ?? KIND[n.type];
    if (!kind) { report.invalid.push({ id: n.id, reason: `unknown node type ${n.type}` }); continue; }
    const row = {
      graph_id: n.id, kind, slug: site?.slug ?? null, title_en: n.title,
      arabic_label: null, transliteration: null, summary: null, provenance: "archive_import",
    };
    if (kind === "verse_ref") {
      const v = n.verses?.[0];
      const expect = v ? `v:${v.surah}:${v.ayah}${v.through && v.through > v.ayah ? `-${v.through}` : ""}` : null;
      if (!v || expect !== n.id) { report.invalid.push({ id: n.id, reason: `verse id does not match its reference (${expect})` }); continue; }
      verseRefs.push({ graph_id: n.id, surah: v.surah, ayah_from: v.ayah, ayah_to: v.through ?? v.ayah });
      for (const f of ["arabic", "translation", "transliteration"]) {
        if (n[f]) report.notImported.push({ id: n.id, field: f, reason: "āyah text is retrieved by reference only" });
      }
    } else {
      if (n.arabic && n.arabic.length <= 40) row.arabic_label = n.arabic;
      else if (n.arabic) report.notImported.push({ id: n.id, field: "arabic", reason: "longer than a label" });
      if (n.transliteration && n.transliteration.length <= 80) row.transliteration = n.transliteration;
    }
    if (n.revelation) report.notImported.push({ id: n.id, field: "revelation", reason: "period label without a cited source" });
    if (n.summary) {
      notes.push({ node_id: n.id, body: n.summary, claim_kind: "interpretation", provenance: "ai_generated" });
      report.aiLabelled++;
    }
    if (!n.references?.length) report.missingSources.push(n.id);
    for (const r of n.references ?? []) {
      if (!SOURCE_KIND.has(r.kind)) { report.invalid.push({ id: n.id, reason: `unknown reference kind ${r.kind}` }); continue; }
      if (r.url && !r.url.startsWith("https://")) { report.invalid.push({ id: n.id, reason: `non-https url ${r.url}` }); continue; }
      const key = `${r.kind}|${r.citation}`;
      if (!sources.has(key)) sources.set(key, { kind: r.kind, citation: r.citation, url: r.url ?? null, provenance: "archive_import" });
      nodeSources.push({ node_id: n.id, source_key: key, locator: r.note ?? null });
    }
    nodes.push(row);
  }

  // Site records that join the graph (word and root for Al-Mīzān).
  if (ids.has("c:mizan")) {
    for (const x of SITE_EXTRA.nodes) {
      nodes.push({ graph_id: x.id, kind: x.kind, slug: x.slug, title_en: x.title, arabic_label: x.arabic,
        transliteration: x.transliteration, summary: null, provenance: "archive_import" });
      report.missingSources.push(x.id);
    }
    roots.push({ graph_id: SITE_EXTRA.root.id, letters: SITE_EXTRA.root.letters });
    words.push({ graph_id: SITE_EXTRA.word.id, arabic: SITE_EXTRA.word.arabic, transliteration: SITE_EXTRA.word.transliteration,
      root_id: SITE_EXTRA.word.root, gloss_en: null, occurrences: null, occurrences_verified_by: null });
  }
  for (const n of nodes) {
    if (n.kind === "figure" || n.kind === "place" || n.kind === "event" || n.kind === "period") {
      historical.push({ graph_id: n.graph_id }); // dates left empty: no sourced dates in the archive
    }
  }

  const nodeIds = new Set(nodes.map((n) => n.graph_id));
  const edgeSeen = new Set();
  const edges = [];
  for (const e of [...archive.edges, ...(ids.has("c:mizan") ? SITE_EXTRA.edges : [])]) {
    if (!nodeIds.has(e.source) || !nodeIds.has(e.target)) {
      if (ids.has(e.source) || ids.has(e.target)) report.skippedEdges.push({ edge: edgeKey(e), reason: "endpoint outside the sample" });
      continue;
    }
    const key = edgeKey(e);
    if (edgeSeen.has(key)) { report.duplicates.push({ id: key, reason: "same source, target and relation twice" }); continue; }
    edgeSeen.add(key);
    if (!RELATIONS.has(e.type)) { report.invalid.push({ id: key, reason: `relation ${e.type} is not allowed` }); continue; }
    if (!CONFIDENCE.has(e.confidence)) { report.invalid.push({ id: key, reason: `confidence ${e.confidence}` }); continue; }
    if (!e.basis || e.basis.length < 3) { report.invalid.push({ id: key, reason: "edge without a basis" }); continue; }
    const derived = String(e.id ?? "").startsWith("derived:");
    edges.push({
      archive_edge_id: key, from_id: e.source, to_id: e.target, relation: e.type, confidence: e.confidence,
      basis: e.basis, claim_kind: derived ? "verified_fact" : "interpretation", provenance: "archive_import",
    });
    if (!e.references?.length) report.missingSources.push(key);
  }

  report.counts = {
    nodes: nodes.length, words: words.length, roots: roots.length, verseRefs: verseRefs.length,
    historical: historical.length, edges: edges.length, sources: sources.size,
    nodeSources: nodeSources.length, notes: notes.length,
  };
  return { report, rows: { nodes, words, roots, verseRefs, historical, edges, sources: [...sources.entries()], nodeSources, notes } };
}

function client() {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for --apply/--rollback");
  const host = new URL(url).hostname;
  if (!["127.0.0.1", "localhost", "::1"].includes(host) && process.env.QP_IMPORT_ALLOW_REMOTE !== "yes") {
    throw new Error(`refusing to write to ${host}: only a local database unless the founder sets QP_IMPORT_ALLOW_REMOTE=yes`);
  }
  return { url, key };
}

async function rest(c, method, path, body, extra = {}) {
  const res = await fetch(`${c.url}/rest/v1/${path}`, {
    method,
    headers: { apikey: c.key, Authorization: `Bearer ${c.key}`, "Content-Type": "application/json",
      Prefer: "return=representation", ...extra },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${text}`);
  return text ? JSON.parse(text) : null;
}

/** Compare the plan with what the database already holds. */
async function conflicts(c, rows, report) {
  const ids = rows.nodes.map((n) => n.graph_id);
  const existing = await rest(c, "GET", `kn_node?graph_id=in.(${ids.map((i) => `"${i}"`).join(",")})&select=graph_id,kind,title_en,review_state`);
  const byId = new Map(existing.map((r) => [r.graph_id, r]));
  const fresh = [];
  for (const n of rows.nodes) {
    const e = byId.get(n.graph_id);
    if (!e) { fresh.push(n); continue; }
    if (e.kind === n.kind && e.title_en === n.title_en) report.duplicates.push({ id: n.graph_id, reason: "already in the database; skipped" });
    else report.conflicts.push({ id: n.graph_id, database: e, archive: { kind: n.kind, title_en: n.title_en }, action: "not overwritten" });
  }
  return new Set(fresh.map((n) => n.graph_id));
}

async function apply(c, rows, report) {
  const fresh = await conflicts(c, rows, report);
  const only = (list) => list.filter((r) => fresh.has(r.graph_id ?? r.node_id));
  const existingEdges = await rest(c, "GET", `kn_edge?select=archive_edge_id`);
  const have = new Set(existingEdges.map((e) => e.archive_edge_id));
  const newEdges = rows.edges.filter((e) => !have.has(e.archive_edge_id));
  if (!fresh.size && !newEdges.length) {
    report.written = { batch: null, nodes: 0, edges: 0, note: "nothing new; no batch created" };
    return null;
  }
  const [batch] = await rest(c, "POST", "kn_import_batch", { source: report.source, source_revision: report.revision, report });
  const tag = (list) => list.map((r) => ({ ...r, import_batch: batch.id }));
  if (fresh.size) {
    await rest(c, "POST", "kn_node", tag(only(rows.nodes)));
    for (const [table, list] of [["kn_root", rows.roots], ["kn_word", rows.words], ["kn_verse_ref", rows.verseRefs], ["kn_historical", rows.historical]]) {
      if (only(list).length) await rest(c, "POST", table, only(list));
    }
  }
  const sourceIds = new Map();
  for (const [key, s] of rows.sources) {
    const found = await rest(c, "GET", `kn_source?kind=eq.${s.kind}&citation=eq.${encodeURIComponent(s.citation)}&select=id`);
    sourceIds.set(key, found[0]?.id ?? (await rest(c, "POST", "kn_source", { ...s, import_batch: batch.id }))[0].id);
  }
  const links = only(rows.nodeSources).map((l) => ({ node_id: l.node_id, source_id: sourceIds.get(l.source_key), locator: l.locator }));
  if (links.length) await rest(c, "POST", "kn_node_source", links, { Prefer: "resolution=ignore-duplicates,return=representation" });
  if (only(rows.notes).length) await rest(c, "POST", "kn_note", only(rows.notes));
  if (newEdges.length) await rest(c, "POST", "kn_edge", tag(newEdges));
  report.written = { batch: batch.id, nodes: fresh.size, edges: newEdges.length };
  return batch.id;
}

async function main() {
  const a = args(process.argv);
  if (a.rollback) {
    const c = client();
    const out = await rest(c, "POST", "rpc/rollback_import", { p_batch: a.rollback });
    console.log(JSON.stringify({ rolledBack: a.rollback, deleted: out }, null, 2));
    return;
  }
  if (!a.archive) throw new Error("--archive <dir> is required");
  const archive = await loadArchive(a.archive);
  const { report, rows } = plan(archive, selectSample(archive, a.sample), { revision: archive.revision });
  report.mode = a.apply ? "apply" : "dry-run";
  if (a.apply) await apply(client(), rows, report);
  const json = JSON.stringify(report, null, 2);
  if (a.report) writeFileSync(a.report, json + "\n");
  console.log(JSON.stringify({ mode: report.mode, counts: report.counts, duplicates: report.duplicates.length,
    invalid: report.invalid.length, missingSources: report.missingSources.length, notImported: report.notImported.length,
    aiLabelled: report.aiLabelled, conflicts: report.conflicts.length, written: report.written ?? null }, null, 2));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
