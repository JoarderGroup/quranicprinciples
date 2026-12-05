import type { ReactNode } from "react";
import SectionLabel from "@/components/primitives/SectionLabel";
import "./editorial.css";

/**
 * EditorialArticle — the long-form reading layout ("hāshiya" direction).
 *
 * A single serif text column held to a ~62-character measure, with a
 * margin column beside it for source notes, the way manuscript commentary
 * sits beside the main text. On narrow screens each note drops directly
 * under the paragraph it annotates, so the source is never far from the
 * claim.
 */
export function EditorialArticle({
  kicker,
  title,
  dek,
  byline,
  children,
  className = "",
}: {
  kicker: ReactNode;
  title: string;
  dek: string;
  byline?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <article className={className} data-component="editorial-article">
      <header className="max-w-[48rem]">
        {/* Contract §Layout: the section label above an H2 is SectionLabel. */}
        <SectionLabel>{kicker}</SectionLabel>
        <h2 className="mt-4 font-display text-[clamp(36px,5.4vw,64px)] font-black leading-[0.98] tracking-[-0.035em]">
          {title}
        </h2>
        <p className="mt-5 max-w-[40rem] font-editorial text-[clamp(21px,2.2vw,26px)] leading-[1.4] text-muted">
          {dek}
        </p>
        {byline && <div className="mt-6 border-t border-rule pt-4">{byline}</div>}
      </header>
      <div className="mt-10 grid gap-10">{children}</div>
    </article>
  );
}

/** One run of body text plus its margin note(s). */
export function ArticleSection({
  children,
  note,
  dropCap = false,
}: {
  children: ReactNode;
  note?: ReactNode;
  dropCap?: boolean;
}) {
  return (
    <section className="grid gap-5 md:grid-cols-[minmax(0,38rem)_15rem] md:gap-12">
      <div
        className={`qp-prose font-editorial text-[clamp(19px,1.9vw,22px)] leading-[1.62] ${
          dropCap ? "qp-dropcap" : ""
        }`}
      >
        {children}
      </div>
      {note && <div className="grid content-start gap-6">{note}</div>}
    </section>
  );
}
