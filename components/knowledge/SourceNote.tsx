import type { ReactNode } from "react";
import MonoLabel from "@/components/primitives/MonoLabel";

export type SourceStatus = "by-reference" | "verified" | "needs-source" | "sample";

const STATUS_TEXT: Record<SourceStatus, string> = {
  "by-reference": "Fetched by reference",
  verified: "Verified by reviewer",
  "needs-source": "Needs a source before publication",
  sample: "Sample text, not reviewed",
};

/**
 * SourceReference, set as a manuscript margin note (hāshiya): the source
 * sits beside the claim it supports instead of in a footer nobody reads.
 * The status line is always rendered — a note can never look more
 * certain than it is.
 */
export default function SourceNote({
  label,
  status,
  children,
  className = "",
}: {
  /** What kind of source, e.g. "Āyah", "Anecdote". */
  label: string;
  status: SourceStatus;
  children: ReactNode;
  className?: string;
}) {
  /* Signal red on paper is 3.7:1 — below AA for small text — so status
     text stays ink/deep/muted and urgency is carried by a signal marker. */
  const statusTone =
    status === "needs-source"
      ? "border-s-[3px] border-signal ps-2 font-semibold text-ink"
      : status === "verified"
        ? "text-deep"
        : "text-muted";
  return (
    <aside
      className={`border-t border-t-gold pt-3 text-[14px] leading-[1.5] ${className}`}
      data-component="source-note"
      data-status={status}
    >
      <MonoLabel as="p" className="text-ink">
        {label}
      </MonoLabel>
      <div className="mt-1.5 text-ink">{children}</div>
      <p className={`mt-2 text-[13px] ${statusTone}`}>{STATUS_TEXT[status]}</p>
    </aside>
  );
}
