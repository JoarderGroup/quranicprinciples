/**
 * Āyah text comes from an external source by reference. It is NEVER authored,
 * edited, reconstructed or model-generated in this codebase (protocol hard
 * rule 1). When a source fails, callers get an explicit error or null, never
 * substitute text.
 *
 * Sources (QP-0201E, assessment in docs/quran/TRANSLATION_SOURCE.md):
 * - Arabic and Bangla: fawazahmed0/quran-api on jsDelivr, one file per āyah.
 * - English: AlQuran Cloud `en.sahih`. quran-api has no `eng-saheeh` edition
 *   (it never existed; the old 404, B-01). QP keeps "eng-saheeh" as its own
 *   edition key, so the journal schema and fixtures stay valid.
 */

const QURAN_API_BASE =
  process.env.QURAN_API_BASE ??
  "https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1";
/**
 * The same quran-api files, straight from its GitHub branch `1`. jsDelivr
 * refuses some files it has not cached yet ("Package size exceeded the
 * configured limit of 50 MB", HTTP 403; 2 of 40 random āyāt on 5 Dec 2026),
 * so each āyah is tried as .json, then .min.json, then from GitHub. Same
 * repository, same text: this is a mirror, not a second Arabic source.
 */
const QURAN_API_MIRROR =
  process.env.QURAN_API_MIRROR ??
  "https://raw.githubusercontent.com/fawazahmed0/quran-api/1";
const ALQURAN_CLOUD_BASE =
  process.env.ALQURAN_CLOUD_BASE ?? "https://api.alquran.cloud/v1";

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

type Provider = "quran-api" | "alquran-cloud";

export interface EditionInfo {
  /** QP's own key, stored in journal packets. */
  key: string;
  language: "ar" | "en" | "bn";
  /** Name shown in source lines. */
  label: string;
  provider: Provider;
  /** The provider's identifier for the same text. */
  providerEdition: string;
  /** Who the text comes from, for the credits page and share-card footers. */
  attribution: string;
  /** Seconds a fetched verse may be reused. */
  revalidate: number;
}

/**
 * Every edition QP can show. Adding one (Bangla review, a licensed English
 * translation) is a new row here plus a licence entry in the assessment doc.
 */
export const EDITIONS: Record<string, EditionInfo> = {
  [ARABIC_EDITION]: {
    key: ARABIC_EDITION,
    language: "ar",
    label: "Muṣḥaf al-Madīnah (Ḥafṣ)",
    provider: "quran-api",
    providerEdition: "ara-quranuthmanihaf",
    attribution: "King Fahd Complex for the Printing of the Holy Quran, via quran-api",
    revalidate: 604800,
  },
  [ENGLISH_EDITION]: {
    key: ENGLISH_EDITION,
    language: "en",
    label: "Saheeh International",
    provider: "alquran-cloud",
    providerEdition: "en.sahih",
    attribution: "Saheeh International translation, via AlQuran Cloud (Tanzil text)",
    // AlQuran Cloud sends max-age=86400; reuse no longer than that.
    revalidate: 86400,
  },
  [BANGLA_EDITION]: {
    key: BANGLA_EDITION,
    language: "bn",
    label: "Muhiuddin Khan",
    provider: "quran-api",
    providerEdition: "ben-muhiuddinkhan",
    attribution: "Muhiuddin Khan translation, via quran-api (Tanzil text)",
    revalidate: 604800,
  },
};

/** Display name for an edition key; unknown keys are shown as-is. */
export function editionLabel(edition: string): string {
  return EDITIONS[edition]?.label ?? edition;
}

export type QuranSourceErrorKind = "not_found" | "unavailable" | "timeout" | "malformed";

/**
 * A source could not supply verse text. Callers must surface this as an
 * error (the card route answers 502/504); they must never fill the gap.
 */
