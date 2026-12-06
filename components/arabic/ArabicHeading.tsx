import type { ElementType, ReactNode } from "react";
import ManuscriptDivider from "@/components/ornament/ManuscriptDivider";

/**
 * Arabic heading system (QP-0203 M4). Every variant is TYPESET Unicode in a
 * licensed OFL font already shipped with the site (Noto Kufi Arabic, Amiri
 * Quran): selectable, searchable, read by screen readers, with lang and dir
 * set. None of it is drawn or generated calligraphy. Hand-made calligraphy
 * (e.g. Qalam Studio) is a separate, licensed, reviewer-approved image asset
 * with the same text as its accessible name; it is not produced here.
 *
 * Never use this for āyah text: āyāt go through <Ayah> by reference.
 *
 *  principle  – Kufi display, the name of a principle (title folio)
 *  surah      – Amiri Quran between gold rules, for a sūrah's NAME only
 *  section    – Kufi, small, for editorial section titles beside Latin
 *  biography  – Amiri Quran name with a Latin name line under it
 *  vocab      – a single word at card scale, Amiri Quran with full tashkīl
 *  chapter    – a manuscript chapter divider: rule, centred name, rule
 */
export type ArabicHeadingVariant = "principle" | "surah" | "section" | "biography" | "vocab" | "chapter";

const STYLES: Record<ArabicHeadingVariant, string> = {
  principle: "font-arabic-ui font-extrabold text-[clamp(56px,7.4vw,112px)] leading-[1.35]",
  surah: "font-quran text-[clamp(30px,3.6vw,44px)] leading-[1.9]",
  section: "font-arabic-ui font-semibold text-[clamp(20px,2vw,24px)] leading-[1.6]",
  // Amiri Quran has deep descenders (م, ع): generous leading and a gap
  // before the Latin line, so marks never touch it.
  biography: "font-quran text-[clamp(36px,4.6vw,60px)] leading-[2.1] pb-1",
  vocab: "font-quran text-[clamp(34px,4vw,48px)] leading-[2.1]",
  chapter: "font-quran text-[clamp(24px,2.6vw,32px)] leading-[1.9]",
};

export default function ArabicHeading({
  arabic,
  variant,
  as: Tag = "h2",
  latin,
  className = "",
}: {
  arabic: string;
  variant: ArabicHeadingVariant;
  as?: ElementType;
  /** Latin line (transliteration or English name), rendered under the Arabic. */
  latin?: ReactNode;
  className?: string;
}) {
  const centred = variant === "surah" || variant === "chapter";
  const ar = (
    <span lang="ar" dir="rtl" className={`ar-block block ${STYLES[variant]}`} style={centred ? { textAlign: "center" } : undefined}>
      {arabic}
    </span>
  );
  if (variant === "surah" || variant === "chapter") {
    return (
      <Tag className={`qp-ar-heading ${className}`} data-variant={variant}>
        <ManuscriptDivider weight={variant === "surah" ? "major" : "minor"} />
        {ar}
        {latin && <span className="block text-center font-editorial text-[17px] italic text-muted">{latin}</span>}
        <ManuscriptDivider weight={variant === "surah" ? "major" : "minor"} />
      </Tag>
    );
  }
  return (
    <Tag className={`qp-ar-heading ${className}`} data-variant={variant}>
      {ar}
      {latin && <span className="mt-2 block font-editorial text-[clamp(18px,2vw,24px)] text-muted">{latin}</span>}
    </Tag>
  );
}
