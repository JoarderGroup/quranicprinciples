import Rosette from "./Rosette";
import type { OrnamentTone } from "./tones";

/**
 * ManuscriptDivider — an ornamental section break: hairlines that fade in
 * toward a central rosette, after the illuminated section markers of
 * manuscript practice. Announced to assistive tech as a separator only.
 *
 * `weight="major"` adds flanking medallions; use it at most once per page
 * (it replaces the contract's 3px --ink major break on ornamented pages).
 */
export default function ManuscriptDivider({
  weight = "minor",
  tone = "manuscript",
  className = "",
}: {
  weight?: "minor" | "major";
  tone?: OrnamentTone;
  className?: string;
}) {
  const fadeIn = "linear-gradient(to right, transparent, var(--gold))";
  const fadeOut = "linear-gradient(to left, transparent, var(--gold))";
  return (
    <div
      role="separator"
      className={`flex items-center gap-3 ${className}`}
      data-component="manuscript-divider"
    >
      <span aria-hidden="true" className="h-px flex-1 rtl:rotate-180" style={{ background: fadeIn }} />
      {weight === "major" && <Rosette tone={tone} size={12} />}
      <Rosette tone={tone} size={weight === "major" ? 30 : 22} />
      {weight === "major" && <Rosette tone={tone} size={12} />}
      <span aria-hidden="true" className="h-px flex-1 rtl:rotate-180" style={{ background: fadeOut }} />
    </div>
  );
}
