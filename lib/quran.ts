/**
 * Āyah text comes from the API by reference — it is NEVER authored or edited
 * in this codebase (protocol hard rule 1). Fetches are cached at build time.
 */

const BASE =
  process.env.QURAN_API_BASE ??
  "https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1";

export const ARABIC_EDITION = "ara-quranuthmanihaf";
export const ENGLISH_EDITION = "eng-saheeh";
export const BANGLA_EDITION = "ben-muhiuddinkhan";
/** Backwards-compatible alias used by the existing Arabic component. */
export const TRANSLATION_EDITION = ENGLISH_EDITION;

export type QuranLocale = "ar" | "en" | "bn";

const EDITION_BY_LOCALE: Record<QuranLocale, string> = {
  ar: ARABIC_EDITION,
  en: ENGLISH_EDITION,
  bn: BANGLA_EDITION,
};

interface VerseResponse {
  chapter: number;
  verse: number;
  text: string;
}

export interface AyahText {
  surah: number;
  ayah: number;
  locale: QuranLocale;
  edition: string;
  text: string;
}

/**
 * Number of āyāt in each sūrah (Ḥafṣ numbering, 6,236 in total), indexed
 * by sūrah − 1. Counts only — no verse text. Checked against the Quran API's
 * own `info.json` chapter list on 5 Dec 2026; a unit test pins the total.
 */
export const VERSE_COUNTS: readonly number[] = [
  7, 286, 200, 176, 120, 165, 206, 75, 129, 109,
  123, 111, 43, 52, 99, 128, 111, 110, 98, 135,
  112, 78, 118, 64, 77, 227, 93, 88, 69, 60,
  34, 30, 73, 54, 45, 83, 182, 88, 75, 85,
  54, 53, 89, 59, 37, 35, 38, 29, 18, 45,
  60, 49, 62, 55, 78, 96, 29, 22, 24, 13,
  14, 11, 11, 18, 12, 12, 30, 52, 52, 44,
  28, 28, 20, 56, 40, 31, 50, 40, 46, 42,
  29, 19, 36, 25, 22, 17, 19, 26, 30, 20,
  15, 21, 11, 8, 8, 19, 5, 8, 8, 11,
  11, 8, 3, 9, 5, 4, 7, 3, 6, 3,
  5, 4, 5, 6,
];

/** Āyāt in a sūrah. Throws for anything but an integer 1–114. */
export function versesIn(surah: number): number {
  if (!Number.isInteger(surah) || surah < 1 || surah > 114) {
    throw new RangeError("surah must be an integer from 1 through 114");
  }
  return VERSE_COUNTS[surah - 1];
}

/**
 * Most āyāt one call may resolve. Every page and card today shows three or
 * fewer; the cap bounds how many upstream requests a single (public)
 * request can trigger (security finding S-09).
 */
export const MAX_AYAH_RANGE = 10;

/**
 * Validates a sūrah:from–to reference before anything is allocated or
 * fetched: real sūrah, both āyāt inside it, ordered, at most MAX_AYAH_RANGE.
 */
export function assertAyahRange(surah: number, from: number, to: number): void {
  assertReference(surah, from);
  assertReference(surah, to);
  if (to < from) throw new RangeError("to must be greater than or equal to from");
  if (to - from + 1 > MAX_AYAH_RANGE) {
    throw new RangeError(`a range may cover at most ${MAX_AYAH_RANGE} āyāt`);
  }
}

function assertReference(surah: number, ayah: number): void {
  if (!Number.isInteger(surah) || surah < 1 || surah > 114) {
    throw new RangeError("surah must be an integer from 1 through 114");
  }
  if (!Number.isInteger(ayah) || ayah < 1) {
    throw new RangeError("ayah must be a positive integer");
  }
  if (ayah > VERSE_COUNTS[surah - 1]) {
    throw new RangeError(`sūrah ${surah} has ${VERSE_COUNTS[surah - 1]} āyāt`);
  }
}

async function fetchVerseText(
  edition: string,
  surah: number,
  ayah: number,
): Promise<string | null> {
  try {
    const res = await fetch(`${BASE}/editions/${edition}/${surah}/${ayah}.json`, {
      cache: "force-cache",
      next: { revalidate: false },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as VerseResponse;
    if (data.chapter !== surah || data.verse !== ayah || typeof data.text !== "string") {
      return null;
    }
    return data.text;
  } catch {
    return null;
  }
}

/**
 * The sole path by which āyah text enters the application. The response is
 * fetched from the immutable Quran API by reference; no verse text is kept in
 * this repository or supplied by a model.
 */
export async function getAyah(
  surah: number,
  ayah: number,
  locale: QuranLocale,
): Promise<AyahText | null> {
  assertReference(surah, ayah);
  const edition = EDITION_BY_LOCALE[locale];
  const text = await fetchVerseText(edition, surah, ayah);
  return text === null ? null : { surah, ayah, locale, edition, text };
}

const ARABIC_INDIC = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

export function toArabicIndic(n: number): string {
  return String(n)
    .split("")
    .map((d) => ARABIC_INDIC[Number(d)] ?? d)
    .join("");
}

export interface AyahRange {
  /** Verses joined RTL with Arabic-Indic verse numbers between them. */
  arabic: string | null;
  /** Translation verses joined with spaces. */
  translation: string | null;
}

export async function getAyahRange(
  surah: number,
  from: number,
  to: number = from,
  withTranslation = true,
): Promise<AyahRange> {
  assertAyahRange(surah, from, to);
  const numbers = Array.from({ length: to - from + 1 }, (_, i) => from + i);

  const arabicParts = await Promise.all(
    numbers.map((n) => getAyah(surah, n, "ar")),
  );
  const arabic = arabicParts.every((p) => p !== null)
    ? numbers.map((n, i) => `${arabicParts[i]?.text} ${toArabicIndic(n)}`).join(" ")
    : null;

  let translation: string | null = null;
  if (withTranslation) {
    const translationParts = await Promise.all(
      numbers.map((n) => getAyah(surah, n, "en")),
    );
    translation = translationParts.every((p) => p !== null)
      ? translationParts.map((part) => part?.text).join(" ")
      : null;
  }

  return { arabic, translation };
}