export class QuranSourceError extends Error {
  readonly kind: QuranSourceErrorKind;
  readonly edition: string;
  /** HTTP status from the source, when there was one. */
  readonly status?: number;
  constructor(kind: QuranSourceErrorKind, edition: string, detail: string, status?: number) {
    super(`${edition}: ${detail}`);
    this.name = "QuranSourceError";
    this.kind = kind;
    this.edition = edition;
    this.status = status;
  }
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

/** Per-attempt timeout. Two attempts at most, so a dead source costs ≤ ~10 s. */
export const FETCH_TIMEOUT_MS = 5000;
const RETRY_DELAY_MS = 250;
/** Most upstream requests one range resolution keeps open at once. */
export const MAX_CONCURRENT_FETCHES = 4;

/** Identical requests already on the wire share one upstream call. */
const inFlight = new Map<string, Promise<unknown>>();

async function fetchJsonOnce(url: string, edition: string, revalidate: number): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      next: { revalidate },
    } as RequestInit);
  } catch (err) {
    const name = (err as { name?: string })?.name;
    if (name === "TimeoutError" || name === "AbortError") {
      throw new QuranSourceError("timeout", edition, `no response within ${FETCH_TIMEOUT_MS} ms`);
    }
    throw new QuranSourceError("unavailable", edition, "network error");
  }
  if (res.status === 404) throw new QuranSourceError("not_found", edition, "not found at source", 404);
  if (!res.ok) {
    throw new QuranSourceError("unavailable", edition, `source answered ${res.status}`, res.status);
  }
  try {
    return await res.json();
  } catch {
    throw new QuranSourceError("malformed", edition, "response was not JSON");
  }
}

/**
 * GET with a timeout and one retry. Retries only what may be transient
 * (timeouts, network errors, 5xx); never a 4xx (404, 403, 429) or a
 * malformed body.
 */
async function fetchJson(url: string, edition: string, revalidate: number): Promise<unknown> {
  const pending = inFlight.get(url);
  if (pending) return pending;
  const attempt = (async () => {
    try {
      return await fetchJsonOnce(url, edition, revalidate);
    } catch (err) {
      const retryable =
        err instanceof QuranSourceError &&
        (err.kind === "timeout" ||
          (err.kind === "unavailable" && (err.status === undefined || err.status >= 500)));
      if (!retryable) throw err;
      await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
      return fetchJsonOnce(url, edition, revalidate);
    }
  })();
  inFlight.set(url, attempt);
  try {
    return await attempt;
  } finally {
    inFlight.delete(url);
  }
}

/** Runs `task` over `items` with at most `limit` in flight; keeps order. */
async function mapLimited<T, R>(items: T[], limit: number, task: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await task(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

function requireText(value: unknown, edition: string, surah: number, ayah: number): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new QuranSourceError("malformed", edition, `no text for ${surah}:${ayah}`);
  }
  return value;
}

/** quran-api: one file per āyah, checked against the requested reference. */
async function fetchQuranApiVerse(info: EditionInfo, surah: number, ayah: number): Promise<string> {
  const path = `editions/${info.providerEdition}/${surah}/${ayah}`;
  const urls = [
    `${QURAN_API_BASE}/${path}.json`,
    `${QURAN_API_BASE}/${path}.min.json`,
    `${QURAN_API_MIRROR}/${path}.json`,
  ];
  let lastError: QuranSourceError | undefined;
  for (const url of urls) {
    let data: { chapter?: number; verse?: number; text?: unknown };
    try {
      data = (await fetchJson(url, info.key, info.revalidate)) as typeof data;
    } catch (err) {
      if (!(err instanceof QuranSourceError)) throw err;
      lastError = err;
      continue;
    }
    if (data?.chapter !== surah || data?.verse !== ayah) {
      throw new QuranSourceError("malformed", info.key, `answer is not ${surah}:${ayah}`);
    }
    return requireText(data.text, info.key, surah, ayah);
  }
  throw lastError ?? new QuranSourceError("unavailable", info.key, "no mirror answered");
}

