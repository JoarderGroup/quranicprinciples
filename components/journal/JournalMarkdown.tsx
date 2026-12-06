import type { ReactNode } from "react";
import Ayah from "@/components/arabic/Ayah";
import { blocksOf, parseCitation, type Note } from "@/lib/journal/citations";

/** A blockquote whose citation is `**(Qur'an S:A)**` or `**(Qur'an S:A–B)**`. */
const QURAN_CITE = /\*\*\(Qur'an (\d{1,3}):(\d{1,3})(?:[–-](\d{1,3}))?\)\*\*\s*$/;
/** A blockquote cited to a hadith collection. */
const HADITH_CITE = /\*\*\(\*?Sahih|\*\*\(\*?Sunan|\*\*\(\*?Jami/;

export interface QuoteLabels {
  quoteHeld: string;
  openOnQuranCom: string;
  note: string;
}

/** Hands out the section's notes in reading order. */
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

function inline(text: string, next: () => Note | undefined, label: string): ReactNode[] {
  const result: ReactNode[] = [];
  const token = /(\*\*.+?\*\*|\*[^*\n]+\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  let cursorAt = 0;

  for (const match of text.matchAll(token)) {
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
 * reference (lib/quran.ts) with its reference and a quran.com link.
 *
 * Every citation the author marked becomes a numbered note marker; `notes`
 * (from notesFor on the same body) supplies the numbers.
 */
export default function JournalMarkdown({ body, labels, notes = [] }: { body: string; labels: QuoteLabels; notes?: Note[] }) {
  const next = cursor(notes);
  return blocksOf(body).map((block, index) => {
    if (block.startsWith("> ")) {
      const text = block.replace(/^>\s?/gm, " ").trim();
      const q = text.match(QURAN_CITE);
      if (q) {
        const surah = Number(q[1]);
        const from = Number(q[2]);
        const to = q[3] ? Number(q[3]) : undefined;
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
      const cls = HADITH_CITE.test(text) ? "qp-hadith" : "qp-pull";
      return <blockquote key={index} className={cls}>{inline(text, next, labels.note)}</blockquote>;
    }
    if (block.startsWith("### ")) {
      return <h3 key={index} className="mt-8 font-editorial text-[22px] leading-tight">{inline(block.slice(4), next, labels.note)}</h3>;
    }
    if (block.split(/\r?\n/).every((line) => /^[-*]\s+/.test(line))) {
      return <ul key={index} className="my-6 list-disc space-y-2 ps-6">{block.split(/\r?\n/).map((line, item) => <li key={item}>{inline(line.replace(/^[-*]\s+/, ""), next, labels.note)}</li>)}</ul>;
    }
    return <p key={index} className="mb-6">{inline(block.replace(/\r?\n/g, " "), next, labels.note)}</p>;
  });
}
