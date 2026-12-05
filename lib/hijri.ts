/**
 * Hijri date for display. CALCULATED, not sighted: uses the ICU Umm al-Qura
 * calendar shipped with Node/browsers. The calendar convention is an OPEN
 * founder decision (D-08 in the resource registry) — this module makes the
 * method explicit so it can be swapped without touching components.
 */
export const HIJRI_METHOD = "islamic-umalqura" as const;
export const HIJRI_METHOD_LABEL = "Calculated (Umm al-Qura)";
export const HIJRI_CAVEAT = "Local moon sighting may differ by a day.";

export interface HijriDate {
  /** e.g. "15 Jumada II 1448 AH" */
  en: string;
  /** Arabic, Arabic-Indic digits, e.g. "١٥ جمادى الآخرة ١٤٤٨ هـ" */
  ar: string;
  /** Machine-readable Gregorian civil date for <time dateTime>, in the same
   * time zone as the Hijri date (so the two always describe the same day). */
  iso: string;
  method: typeof HIJRI_METHOD;
}

/** YYYY-MM-DD for the given instant in `timeZone`. */
function civilDate(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone,
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function toHijri(date: Date, timeZone = "UTC"): HijriDate {
  if (Number.isNaN(date.getTime())) throw new RangeError("invalid date");
  const en = new Intl.DateTimeFormat(`en-u-ca-${HIJRI_METHOD}`, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone,
  }).formatToParts(date);
  const pick = (t: string) => en.find((p) => p.type === t)?.value ?? "";
  const ar = new Intl.DateTimeFormat(`ar-SA-u-ca-${HIJRI_METHOD}-nu-arab`, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone,
  }).format(date);
  return {
    en: `${pick("day")} ${pick("month")} ${pick("year")}`.replace(/\s+AH$/, "") + " AH",
    ar,
    iso: civilDate(date, timeZone),
    method: HIJRI_METHOD,
  };
}
