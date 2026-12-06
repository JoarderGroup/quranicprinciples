/**
 * Vocabulary search (M5). Runs only over the records that exist; it never
 * suggests, guesses or completes a word that is not in the records.
 *
 * Arabic matching ignores tashkīl and tatweel and folds hamza/alif and tā'
 * marbūṭa forms, so "الميزان", "المِيزَان" and "ميزان" find the same record.
 * Latin matching folds diacritics and ʿ/ʾ, so "mizan" finds "Al-Mīzān".
 */
import type { VocabularyRecord } from "./vocabulary";

const TASHKEEL = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;

export function normalizeArabic(s: string) {
  return s
    .normalize("NFC")
    .replace(TASHKEEL, "")
    .replace(/[آأإٱ]/g, "ا") // آ أ إ ٱ → ا
    .replace(/ة/g, "ه") // ة → ه
    .replace(/ى/g, "ي") // ى → ي
    .replace(/[\s\-–]+/g, "")
    .trim();
}

/** Strips the article so "ميزان" matches "الميزان". */
function withoutArticle(s: string) {
  return s.startsWith("ال") && s.length > 3 ? s.slice(2) : s;
}

export function foldLatin(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[ʿʾ'’`]/g, "")
    .toLowerCase()
    .replace(/^(al|an|ar|as|at|ad)-/, "")
    .replace(/[^a-z0-9]+/g, "");
}

const ARABIC = /[؀-ۿ]/;

export interface SearchQuery {
  q?: string;
  root?: string;
}

export interface Searchable {
  arabic: string;
  transliteration: string;
  root: string;
  meaning: { en: string };
}

export function searchVocabulary<T extends Searchable>(records: readonly T[], { q = "", root = "" }: SearchQuery) {
  const query = q.trim();
  return records.filter((w) => {
    if (root && normalizeArabic(w.root) !== normalizeArabic(root)) return false;
    if (!query) return true;
    if (ARABIC.test(query)) {
      const needle = withoutArticle(normalizeArabic(query));
      return needle.length > 0 && (withoutArticle(normalizeArabic(w.arabic)).includes(needle) || normalizeArabic(w.root).includes(needle));
    }
    const needle = foldLatin(query);
    return needle.length > 0 && (foldLatin(w.transliteration).includes(needle) || foldLatin(w.meaning.en).includes(needle));
  });
}

/** Roots present in the records, for the filter. Never a fixed list. */
export function rootsOf(records: readonly Pick<VocabularyRecord, "root">[]) {
  return [...new Set(records.map((r) => r.root))].sort((a, b) => a.localeCompare(b, "ar"));
}
