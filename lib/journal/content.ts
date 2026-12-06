import fs from "node:fs";
import path from "node:path";
import { eligibility, endorsedKeys, rawKey, validRecord, revokedFromEnv, rootKeysFromEnv, type Eligibility, type SignedReview, type TrustedKey } from "@/lib/editorial/publication";

export interface JournalReference {
  label: string;
  url: string;
}

export interface JournalSection {
  heading: string;
  body: string;
  highlight: boolean;
}

export interface JournalHighlight {
  heading: string;
  text: string;
}

export interface JournalEntry {
  slug: string;
  title: string;
  series: string;
  seriesTitle: string;
  episode: number;
  locale: string;
  author: string;
  date: string;
  deck: string;
  /** Optional editorial metadata (content contract, docs/qp-0203/CONTENT-CONTRACT.md).
   * Absent fields stay absent: the page never fills them in. */
  contentId: string | null;
  reviewer: string | null;
  religiousReviewer: string | null;
  revised: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  /** Who signed the publication record (from the gate, never frontmatter). */
  signedReview?: SignedReview | null;
  highlights: JournalHighlight[];
  sections: JournalSection[];
  references: JournalReference[];
}

const ROOT = process.cwd();
const JOURNAL_DIRECTORY = path.join(ROOT, "content", "journal", "published");
const EDITORIAL_DIRECTORY = path.join(ROOT, "content", "editorial");
const TEST_EDITORIAL_DIRECTORY = path.join(ROOT, "tests", "fixtures", "editorial");
const REFERENCE_HEADING = /^##\s+(references|sources|citations)\s*$/im;
const VALID_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function required(metadata: Record<string, string>, field: string, fileName: string) {
  const value = metadata[field]?.trim();
  if (!value) throw new Error(`Journal ${fileName} is missing required frontmatter: ${field}`);
  return value;
}

function parseFrontmatter(source: string, fileName: string) {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) throw new Error(`Journal ${fileName} needs YAML-style frontmatter enclosed by ---`);

  const metadata: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const field = line.match(/^([a-z_]+):\s*(.*)$/);
    if (!field) continue;
    metadata[field[1]] = field[2].replace(/^(["'])(.*)\1$/, "$2").trim();
  }
  return { metadata, body: match[2].trim() };
}

function titleCase(value: string) {
  return value
    .split("-")
    .filter(Boolean)
    .map((word) => word.slice(0, 1).toUpperCase() + word.slice(1))
    .join(" ");
}

function parseReferences(body: string, fileName: string) {
  const referenceMatch = body.match(REFERENCE_HEADING);
  if (!referenceMatch || referenceMatch.index === undefined) {
    throw new Error(`Published journal ${fileName} needs a ## References section.`);
  }

  const referenceText = body.slice(referenceMatch.index + referenceMatch[0].length).trim();
  const references = [...referenceText.matchAll(/^[-*]\s+\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)\s*$/gm)].map(
    ([, label, url]) => ({ label, url }),
  );
  if (references.length === 0) {
    throw new Error(`Published journal ${fileName} needs at least one linked reference.`);
  }

  return { body: body.slice(0, referenceMatch.index).trim(), references };
}

