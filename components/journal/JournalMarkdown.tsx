import type { ReactNode } from "react";

function inline(text: string): ReactNode[] {
  const result: ReactNode[] = [];
  const token = /(\*\*.+?\*\*|\*[^*\n]+\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  let cursor = 0;

  for (const match of text.matchAll(token)) {
    const index = match.index ?? 0;
    if (index > cursor) result.push(text.slice(cursor, index));
    const value = match[0];
    if (value.startsWith("**")) result.push(<strong key={index}>{inline(value.slice(2, -2))}</strong>);
    else if (value.startsWith("*")) result.push(<em key={index}>{value.slice(1, -1)}</em>);
    else {
      const link = value.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
      if (link) {
        result.push(
          <a key={index} href={link[2]} target="_blank" rel="noreferrer" className="underline decoration-rule underline-offset-4 hover:decoration-signal">
            {link[1]}
          </a>,
        );
      }
    }
    cursor = index + value.length;
  }
  if (cursor < text.length) result.push(text.slice(cursor));
  return result;
}

export default function JournalMarkdown({ body }: { body: string }) {
  const blocks = body.split(/\r?\n\s*\r?\n/).map((block) => block.trim()).filter(Boolean);
  return blocks.map((block, index) => {
    if (block.startsWith("> ")) {
      return <blockquote key={index} className="my-8 border-s-2 border-signal ps-5 font-editorial text-[22px] italic leading-[1.35]">{inline(block.replace(/^>\s?/gm, " ").trim())}</blockquote>;
    }
    if (block.startsWith("### ")) {
      return <h3 key={index} className="mt-8 font-display text-[20px] leading-tight">{inline(block.slice(4))}</h3>;
    }
    if (block.split(/\r?\n/).every((line) => /^[-*]\s+/.test(line))) {
      return <ul key={index} className="my-6 list-disc space-y-2 ps-6 leading-[1.75]">{block.split(/\r?\n/).map((line, item) => <li key={item}>{inline(line.replace(/^[-*]\s+/, ""))}</li>)}</ul>;
    }
    return <p key={index} className="mb-5 text-[17px] leading-[1.8]">{inline(block.replace(/\r?\n/g, " "))}</p>;
  });
}
