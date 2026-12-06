import type { ReactNode } from "react";
import Ayah from "@/components/arabic/Ayah";
import { blocksOf, INLINE_TOKEN, parseBlock, parseCitation, type Note } from "@/lib/journal/citations";

export interface QuoteLabels {
  quoteHeld: string;
  openOnQuranCom: string;
  note: string;
}

/** Hands out one block's notes in reading order. */
function cursor(notes: Note[]) {
  let i = 0;
  return () => notes[i++];
}

function Marker({ note, label }: { note: Note | undefined; label: string }) {
  if (!note) return null;
  return (
    <sup className="qp-noteref">
      <a id={`ref-${note.n}`} href={`#note-${note.n}`} aria-label={`${label} ${note.n}`}>
        {note.n}
      </a>
    </sup>
  );
}

/** Mirrors inlineCitations() in lib/journal/citations.ts token for token. */
function inline(text: string, next: () => Note | undefined, label: string): ReactNode[] {
  const result: ReactNode[] = [];
  let cursorAt = 0;

  for (const match of text.matchAll(INLINE_TOKEN)) {
    const index = match.index ?? 0;
    if (index > cursorAt) result.push(text.slice(cursorAt, index));
    const value = match[0];
    const cite = value.startsWith("**(") && value.endsWith(")**") ? parseCitation(value.slice(3, -3)) : null;
    if (cite) result.push(<Marker key={index} note={next()} label={label} />);
    else if (value.startsWith("**")) result.push(<strong key={index}>{inline(value.slice(2, -2), next, label)}</strong>);
    else if (value.startsWith("*")) result.push(<em key={index}>{value.slice(1, -1)}</em>);
    else {
      const link = value.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
      if (link) {
        result.push(
          <a key={index} href={link[2]} target="_blank" rel="noreferrer" className="underline decoration-rule underline-offset-4 hover:decoration-deep">
            {link[1]}
          </a>,
        );
      }
    }
    cursorAt = index + value.length;
  }
  if (cursorAt < text.length) result.push(text.slice(cursorAt));
  return result;
}

/**
 * Renders journal Markdown. Qur'anic quotations are NOT printed from the
 * Markdown: the English in the file is a Saheeh International quotation, held
 * back until its licence is confirmed (F-03). The āyah is shown in Arabic by
 * reference (lib/quran.ts) with its reference and a quran.com link. A
 * quotation that mentions a Qur'an reference in any other form is held too
 * (parseBlock fails closed).
 *
 * Blocks and notes come from the same parser (lib/journal/citations.ts), and
 * each block takes only its own notes, so a marker can never borrow another
 * block's number.
 */
export default function JournalMarkdown({ body, labels, notes = [] }: { body: string; labels: QuoteLabels; notes?: Note[] }) {
  return blocksOf(body).map((raw, index) => {
    const b = parseBlock(raw);
    const next = cursor(notes.filter((n) => n.block === index));
    switch (b.kind) {
      case "quran-quote": {
        const { surah, from, to } = b;
        const ref = `${surah}:${from}${to ? `–${to}` : ""}`;
        const note = next();
        return (
          <div key={index} className="qp-ayah-quote">
            <div>
              <Ayah
                surah={surah}
                from={from}
                to={to}
                withTranslation={false}
                sourceLine={
                  <span className="qp-ayah-ref">
                    Qur&apos;an {ref}
                    <Marker note={note} label={labels.note} /> ·{" "}
                    <a href={`https://quran.com/${surah}/${from}${to ? `-${to}` : ""}`} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                      {labels.openOnQuranCom}
                    </a>
                    <br />
                    {labels.quoteHeld}
                  </span>
                }
              />
            </div>
          </div>
        );
      }
      case "held-quote": {
        const markers: ReactNode[] = [];
        for (let n = next(); n; n = next()) markers.push(<Marker key={n.n} note={n} label={labels.note} />);
        return (
          <p key={index} className="qp-pending my-8" data-held="quotation">
            {labels.quoteHeld}
            {markers}
          </p>
        );
      }
      case "quote":
        return <blockquote key={index} className={b.hadith ? "qp-hadith" : "qp-pull"}>{inline(b.text, next, labels.note)}</blockquote>;
      case "h3":
        return <h3 key={index} className="mt-8 font-editorial text-[22px] leading-tight">{inline(b.text, next, labels.note)}</h3>;
      case "ul":
        return <ul key={index} className="my-6 list-disc space-y-2 ps-6">{b.items.map((item, i) => <li key={i}>{inline(item, next, labels.note)}</li>)}</ul>;
      case "p":
        return <p key={index} className="mb-6">{inline(b.text, next, labels.note)}</p>;
    }
  });
}
