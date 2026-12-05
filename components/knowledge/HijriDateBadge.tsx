import { HIJRI_CAVEAT, HIJRI_METHOD_LABEL, toHijri } from "@/lib/hijri";
import Bidi from "@/components/arabic/Bidi";
import MonoLabel from "@/components/primitives/MonoLabel";

/**
 * HijriDateBadge — the date slot every QP template carries (post frame,
 * reel frame, article byline). Always states its method, because a
 * calculated date can differ from a local sighting.
 */
export default function HijriDateBadge({
  date,
  timeZone = "UTC",
  showArabic = true,
  className = "",
}: {
  date: Date;
  /** IANA zone the reader's day is counted in; the Hijri date and the
   * machine-readable <time> value always use the same zone. */
  timeZone?: string;
  showArabic?: boolean;
  className?: string;
}) {
  const h = toHijri(date, timeZone);
  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-3 gap-y-1 ${className}`}>
      <time dateTime={h.iso} dir="ltr" className="font-display text-[15px] font-semibold">
        {h.en}
      </time>
      {showArabic && (
        <Bidi lang="ar" dir="rtl" className="font-arabic-ui text-[14px] text-deep">
          {h.ar}
        </Bidi>
      )}
      <MonoLabel className="text-muted">{HIJRI_METHOD_LABEL}</MonoLabel>
      {/* Visible text, not a tooltip: touch and keyboard users must see it too. */}
      <span className="basis-full text-[13px] leading-[1.4] text-muted">{HIJRI_CAVEAT}</span>
    </span>
  );
}
