import { principle as p01 } from "@/lib/mock/principle";

/**
 * Principle records (QP-0203 M3b). The page template renders only what is
 * here. Every field that holds interpretation is empty until a reviewer has
 * written and checked it, and the page says so; nothing is filled in to make
 * a page look complete. The sample essay and anecdote live in the separate,
 * labelled sample preview (/p/<slug>/sample), never in this record.
 *
 * Ids: `graphId` is the node id in the archived typed graph
 * (Qp-tree-archive/data), so the QP-0202 import joins this record.
 */

export type FieldReview = "reviewed" | "draft" | "unreviewed";

export interface QuranRef {
  surah: number;
  from: number;
  to?: number;
  /** Where the link between principle and āyah comes from. */
  basis: string;
}

export interface ProposedConcept {
  graphId: string;
  /** The archive's English title, shown as given there. */
  title: string;
  relation: "connected_to" | "contrasts_with";
  confidence: "settled" | "likely" | "contested";
}

export interface Interpretation {
  scholar: string;
  work: string;
  citation: string;
  summary: string;
  reviewedBy: string;
}

export interface Revision {
  date: string;
  note: string;
}

export interface PrincipleRecord {
  slug: string;
  graphId: string;
  arabic: string;
  transliteration: string;
  names: { en: { value: string; review: FieldReview }; bn: { value: string; review: FieldReview } | null };
  root: string;
  quranRefs: QuranRef[];
  vocabulary: string[];
  /** Connections proposed by the archived prototype graph. Not reviewed. */
  proposedConcepts: ProposedConcept[];
  linguistic: string | null;
  interpretations: Interpretation[];
  applications: string[];
  /** Whole-record review state. Only "reviewed" may be indexed. */
  review: "draft" | "in-review" | "reviewed";
  reviewer: string | null;
  sources: { label: string; url: string }[];
  revisions: Revision[];
  furtherLearning: { label: string; url: string }[];
  /** A labelled sample preview exists for this principle. */
  samplePreview: boolean;
}

export const principles: PrincipleRecord[] = [
  {
    slug: p01.slug,
    graphId: "c:mizan",
    arabic: p01.name_ar,
    transliteration: p01.name_translit,
    names: {
      en: { value: p01.name_en, review: "draft" },
      bn: { value: p01.name_bn, review: "unreviewed" },
    },
    root: p01.root_letters,
    quranRefs: [
      { surah: 55, from: 7, to: 9, basis: "principle record p01 ayah_refs; archive edge v:55:7-9 explains c:mizan (settled)" },
      { surah: 57, from: 25, basis: "archive edge v:57:25 mentions c:mizan (settled)" },
    ],
    vocabulary: ["mizan"],
    proposedConcepts: [
      { graphId: "c:adl", title: "Justice", relation: "connected_to", confidence: "settled" },
      { graphId: "c:khalq", title: "Creation", relation: "connected_to", confidence: "settled" },
      { graphId: "c:israf", title: "Excess", relation: "contrasts_with", confidence: "likely" },
      { graphId: "c:qard", title: "The goodly loan", relation: "connected_to", confidence: "likely" },
    ],
    linguistic: null,
    interpretations: [],
    applications: [],
    review: "draft",
    reviewer: null,
    sources: [
      { label: "Qur'an 55:7–9 (quran.com)", url: "https://quran.com/55/7-9" },
      { label: "Qur'an 57:25 (quran.com)", url: "https://quran.com/57/25" },
    ],
    revisions: [
      { date: "2026-07-15", note: "Prototype principle record p01 created for Issue 01 (sample essay, not reviewed)." },
      { date: "2026-12-05", note: "Rebuilt as a principle record (QP-0203 M3b). Sample essay moved to the labelled sample preview." },
    ],
    furtherLearning: [
      { label: "The root و-ز-ن in the Quranic Arabic Corpus dictionary", url: "https://corpus.quran.com/qurandictionary.jsp?q=wzn" },
    ],
    samplePreview: true,
  },
];

export function getPrinciple(slug: string) {
  return principles.find((p) => p.slug === slug);
}
