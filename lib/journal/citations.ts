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
  | { kind: "hadith"; refs: { collection: HadithCollection; number: number; name: string }[]; label: string; url?: string };

export const CITATION = /\*\*\((.+?)\)\*\*/g;
const QURAN = /^Qur'an (\d{1,3}):(\d{1,3})(?:[–-](\d{1,3}))?$/;
const HADITH_PART = /\*?(Sahih al-Bukhari|Sahih Muslim|Sunan Abi Dawud|Sunan Abu Dawud|Jami` at-Tirmidhi|Jami at-Tirmidhi|Sunan an-Nasa'i|Sunan Ibn Majah)\*?,\s*no\.\s*(\d{1,5})/g;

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
    name: m[1],
  }));
  if (refs.length === 0) return null;
  const label = plain(inner);
  const listed = references.find((r) => plain(r.label).startsWith(label));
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
}

/** Split exactly as JournalMarkdown does, so notes and markers line up. */
export function blocksOf(body: string) {
  return body.split(/\r?\n\s*\r?\n/).map((b) => b.trim()).filter(Boolean);
}

/** Numbered notes for a body, starting at `start`. */
export function notesFor(body: string, references: { label: string; url: string }[], start = 1): Note[] {
  const notes: Note[] = [];
  for (const block of blocksOf(body)) {
    const inQuote = block.startsWith("> ");
    for (const c of citationsIn(block, references)) notes.push({ n: start + notes.length, citation: c, inQuote });
  }
  return notes;
}
