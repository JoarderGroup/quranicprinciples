/**
 * Biography records (QP-0203 M7). Template and types only. No real
 * biography is recorded here: the one example is SYNTHETIC, labelled as such
 * on every field, and lives behind the lab gate (404 on production).
 *
 * Rules carried by the type:
 * - every claim has a source or is marked disputed/unsourced; nothing is
 *   written to fill a field;
 * - dates are stored as the sources give them, in both calendars, never
 *   computed from one another (historic AH↔CE conversion is approximate);
 * - no portrait field exists. Prophets, angels and Companions are never
 *   depicted; other figures are presented by name, place and work only.
 */

export type BiographyCategory = "prophetic-history" | "sahaba" | "scholar" | "imam" | "golden-age" | "civilization";

export interface Sourced<T> {
  value: T;
  /** Key into `sources`. Empty means unsourced and is shown as such. */
  sources: string[];
  disputed?: string | null;
}

export interface HistoricDate {
  hijri: string | null; // e.g. "204 AH"
  gregorian: string | null; // e.g. "820 CE"
  certainty: "recorded" | "approximate" | "disputed";
}

export interface Source {
  key: string;
  kind: "primary" | "secondary";
  citation: string;
  url?: string;
}

export interface BiographyRecord {
  slug: string;
  graphId: string | null;
  category: BiographyCategory;
  synthetic: boolean;
  names: { arabic: string; english: string; kunya?: string | null };
  period: string | null;
  born: HistoricDate | null;
  died: HistoricDate | null;
  places: Sourced<string>[];
  teachers: Sourced<string>[];
  students: Sourced<string>[];
  contributions: Sourced<string>[];
  works: Sourced<string>[];
  timeline: { date: HistoricDate; event: Sourced<string> }[];
  related: { kind: "principle" | "word" | "biography"; id: string; label: string }[];
  disputed: { claim: string; positions: string[]; sources: string[] }[];
  sources: Source[];
  review: "draft" | "in-review" | "reviewed";
  reviewer: string | null;
}

/** What each category shows and how it is honoured. */
export const CATEGORY: Record<BiographyCategory, { label: string; honorific: string | null; note: string }> = {
  "prophetic-history": {
    label: "Prophetic history",
    honorific: "ﷺ",
    note: "Events of the Prophet's life ﷺ from the sīrah and hadith literature, each with its source. No depiction of any prophet, ever.",
  },
  sahaba: {
    label: "Companions",
    honorific: "raḍiya Allāhu ʿanhu/ʿanhā",
    note: "Companions are named with respect and never depicted. Reports carry their chain or collection.",
  },
  scholar: { label: "Scholars", honorific: null, note: "Teachers, students and works from biographical dictionaries (ṭabaqāt) and modern editions." },
  imam: { label: "Imams of the schools", honorific: null, note: "Founders and transmitters of the madhāhib; positions attributed only with sources." },
  "golden-age": { label: "The Golden Age", honorific: null, note: "Scientists, physicians and thinkers; contributions sourced to their works or recognised histories." },
  civilization: { label: "Civilization", honorific: null, note: "Places, institutions and dynasties; dates in both calendars as sources give them." },
};

/** SYNTHETIC example: placeholder text for layout testing. Not a person. */
export const syntheticExample: BiographyRecord = {
  slug: "synthetic-example",
  graphId: null,
  category: "scholar",
  synthetic: true,
  names: { arabic: "اسم العالم", english: "Example Scholar (synthetic)", kunya: null },
  period: "Synthetic period",
  born: { hijri: "0000 AH (synthetic)", gregorian: "0000 CE (synthetic)", certainty: "approximate" },
  died: { hijri: "0000 AH (synthetic)", gregorian: "0000 CE (synthetic)", certainty: "disputed" },
  places: [{ value: "Example city (synthetic)", sources: ["s1"] }],
  teachers: [{ value: "Example teacher (synthetic)", sources: ["s1"] }],
  students: [{ value: "Example student (synthetic)", sources: [] }],
  contributions: [{ value: "Example contribution (synthetic). A real record names the work and page.", sources: ["s2"] }],
  works: [{ value: "Example work title (synthetic)", sources: ["s2"] }],
  timeline: [
    { date: { hijri: "0000 AH", gregorian: "0000 CE", certainty: "approximate" }, event: { value: "Example event (synthetic)", sources: ["s1"] } },
    { date: { hijri: "0000 AH", gregorian: "0000 CE", certainty: "disputed" }, event: { value: "Example event with two dates in the sources (synthetic)", sources: ["s1", "s2"], disputed: "Sources disagree on the year (synthetic)." } },
  ],
  related: [{ kind: "principle", id: "al-mizan", label: "The Balance" }],
  disputed: [{ claim: "Year of death (synthetic)", positions: ["Position A (synthetic)", "Position B (synthetic)"], sources: ["s1", "s2"] }],
  sources: [
    { key: "s1", kind: "primary", citation: "Example primary source, volume and page (synthetic)" },
    { key: "s2", kind: "secondary", citation: "Example secondary study, page (synthetic)" },
  ],
  review: "draft",
  reviewer: null,
};
