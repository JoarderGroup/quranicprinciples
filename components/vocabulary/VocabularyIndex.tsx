"use client";

import { useId, useMemo, useState } from "react";
import { Link } from "@/i18n/navigation";
import { searchVocabulary } from "@/lib/knowledge/search";

export interface IndexItem {
  slug: string;
  arabic: string;
  transliteration: string;
  root: string;
  meaning: { en: string };
  reviewed: boolean;
  refs: string[];
  principles: { slug: string; title: string }[];
}

export interface IndexLabels {
  search: string;
  searchHint: string;
  root: string;
  allRoots: string;
  results: string; // contains {n}
  none: string;
  reviewed: string;
  unreviewed: string;
  refs: string;
  principles: string;
  clear: string;
}

/**
 * Vocabulary index with Arabic/transliteration search and a root filter.
 * Works over the records passed in; with JavaScript off, the full list shows.
 */
export default function VocabularyIndex({ items, roots, labels }: { items: IndexItem[]; roots: string[]; labels: IndexLabels }) {
  const [q, setQ] = useState("");
  const [root, setRoot] = useState("");
  const id = useId();
  const shown = useMemo(() => searchVocabulary(items, { q, root }), [items, q, root]);

  return (
    <div className="mt-10">
      <form role="search" className="qp-vocab-search" onSubmit={(e) => e.preventDefault()}>
        <div className="qp-field">
          <label htmlFor={`${id}-q`} className="qp-field-label">{labels.search}</label>
          <input id={`${id}-q`} type="search" className="qp-input" value={q} onChange={(e) => setQ(e.target.value)} aria-describedby={`${id}-hint`} autoComplete="off" spellCheck={false} />
          <small id={`${id}-hint`} className="text-[13px] text-muted">{labels.searchHint}</small>
        </div>
        <div className="qp-field">
          <label htmlFor={`${id}-root`} className="qp-field-label">{labels.root}</label>
          <select id={`${id}-root`} className="qp-input" value={root} onChange={(e) => setRoot(e.target.value)}>
            <option value="">{labels.allRoots}</option>
            {roots.map((r) => (
              <option key={r} value={r} lang="ar">{r}</option>
            ))}
          </select>
        </div>
        {(q || root) && (
          <button type="button" className="qp-link self-end" onClick={() => { setQ(""); setRoot(""); }}>
            {labels.clear}
          </button>
        )}
      </form>

      <p className="mt-6 text-[14px] text-muted" role="status" aria-live="polite">
        {labels.results.replace("{n}", String(shown.length))}
      </p>

      {shown.length === 0 ? (
        <p className="qp-pending mt-4 max-w-[46rem]" data-state="no-results">{labels.none}</p>
      ) : (
        <ul className="qp-vocab-grid mt-4">
          {shown.map((w) => (
            <li key={w.slug} className="qp-vocab-card">
              <Link href={`/words/${w.slug}`} className="qp-vocab-card-link">
                <span lang="ar" dir="rtl" className="qp-vocab-ar">{w.arabic}</span>
                <span className="qp-title block text-[24px]">{w.transliteration}</span>
                <span lang="en" dir="ltr" className="block text-[15px] text-muted">{w.meaning.en}</span>
              </Link>
              <dl className="qp-vocab-facts">
                <div><dt>{labels.root}</dt><dd><bdi lang="ar" dir="rtl" className="font-arabic-ui text-[20px] leading-none">{w.root}</bdi></dd></div>
                <div><dt>{labels.refs}</dt><dd>{w.refs.join(", ")}</dd></div>
                {w.principles.length > 0 && (
                  <div>
                    <dt>{labels.principles}</dt>
                    <dd>
                      {w.principles.map((p) => (
                        <Link key={p.slug} href={`/p/${p.slug}`} className="underline decoration-rule underline-offset-4 hover:decoration-deep">{p.title}</Link>
                      ))}
                    </dd>
                  </div>
                )}
              </dl>
              <span className="qp-status w-fit" data-review={w.reviewed ? "reviewed" : "unreviewed"}>{w.reviewed ? labels.reviewed : labels.unreviewed}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
