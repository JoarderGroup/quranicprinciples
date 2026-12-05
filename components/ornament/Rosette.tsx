import { rosette } from "@/lib/ornament/geometry";
import { TONES, type OrnamentTone } from "./tones";

/**
 * Free-standing eight-fold rosette (khatam + strap + octagonal core).
 * Used as frame corner medallions and divider centrepieces. Decorative.
 */
export default function Rosette({
  size = 28,
  tone = "manuscript",
  className = "",
}: {
  size?: number | string;
  tone?: OrnamentTone;
  className?: string;
}) {
  const R = 50;
  const g = rosette(R - 1.5);
  const { line, ground, boss } = TONES[tone];
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox={`${-R} ${-R} ${R * 2} ${R * 2}`}
      width={size}
      height={size}
      className={className}
      data-ornament="rosette"
    >
      <path d={g.star} style={{ fill: ground, stroke: line }} strokeWidth={3} strokeLinejoin="round" />
      <path d={g.strap} fill="none" style={{ stroke: line }} strokeWidth={2.2} strokeLinejoin="round" />
      <path d={g.core} style={{ fill: boss }} />
    </svg>
  );
}