function comparableText(value: string) {
  return value
    .normalize("NFKC")
    .replace(/^[—–-]\s*/, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .toLocaleLowerCase();
}

function removeDuplicateOpeningDeck(body: string, deck: string) {
  const blocks = body.split(/\r?\n\s*\r?\n/);
  const opening = blocks[0]?.trim();
  const italicOpening = opening?.match(/^\*([\s\S]+)\*$/)?.[1];

  if (italicOpening && comparableText(italicOpening) === comparableText(deck)) {
    return blocks.slice(1).join("\n\n").trim();
  }

  return body;
}

function parseSections(body: string): JournalSection[] {
  const fragments = body.split(/^##\s+(.+)\s*$/m);
  const sections: JournalSection[] = [];

  const opening = fragments[0]?.trim();
  if (opening) sections.push({ heading: "", body: opening, highlight: false });
  for (let index = 1; index < fragments.length; index += 2) {
    const rawHeading = fragments[index]?.trim();
    const sectionBody = fragments[index + 1]?.trim();
    if (rawHeading && sectionBody) {
      sections.push({
        heading: rawHeading.replace(/\s*<!--\s*highlight\s*-->\s*/i, "").trim(),
        body: sectionBody,
        highlight: /<!--\s*highlight\s*-->/i.test(rawHeading),
      });
    }
  }
  return sections;
}

function excerpt(body: string) {
  const paragraph = body
    .split(/\r?\n\s*\r?\n/)
    .map((part) => part.replace(/^>\s?/gm, "").replace(/\s+/g, " ").trim())
    .find((part) => part && !part.startsWith("#"));
  if (!paragraph) return "";
  return paragraph.length > 340 ? `${paragraph.slice(0, 337).trimEnd()}…` : paragraph;
}

function findHighlights(body: string, sections: JournalSection[]) {
  const tagged = sections
    .filter((section) => section.highlight)
    .map((section) => ({ heading: section.heading, text: excerpt(section.body) }))
    .filter((section) => section.text);
  if (tagged.length > 0) return tagged.slice(0, 3);

  const quoted = body
    .split(/\r?\n/)
    .filter((line) => line.startsWith("> "))
    .map((line) => line.slice(2).trim())
    .filter(Boolean);
  if (quoted.length > 0) {
    return quoted.slice(0, 3).map((text) => ({ heading: "From the entry", text }));
  }

  return sections
    .flatMap((section) => section.body.split(/\r?\n\s*\r?\n/))
    .map((paragraph) => paragraph.replace(/\s+/g, " ").trim())
    .filter((paragraph) => paragraph && !paragraph.startsWith("#"))
    .slice(0, 3)
    .map((text) => ({ heading: "From the entry", text }));
}

function parseEntry(fileName: string, source: string): JournalEntry {
  const { metadata, body: unparsedBody } = parseFrontmatter(source, fileName);

  const slug = required(metadata, "slug", fileName);
  if (!VALID_SLUG.test(slug)) throw new Error(`Journal ${fileName} has an invalid slug: ${slug}`);
  const series = required(metadata, "series", fileName);
  if (!VALID_SLUG.test(series)) throw new Error(`Journal ${fileName} has an invalid series key: ${series}`);
  const episode = Number(required(metadata, "episode", fileName));
  if (!Number.isInteger(episode) || episode < 1) {
    throw new Error(`Journal ${fileName} needs a positive integer episode number.`);
  }

  const deck = required(metadata, "deck", fileName);
  const { body: sourceBody, references } = parseReferences(unparsedBody, fileName);
  const body = removeDuplicateOpeningDeck(sourceBody, deck);
  const sections = parseSections(body);
  if (sections.length === 0) throw new Error(`Published journal ${fileName} has no readable content.`);

  return {
    slug,
    title: required(metadata, "title", fileName),
    series,
    seriesTitle: metadata.series_title || titleCase(series),
    episode,
    locale: metadata.locale || "en",
    author: metadata.author || "Quranic Principles",
    date: metadata.date || "",
    deck,
    contentId: metadata.content_id || null,
    reviewer: metadata.reviewer || null,
    religiousReviewer: metadata.religious_reviewer || null,
    revised: metadata.revised || null,
    seoTitle: metadata.seo_title || null,
    seoDescription: metadata.seo_description || null,
    highlights: findHighlights(body, sections),
    sections,
    references,
  };
}

function journalFiles() {
  if (!fs.existsSync(JOURNAL_DIRECTORY)) return [];
  return fs
    .readdirSync(JOURNAL_DIRECTORY)
    .filter((file) => file.endsWith(".md") && file !== "README.md" && !file.startsWith("_"));
}

function readJsonArray<T>(file: string): T[] {
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!Array.isArray(data)) throw new Error(`${file} must hold a JSON array`);
  return data as T[];
}

function jsonFiles(dir: string) {
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => path.join(dir, f)) : [];
}

/**
 * The key register and records are read from the repository, including the
 * synthetic test fixtures. None of it is trusted by itself: a key counts only
 * if a ROOT key from the environment (QP_EDITORIAL_ROOT_KEYS) endorsed it.
 * Production's root is the founder's; test builds set the synthetic test root
 * (package.json build:test). A hosted build that trusts the test root fails.
 */
/** The synthetic test root, as raw key bytes (base64url). Fixed in code, so
 * removing or editing the fixture file cannot disable the hosted-build guard. */
const TEST_ROOT_RAW = "buNT9CH6lxuMXVcit8B0gDZARBI9_x5-7vMgRKp4j3Y";

/** A root must come from the deployment, never from a file in the checkout. */
function rootFromCheckout() {
  return fs.readdirSync(ROOT).some(
    (f) => f.startsWith(".env") && /QP_EDITORIAL_ROOT_KEYS\s*=/.test(fs.readFileSync(path.join(ROOT, f), "utf8")),
  );
}

