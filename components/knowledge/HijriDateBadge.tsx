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
  showArabic = true,
  className = "",
}: {
  date: Date;
  showArabic?: boolean;
  className?: string;
}) {
  const h = toHijri(date);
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
      <MonoLabel className="text-muted" title={HIJRI_CAVEAT}>
        {HIJRI_METHOD_LABEL}
      </MonoLabel>
    </span>
  );
}
