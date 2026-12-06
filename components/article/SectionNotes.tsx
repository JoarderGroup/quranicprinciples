"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Margin notes for one section. From 1024 px they sit open in the hāshiya
 * column beside the text; below that they are a disclosure under the
 * section, closed until the reader opens it or follows a note marker
 * (fragment navigation opens a closed <details> in current browsers; the
 * hashchange handler covers the rest).
 */
export default function SectionNotes({ summary, children }: { summary: string; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const wide = window.matchMedia("(min-width: 1024px)");
    const sync = () => {
      if (wide.matches) el.open = true;
    };
    const follow = () => {
      let id = "";
      try {
        id = decodeURIComponent(location.hash.slice(1));
      } catch {
        return; // a malformed fragment such as #% must not break the notes
      }
      if (id && el.querySelector(`[id="${CSS.escape(id)}"]`)) el.open = true;
    };
    sync();
    follow();
    wide.addEventListener("change", sync);
    window.addEventListener("hashchange", follow);
    return () => {
      wide.removeEventListener("change", sync);
      window.removeEventListener("hashchange", follow);
    };
  }, []);
  return (
    <details ref={ref} className="qp-notes">
      <summary>{summary}</summary>
      <ol className="qp-notes-list">{children}</ol>
    </details>
  );
}
