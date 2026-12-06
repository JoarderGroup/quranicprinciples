import { useId } from "react";
import { mashrabiyaTile } from "@/lib/ornament/geometry";
import { TONES, type OrnamentTone } from "./tones";

/**
 * MashrabiyaBorder: a restrained lattice band, inspired by turned-wood
 * screens, drawn from lib/ornament/geometry (mashrabiyaTile). A horizontal
 * band between gold rules, for section ends and biography/timeline edges.
 * Decorative only: aria-hidden, no text, never animated.
 */
export default function MashrabiyaBorder({
  tone = "manuscript",
  height = 18,
  className = "",
}: {
  tone?: OrnamentTone;
  /** Band height in px; the tile is square, so this is also the repeat. */
  height?: 14 | 18 | 24;
  className?: string;
}) {
  const id = `mash-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const t = mashrabiyaTile(height);
  const { line } = TONES[tone];
  return (
    <div aria-hidden="true" className={`relative border-y ${className}`} style={{ height: height + 2, borderColor: line }} data-ornament="mashrabiya-border">
      <svg focusable="false" className="pointer-events-none absolute inset-0 h-full w-full">
        <defs>
          <pattern id={id} width={t.size} height={t.size} patternUnits="userSpaceOnUse">
            <g fill="none" stroke={line} strokeWidth={0.8} vectorEffect="non-scaling-stroke">
              <path d={t.bead} />
              <path d={t.inner} />
              {t.spindles.map((d) => <path key={d} d={d} />)}
              {t.corners.map((d) => <path key={d} d={d} />)}
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${id})`} />
      </svg>
    </div>
  );
}
