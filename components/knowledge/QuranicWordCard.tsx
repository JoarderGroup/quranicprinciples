import { useId, type ReactNode } from "react";
import Bidi from "@/components/arabic/Bidi";
import MonoLabel from "@/components/primitives/MonoLabel";
import KhatamField from "@/components/ornament/KhatamField";

export interface QuranicWord {
  arabic: string;
  transliteration: string;
  glossEn: string;
  glossBn?: string;
  root: string;
  /** Root occurrence count and whether a reviewer has checked it. */
  occurrences?: { value: number; verified: boolean; source: string };
  /** Where the word appears, by reference only. */
  anchor: { surah: number; ayah: number };
  reviewStatus: "draft" | "in-review" | "approved";
}

const REVIEW_TEXT: Record<QuranicWord["reviewStatus"], string> = {
  draft: "Draft · not reviewed",
  "in-review": "With reviewer",
  approved: "Reviewer approved",
};

/**
 * QuranicWordCard — one entry of the vocabulary library (QP-K01). The
 * ornament fills only the word's plate; the facts below sit on a plain
 * surface. Unverified numbers say so on the card itself.
 *
 * The anchor āyah is passed in as a slot (render <Ayah> there) so the text
 * is always fetched by reference, never stored on the word record.
 */
export default function QuranicWordCard({
  word,
  ayahSlot,
  className = "",
}: {
  word: QuranicWord;
  ayahSlot?: ReactNode;
  className?: string;
}) {
  const { occurrences } = word;
  const titleId = `qwc-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <article
      className={`grid border border-ink bg-paper ${className}`}
      data-component="quranic-word-card"
      aria-labelledby={titleId}
    >
      <div className="relative grid min-h-[220px] place-items-center overflow-hidden px-6 py-10">
        <KhatamField tone="deep" tile={36} opacity={0.42} />
        <span
          lang="ar"
          dir="rtl"
          className="relative px-5 font-arabic-ui text-[clamp(56px,8vw,92px)] font-extrabold leading-[1.4]"
          style={{ background: "var(--orn-deep-ground, var(--deep))", color: "var(--orn-on-deep, var(--paper))" }}
        >
          {word.arabic}
        </span>
      </div>

      <div className="grid gap-4 border-t border-ink p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h3 id={titleId} className="font-display text-[28px] font-black tracking-[-0.035em]">
            {word.transliteration}
          </h3>
          {/* Status text stays ink (AA); unreviewed states carry a signal rule
              as the marker, never signal-coloured small text (B-05 / F-05). */}
          <MonoLabel
            className={
              word.reviewStatus === "approved"
                ? "text-deep"
                : "border-s-[3px] border-signal ps-2 text-ink"
            }
          >
            {REVIEW_TEXT[word.reviewStatus]}
          </MonoLabel>
        </div>
        <p className="font-editorial text-[22px] italic leading-[1.3]">
          {word.glossEn}
          {word.glossBn && (
            <>
              {" · "}
              <Bidi lang="bn" dir="ltr" className="font-bangla-body not-italic text-[18px]">
                {word.glossBn}
              </Bidi>
            </>
          )}
        </p>

        <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 border-t border-rule pt-4 text-[14px]">
          <dt><MonoLabel className="text-muted">Root</MonoLabel></dt>
          <dd>
            <Bidi lang="ar" dir="rtl" className="font-arabic-ui text-[15px]">
              {word.root}
            </Bidi>
          </dd>
          <dt><MonoLabel className="text-muted">Occurs</MonoLabel></dt>
          <dd>
            {occurrences ? (
              <>
                <span className="font-display font-semibold">{occurrences.value} times</span>{" "}
                <span className={occurrences.verified ? "text-deep" : "border-b-2 border-signal text-ink"}>
                  ({occurrences.verified ? "verified" : "unverified"}: {occurrences.source})
                </span>
              </>
            ) : (
              <span className="text-muted">Not yet counted</span>
            )}
          </dd>
          <dt><MonoLabel className="text-muted">Anchor</MonoLabel></dt>
          <dd className="font-display">
            Sūrah {word.anchor.surah}, āyah {word.anchor.ayah}
          </dd>
        </dl>

        {ayahSlot && <div className="border-t border-rule pt-4">{ayahSlot}</div>}
      </div>
    </article>
  );
}