export function editorialRegister(env: Record<string, string | undefined> = process.env) {
  if (rootFromCheckout()) throw new Error("Refusing to build: QP_EDITORIAL_ROOT_KEYS is set in a .env file in the checkout. It must come from the deployment environment.");
  const roots = rootKeysFromEnv(env);
  const hosted = Boolean(env.VERCEL || env.VERCEL_ENV);
  // Check what the environment declares, not only what this environment trusts,
  // so a preview carrying the test root fails loudly instead of quietly.
  const declared = (env.QP_EDITORIAL_ROOT_KEYS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (hosted && declared.some((r) => rawKey(r) === TEST_ROOT_RAW)) {
    throw new Error("Refusing to build: the synthetic editorial test root is trusted in a hosted build.");
  }
  const keyFiles = [path.join(EDITORIAL_DIRECTORY, "trusted-keys.json")];
  const recordDirs = [path.join(EDITORIAL_DIRECTORY, "publication-records")];
  if (!hosted) {
    // Fixtures are never even read on Vercel.
    keyFiles.push(path.join(TEST_EDITORIAL_DIRECTORY, "test-keys.json"));
    recordDirs.push(path.join(TEST_EDITORIAL_DIRECTORY, "publication-records"));
  }
  const register = keyFiles.filter((f) => fs.existsSync(f)).flatMap((f) => readJsonArray<TrustedKey>(f));
  const ledgers = recordDirs.flatMap(jsonFiles).map((f) => ({ name: path.basename(f, ".json").replace(/\.test$/, ""), records: readJsonArray<unknown>(f) }));
  const records = ledgers.flatMap((l) => l.records);
  return { keys: endorsedKeys(register, roots, revokedFromEnv(env)), records, ledgers };
}

export interface JournalFileReport {
  file: string;
  path: string;
  slug: string | null;
  eligibility: Eligibility;
}

function readJournal() {
  const { keys, records, ledgers } = editorialRegister();
  const files = journalFiles();
  const names = new Set(files.map((f) => path.basename(f, ".md")));
  // A ledger that matches no file and holds a record nobody can attribute
  // (malformed, or no path) could be hiding a withdrawal: fail closed for all.
  const damaged = ledgers
    .filter((l) => !names.has(l.name) && l.records.some((r) => !validRecord(r)))
    .map((l) => l.name);
  return files.map((fileName) => {
    const source = fs.readFileSync(path.join(JOURNAL_DIRECTORY, fileName), "utf8");
    const repoPath = `content/journal/published/${fileName}`;
    const { metadata } = parseFrontmatter(source, fileName);
    const gate = eligibility({
      path: repoPath,
      source,
      status: metadata.status,
      records,
      ledger: ledgers.filter((l) => l.name === path.basename(fileName, ".md")).flatMap((l) => l.records),
      misplaced: ledgers
        .filter((l) => l.name !== path.basename(fileName, ".md"))
        .flatMap((l) => l.records)
        .filter((r) => !!r && typeof r === "object" && (r as { path?: unknown }).path === repoPath).length,
      ledgerStoreDamaged: damaged.length ? damaged.join(", ") : undefined,
      keys,
      religiousReviewRequired: true,
    });
    return { fileName, repoPath, source, metadata, gate };
  });
}

/** Every file in published/ with the reason it is or is not public. */
export function journalPublicationReport(): JournalFileReport[] {
  return readJournal().map((f) => ({ file: f.fileName, path: f.repoPath, slug: f.metadata.slug ?? null, eligibility: f.gate }));
}

/**
 * Entries a reader may see. Rendering, the sitemap, alternates and the
 * locale switcher all go through here, so the gate is the same everywhere.
 */
export function getPublishedJournalEntries(locale?: string) {
  const entries = readJournal()
    .filter((f) => f.gate.publishable)
    .map((f) => ({ ...parseEntry(f.fileName, f.source), signedReview: f.gate.review }))
    .filter((entry) => !locale || entry.locale === locale)
    .sort((a, b) => a.series.localeCompare(b.series) || a.episode - b.episode || a.title.localeCompare(b.title));

  const duplicate = new Set<string>();
  for (const entry of entries) {
    const key = `${entry.locale}/${entry.series}/${entry.slug}`;
    if (duplicate.has(key)) throw new Error(`Duplicate published Journal route: ${key}`);
    duplicate.add(key);
  }
  return entries;
}

export function getJournalEntry(locale: string, series: string, slug: string) {
  return getPublishedJournalEntries(locale).find(
    (entry) => entry.series === series && entry.slug === slug,
  );
}

export function journalSeries(entries: JournalEntry[]) {
  return [...new Map(entries.map((entry) => [entry.series, entry.seriesTitle])).entries()].map(
    ([key, title]) => ({ key, title }),
  );
}

/**
 * Every published Journal series and entry route, as "<locale>/journal/…".
 * The language switcher links to another language only where this exact
 * route exists there; otherwise it goes to that language's Journal page.
 */
export function publishedJournalRoutes() {
  const routes = new Set<string>();
  for (const e of getPublishedJournalEntries()) {
    routes.add(`${e.locale}/journal/${e.series}`);
    routes.add(`${e.locale}/journal/${e.series}/${e.slug}`);
  }
  return [...routes];
}

export function publishedJournalLocales() {
  return [...new Set(getPublishedJournalEntries().map((entry) => entry.locale))];
}

/**
 * Parse one file in published/ WITHOUT the publication gate. For tests and
 * editorial tools only; no page may call this.
 */
export function parseJournalFileUnchecked(fileName: string) {
  return parseEntry(fileName, fs.readFileSync(path.join(JOURNAL_DIRECTORY, fileName), "utf8"));
}
