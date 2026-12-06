import { principle, ayahRefs, rootOccurrences } from "@/lib/mock/principle";

/**
 * Qur'anic vocabulary record (M5). One representative record, built from
 * the Al-Mīzān principle record that already exists. Fields with no reviewed
 * content are null and the page says so; no meaning, note or count is written
 * here to fill a gap.
 */
export interface VocabularyRecord {
  id: string;
  slug: string;
  /** Node id in the archived typed graph (Qp-tree-archive/data), so the
   * QP-0202D import joins this record instead of creating a second node. */
  graphId: string | null;
  arabic: string;
  transliteration: string;
  root: string;
  meaning: { en: string; bn: string | null };
  /** Where the word occurs, by reference only. The text is fetched. */
  references: { surah: number; ayah: number }[];
  occurrences: { value: number; scope: "root"; verified: boolean; source: string } | null;
  linguisticNote: string | null;
  contextualNote: string | null;
  relatedPrinciples: string[];
  attribution: string[];
  review: "draft" | "in-review" | "approved";
}

export const vocabulary: VocabularyRecord[] = [
  {
    id: "w-mizan",
    slug: "mizan",
    graphId: "c:mizan",
    arabic: principle.name_ar,
    transliteration: principle.name_translit,
    root: principle.root_letters,
    meaning: { en: principle.name_en, bn: principle.name_bn },
    references: ayahRefs.map((a) => ({ surah: a.surah, ayah: a.ayah })),
    occurrences: {
      value: rootOccurrences,
      scope: "root",
      verified: false,
      source: "figure carried in the prototype principle record; not yet checked against a corpus",
    },
    linguisticNote: null,
    contextualNote: null,
    relatedPrinciples: [principle.slug],
    attribution: [
      "Word, root and meanings: QP principle record p01 (prototype, awaiting review).",
      "Āyah text: retrieved by reference through lib/quran.ts (King Fahd Complex text via quran-api).",
    ],
    review: "draft",
  },
];

export function getWord(slug: string) {
  return vocabulary.find((w) => w.slug === slug);
}