/** AlQuran Cloud: a whole range in one request, each āyah checked by number. */
async function fetchAlQuranCloudRange(
  info: EditionInfo,
  surah: number,
  from: number,
  to: number,
): Promise<string[]> {
  const count = to - from + 1;
  const body = (await fetchJson(
    `${ALQURAN_CLOUD_BASE}/surah/${surah}/${info.providerEdition}?offset=${from - 1}&limit=${count}`,
    info.key,
    info.revalidate,
  )) as {
    code?: number;
    data?: { number?: number; edition?: { identifier?: string }; ayahs?: { numberInSurah?: number; text?: unknown }[] };
  };
  const data = body?.data;
  if (
    body?.code !== 200 ||
    data?.number !== surah ||
    data?.edition?.identifier !== info.providerEdition ||
    !Array.isArray(data.ayahs) ||
    data.ayahs.length !== count
  ) {
    throw new QuranSourceError("malformed", info.key, `answer does not match ${surah}:${from}-${to}`);
  }
  return data.ayahs.map((a, i) => {
    if (a?.numberInSurah !== from + i) {
      throw new QuranSourceError("malformed", info.key, `āyah ${from + i} out of order`);
    }
    return requireText(a.text, info.key, surah, from + i);
  });
}

/**
 * Verse texts for surah:from–to in one edition. Validates the range first,
 * so an invalid request never reaches the network. Throws QuranSourceError
 * if any āyah cannot be resolved: partial ranges are never returned.
 */
export async function getEditionRange(
  edition: string,
  surah: number,
  from: number,
  to: number = from,
): Promise<string[]> {
  assertAyahRange(surah, from, to);
  const info = EDITIONS[edition];
  if (!info) throw new QuranSourceError("not_found", edition, "unknown edition");
  if (info.provider === "alquran-cloud") return fetchAlQuranCloudRange(info, surah, from, to);
  const numbers = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  return mapLimited(numbers, MAX_CONCURRENT_FETCHES, (n) => fetchQuranApiVerse(info, surah, n));
}

/**
 * One āyah in a locale's edition, or null if the source cannot supply it.
 * Invalid references still throw RangeError before any request.
 */
export async function getAyah(
  surah: number,
  ayah: number,
  locale: QuranLocale,
): Promise<AyahText | null> {
  assertReference(surah, ayah);
  const edition = EDITION_BY_LOCALE[locale];
  try {
    const [text] = await getEditionRange(edition, surah, ayah, ayah);
    return { surah, ayah, locale, edition, text };
  } catch (err) {
    if (err instanceof QuranSourceError) return null;
    throw err;
  }
}

const ARABIC_INDIC = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

export function toArabicIndic(n: number): string {
  return String(n)
    .split("")
    .map((d) => ARABIC_INDIC[Number(d)] ?? d)
    .join("");
}

/** Arabic verses joined RTL with Arabic-Indic verse numbers between them. */
function joinArabic(parts: string[], from: number): string {
  return parts.map((text, i) => `${text} ${toArabicIndic(from + i)}`).join(" ");
}

export interface AyahRange {
  /** Verses joined RTL with Arabic-Indic verse numbers between them. */
  arabic: string | null;
  /** Translation verses joined with spaces. */
  translation: string | null;
}

/**
 * Strict form for cards and anything shared: Arabic and English both
 * resolve, or this throws QuranSourceError.
 */
export async function getAyahRangeStrict(
  surah: number,
  from: number,
  to: number = from,
): Promise<{ arabic: string; translation: string }> {
  assertAyahRange(surah, from, to);
  const [arabic, translation] = await Promise.all([
    getEditionRange(ARABIC_EDITION, surah, from, to),
    getEditionRange(ENGLISH_EDITION, surah, from, to),
  ]);
  return { arabic: joinArabic(arabic, from), translation: translation.join(" ") };
}

/**
 * Lenient form for pages: a part that cannot be resolved is null, and the
 * page shows its "could not load" state instead of the verse.
 */
export async function getAyahRange(
  surah: number,
  from: number,
  to: number = from,
  withTranslation = true,
): Promise<AyahRange> {
  assertAyahRange(surah, from, to);
  const settle = (edition: string) =>
    getEditionRange(edition, surah, from, to).catch((err) => {
      if (err instanceof QuranSourceError) return null;
      throw err;
    });
  const [arabic, translation] = await Promise.all([
    settle(ARABIC_EDITION),
    withTranslation ? settle(ENGLISH_EDITION) : Promise.resolve(null),
  ]);
  return {
    arabic: arabic ? joinArabic(arabic, from) : null,
    translation: translation ? translation.join(" ") : null,
  };
}
