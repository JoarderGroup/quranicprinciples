import type { ReactNode } from "react";

/**
 * ManuscriptFrame: the double-rule frame (jadwal) of a manuscript page, with
 * no pattern band. The quiet default for content panels; Hāshiya pages use it
 * where IslamicFrame/MosaicFrame would be too much. Gold rules only, logical
 * properties, no radius or shadow. Decoration never carries text.
 */
export default function ManuscriptFrame({
  as: Tag = "div",
  gap = 4,
  className = "",
  innerClassName = "",
  children,
}: {
  as?: "div" | "section" | "figure" | "header" | "aside";
  /** Space between the two rules, in px. */
  gap?: 3 | 4 | 6;
  className?: string;
  innerClassName?: string;
  children: ReactNode;
}) {
  return (
    <Tag className={`border border-gold ${className}`} style={{ padding: gap }} data-ornament="manuscript-frame">
      <div className={`border border-gold ${innerClassName}`}>{children}</div>
    </Tag>
  );
}
