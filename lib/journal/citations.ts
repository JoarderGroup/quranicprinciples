/**
 * Citations inside journal Markdown. One parser, used by both the renderer
 * (JournalMarkdown) and the page (margin notes, relations, JSON-LD), so the
 * numbering in the text and in the notes can never drift apart.
 *
 * A citation is a bold parenthesis the author wrote: `**(Qur'an 17:79)**` or
 * `**(*Sahih al-Bukhari*, no. 1145; *Sahih Muslim*, no. 758)**`. Nothing is
 * inferred: text without that marker is not a citation.
 */

export type HadithCollection = "bukhari" | "muslim" | "abudawud" | "tirmidhi" | "nasai" | "ibnmajah";

export type Citation =
  | { kind: "quran"; surah: number; from: number; to?: number; label: string; url: string }
  | { kind: "hadith"; refs: { collection: HadithCollection; number: number; suffix?: string; name: string }[]; label: string; url?: string };

export const CITATION = /\*\*\((.+?)\)\*\*/g;
const QURAN = /^Qur['’ʼ]?an (\d{1,3}):(\d{1,3})(?:[–-](\d{1,3}))?$/;
const HADITH_PART = /\*?(Sahih al-Bukhari|Sahih Muslim|Sunan Abi Dawud|Sunan Abu Dawud|Jami` at-Tirmidhi|Jami at-Tirmidhi|Sunan an-Nasa'i|Sunan Ibn Majah)\*?,\s*no\.\s*(\d{1,5})([a-z])?(?![\w])/g;

const COLLECTIONS: Record<string, HadithCollection> = {
  "Sahih al-Bukhari": "bukhari",
  "Sahih Muslim": "muslim",
  "Sunan Abi Dawud": "abudawud",
  "Sunan Abu Dawud": "abudawud",
  "Jami` at-Tirmidhi": "tirmidhi",
  "Jami at-Tirmidhi": "tirmidhi",
  "Sunan an-Nasa'i": "nasai",
  "Sunan Ibn Majah": "ibnmajah",
};

function plain(text: string) {
  return text.replace(/\*/g, "").replace(/\s+/g, " ").trim();
}

/**
 * Parse the inside of one `**( … )**`. Returns null for anything that is not
 * a Qur'an or hadith reference, so ordinary bold parentheses stay bold.
 * `references` are the entry's own `## References` links: a hadith note links
 * to the URL the author listed for it, never to one we construct.
 */
export function parseCitation(inner: string, references: { label: string; url: string }[] = []): Citation | null {
  const q = inner.trim().match(QURAN);
  if (q && q[3] && Number(q[3]) <= Number(q[2])) return null; // a descending or empty range is not a reference
  if (q) {
    const surah = Number(q[1]);
    const from = Number(q[2]);
    const to = q[3] ? Number(q[3]) : undefined;
    const ref = `${surah}:${from}${to ? `–${to}` : ""}`;
    return { kind: "quran", surah, from, to, label: `Qur'an ${ref}`, url: `https://quran.com/${surah}/${from}${to ? `-${to}` : ""}` };
  }
  const refs = [...inner.matchAll(HADITH_PART)].map((m) => ({
    collection: COLLECTIONS[m[1]],
    number: Number(m[2]),
    ...(m[3] ? { suffix: m[3] } : {}),
    name: m[1],
  }));
  if (refs.length === 0) return null;
  const label = plain(inner);
  // Exact collection/number/suffix pairs only: no. 75 never borrows the link
  // for no. 758, and 758a never borrows the link for 758b.
  const pairsOf = (text: string) => [...text.matchAll(HADITH_PART)].map((m) => `${COLLECTIONS[m[1]]}:${m[2]}${m[3] ?? ""}`).sort().join("|");
  const want = pairsOf(inner);
  const listed = references.find((r) => {
    const head = plain(r.label).split(/\s[—–]\s/)[0];
    return pairsOf(head) !== "" && pairsOf(head) === want;
  });
  return { kind: "hadith", refs, label, url: listed?.url };
}

/** Every citation in a Markdown body, in reading order. */
export function citationsIn(body: string, references: { label: string; url: string }[] = []): Citation[] {
  return [...body.matchAll(CITATION)]
    .map((m) => parseCitation(m[1], references))
    .filter((c): c is Citation => c !== null);
}

export interface Note {
  n: number;
  citation: Citation;
  /** True when the citation closes a block quotation (the āyah is displayed). */
  inQuote: boolean;
  /** Index of the block (blocksOf) the marker is rendered in. */
  block: number;
}

/** Split exactly as JournalMarkdown does, so notes and markers line up. */
export function blocksOf(body: string) {
  return body.split(/\r?\n\s*\r?\n/).map((b) => b.trim()).filter(Boolean);
}

/** The inline tokens JournalMarkdown renders: bold, italic, external link. */
export const INLINE_TOKEN = /(\*\*.+?\*\*|\*[^*\n]+\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;

/**
 * Citations exactly as the inline renderer meets them: a bold citation is a
 * marker; other bold text is searched again (it is rendered recursively);
 * link labels and italics are printed as they are, so a citation inside them
 * is not a marker and gets no note.
 */
export function inlineCitations(text: string, references: { label: string; url: string }[] = []): Citation[] {
  const out: Citation[] = [];
  for (const m of text.matchAll(INLINE_TOKEN)) {
    const v = m[0];
    if (v.startsWith("**")) {
      const c = v.startsWith("**(") && v.endsWith(")**") ? parseCitation(v.slice(3, -3), references) : null;
      if (c) out.push(c);
      else out.push(...inlineCitations(v.slice(2, -2), references));
    }
  }
  return out;
}

/** A Qur'anic quotation: text, then exactly one Qur'an citation at the very end. */
export const QURAN_QUOTE = /\*\*\(Qur['’ʼ]?an (\d{1,3}):(\d{1,3})(?:[–-](\d{1,3}))?\)\*\*$/;
const MENTIONS_QURAN = /Qur['’ʼ]?[aā]n\W{0,3}\d{1,3}\s*:\s*\d{1,3}/i;

export type Block =
  | { kind: "quran-quote"; surah: number; from: number; to?: number }
  /** A quotation that cites the Qur'an in any other form: its text is held. */
  | { kind: "held-quote"; text: string }
  | { kind: "quote"; hadith: boolean; text: string }
  | { kind: "h3"; text: string }
  | { kind: "ul"; items: string[] }
  | { kind: "p"; text: string };

const HADITH_QUOTE = /\*\*\(\*?(Sahih|Sunan|Jami)/;

/**
 * One parse for renderer and notes. Fails closed: a block quotation that
 * mentions a Qur'an reference but is not in the exact quotation form is
 * never printed (the English in our files is a Saheeh quotation, F-03).
 */
export function parseBlock(block: string): Block {
  if (block.startsWith(">")) {
    const text = block.replace(/^>\s?/gm, " ").replace(/\s+/g, " ").trim();
    const q = text.match(QURAN_QUOTE);
    const cites = inlineCitations(text);
    // Exactly one citation marker in the whole block, and it is the last thing.
    const only = cites.length === 1 && cites[0].kind === "quran" && [...text.matchAll(CITATION)].length === 1 ? cites[0] : null;
    const quranCites = cites.filter((c) => c.kind === "quran").length;
    // The marker must be the very citation the quotation form names.
    if (q && only && only.kind === "quran" && only.surah === Number(q[1]) && only.from === Number(q[2]) && (only.to ?? undefined) === (q[3] ? Number(q[3]) : undefined)) {
      return { kind: "quran-quote", surah: Number(q[1]), from: Number(q[2]), to: q[3] ? Number(q[3]) : undefined };
    }
    if (q || quranCites > 0 || MENTIONS_QURAN.test(text)) return { kind: "held-quote", text };
    return { kind: "quote", hadith: HADITH_QUOTE.test(text), text };
  }
  if (block.startsWith("### ")) return { kind: "h3", text: block.slice(4) };
  const lines = block.split(/\r?\n/);
  if (lines.every((line) => /^[-*]\s+/.test(line))) return { kind: "ul", items: lines.map((l) => l.replace(/^[-*]\s+/, "")) };
  return { kind: "p", text: block.replace(/\r?\n/g, " ") };
}

function blockCitations(b: Block, references: { label: string; url: string }[]): Citation[] {
  switch (b.kind) {
    case "quran-quote": {
      const ref = `${b.surah}:${b.from}${b.to ? `–${b.to}` : ""}`;
      return [parseCitation(`Qur'an ${ref}`, references)!];
    }
    case "held-quote":
    case "quote":
    case "h3":
    case "p":
      return inlineCitations(b.text, references);
    case "ul":
      return b.items.flatMap((i) => inlineCitations(i, references));
  }
}

/** Notes in reading order, each tied to the block whose marker shows it. */
export function notesFor(body: string, references: { label: string; url: string }[], start = 1): Note[] {
  const notes: Note[] = [];
  blocksOf(body).forEach((raw, block) => {
    const b = parseBlock(raw);
    const inQuote = b.kind === "quran-quote";
    for (const c of blockCitations(b, references)) notes.push({ n: start + notes.length, citation: c, inQuote, block });
  });
  return notes;
}
