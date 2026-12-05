import type { ReactNode } from "react";
import KhatamField from "./KhatamField";
import Rosette from "./Rosette";
import { TONES, type OrnamentTone } from "./tones";

/**
 * IslamicFrame — a manuscript-style frame: a double gold ruling (the
 * jadwal of a manuscript page) around a narrow star-and-cross band, with
 * rosette medallions at the corners, around a calm reading panel.
 *
 * The ornament lives only in the band; content sits on a plain surface so
 * text contrast is untouched. Band width is fluid (14px → 28px) so the
 * frame never crowds mobile text. Uses logical properties, so it mirrors
 * correctly under dir="rtl". No radius, no shadow (contract §Forbidden).
 */
export default function IslamicFrame({
  tone = "manuscript",
  surface = "paper",
  as: Tag = "div",
  className = "",
  innerClassName = "",
  children,
}: {
  /** Ornament tone for the band. */
  tone?: OrnamentTone;
  /** The inner reading surface. */
  surface?: "paper" | "recessed" | "ink";
  as?: "div" | "section" | "figure" | "header";
  className?: string;
  innerClassName?: string;
  children: ReactNode;
}) {
  const line = TONES[tone].line;
  const surfaceClass =
    surface === "ink" ? "bg-ink text-paper" : surface === "recessed" ? "bg-paper-2" : "bg-paper";
  const corners = [
    "top-0 start-0 -translate-x-1/2 -translate-y-1/2 rtl:translate-x-1/2",
    "top-0 end-0 translate-x-1/2 -translate-y-1/2 rtl:-translate-x-1/2",
    "bottom-0 start-0 -translate-x-1/2 translate-y-1/2 rtl:translate-x-1/2",
    "bottom-0 end-0 translate-x-1/2 translate-y-1/2 rtl:-translate-x-1/2",
  ];

  return (
    <Tag
      className={`border p-[3px] ${className}`}
      style={{ borderColor: line, ["--qp-band" as string]: "clamp(14px, 2.6vw, 28px)" }}
      data-component="islamic-frame"
    >
      <div className="relative border p-[var(--qp-band)]" style={{ borderColor: line }}>
        <KhatamField tone={tone} tile={28} />
        {/* Corner medallions sit on the inner ruling's corners. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-[var(--qp-band)]">
          {corners.map((pos) => (
            <span key={pos} className={`absolute z-10 block ${pos}`}>
              <Rosette tone={tone} size="calc(var(--qp-band) * 1.35)" />
            </span>
          ))}
        </div>
        <div className={`relative border p-[3px] ${surfaceClass}`} style={{ borderColor: line }}>
          <div className={`border ${innerClassName}`} style={{ borderColor: line }}>
            {children}
          </div>
        </div>
      </div>
    </Tag>
  );
}
