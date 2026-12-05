import { useId } from "react";
import { starAndCrossTile } from "@/lib/ornament/geometry";
import { TONES, type OrnamentTone } from "./tones";

/**
 * MosaicPattern — a seamless eight-fold star-and-cross field drawn as one
 * SVG <pattern>. Decorative only: aria-hidden, never carries text (no
 * scripture is ever placed inside a repeated or cropped pattern), never
 * animated (contract §Motion: "animate reveals, never illustrations").
 *
 * Fills its positioned parent; give the parent a size.
 */
export default function KhatamField({
  tone = "manuscript",
  tile = 32,
  strokeWidth = 0.9,
  opacity = 1,
  withGround = true,
  className = "",
}: {
  tone?: OrnamentTone;
  /** Repeat size in CSS px. */
  tile?: number;
  strokeWidth?: number;
  opacity?: number;
  /** Paint the tone's ground colour behind the lines. */
  withGround?: boolean;
  className?: string;
}) {
  const id = `khatam-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const t = starAndCrossTile(tile);
  const { line, ground, boss } = TONES[tone];

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
      data-ornament="khatam-field"
    >
      <defs>
        <pattern id={id} width={tile} height={tile} patternUnits="userSpaceOnUse">
          <g fill="none" style={{ stroke: line }} strokeWidth={strokeWidth} strokeLinejoin="round">
            {t.stars.map((d, i) => (
              <path key={`s${i}`} d={d} />
            ))}
            {t.straps.map((d, i) => (
              <path key={`t${i}`} d={d} strokeOpacity={0.55} />
            ))}
          </g>
          <path d={t.boss} style={{ fill: boss }} fillOpacity={0.85} />
        </pattern>
      </defs>
      {withGround && <rect width="100%" height="100%" style={{ fill: ground }} />}
      <rect width="100%" height="100%" fill={`url(#${id})`} opacity={opacity} />
    </svg>
  );
}
