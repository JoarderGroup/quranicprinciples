import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getJournalEntry, getPublishedJournalEntries } from "@/lib/journal/content";
import { notesFor, type Note } from "@/lib/journal/citations";
import { articleRef, articleRelations, relationsFrom, summarize } from "@/lib/knowledge/relations";
import type { EntitySummary } from "@/lib/knowledge/types";
import { jsonLd, pageMetadata, SITE_NAME, SITE_URL } from "@/lib/seo";
import JournalMarkdown from "@/components/journal/JournalMarkdown";
import ReadingProgress from "@/components/folio/ReadingProgress";
import KhatamField from "@/components/ornament/KhatamField";
import Breadcrumbs from "@/components/shell/Breadcrumbs";
import SectionNotes from "@/components/article/SectionNotes";
import CorrectionNote from "@/components/article/CorrectionNote";
import RelatedGroup from "@/components/knowledge/RelatedGroup";
import StandingLine from "@/components/journal/StandingLine";

export function generateStaticParams() {
  return getPublishedJournalEntries().map((entry) => ({ locale: entry.locale, series: entry.series, slug: entry.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; series: string; slug: string }> }) {
  const { locale, series, slug } = await params;
  const entry = getJournalEntry(locale, series, slug);
  if (!entry) return { title: "Journal" };
  const locales = getPublishedJournalEntries()
    .filter((e) => e.series === series && e.slug === slug)
    .map((e) => e.locale);
  return pageMetadata({
    locale,
    path: `/journal/${series}/${slug}`,
    title: entry.seoTitle ?? entry.title,
    description: entry.seoDescription ?? entry.deck,
    locales,
    type: "article",
    publishedTime: entry.date || undefined,
    modifiedTime: entry.revised ?? undefined,
    authors: [entry.author],
  });
}

function anchor(heading: string, i: number) {
  return `s${i + 1}-${heading.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
}

function longDate(value: string) {
  return new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

export default async function JournalEntryPage({ params }: { params: Promise<{ locale: string; series: string; slug: string }> }) {
  const { locale, series, slug } = await params;
  setRequestLocale(locale);
  const entry = getJournalEntry(locale, series, slug);
  if (!entry) notFound();
  const t = await getTranslations("folio");
  const tn = await getTranslations("nav");
  const all = getPublishedJournalEntries();

  const words = entry.sections.reduce((n, s) => n + s.body.split(/\s+/).length, 0);
  const minutes = Math.max(1, Math.round(words / 230));
  const labels = { quoteHeld: t("quoteHeld"), openOnQuranCom: t("openOnQuranCom"), note: t("note") };

  // Number every citation across the essay, section by section.
  let next = 1;
  const sections = entry.sections.map((s, i) => {
    const notes = notesFor(s.body, entry.references, next);
    next += notes.length;
    return { ...s, id: anchor(s.heading || "opening", i), notes };
  });
  const firstHeaded = sections.findIndex((s) => s.heading);

  // Connections, read from the essay's own citations and the knowledge records.
  const ref = articleRef(entry);
  const relations = articleRelations(entry);
  const ayat = relations.filter((r) => r.to.kind === "ayah").map((r) => summarize(r.to, all)).filter(Boolean) as EntitySummary[];
  const hadith: EntitySummary[] = [];
  for (const s of sections)
    for (const n of s.notes)
      if (n.citation.kind === "hadith" && !hadith.some((h) => h.title === n.citation.label))
        hadith.push({ ref: { kind: "hadith", id: n.citation.label }, title: n.citation.label, href: n.citation.url, external: Boolean(n.citation.url), review: "author-cited" });
  const linked = relationsFrom(ref, all);
  const principles = linked.filter((r) => r.to.kind === "principle").map((r) => summarize(r.to, all)).filter(Boolean) as EntitySummary[];
  const vocab = linked.filter((r) => r.to.kind === "word").map((r) => summarize(r.to, all)).filter(Boolean) as EntitySummary[];
  const sameSeries = all
    .filter((e) => e.locale === entry.locale && e.series === entry.series && e.slug !== entry.slug)
    .map((e) => summarize(articleRef(e), all))
    .filter(Boolean) as EntitySummary[];

  const url = `${SITE_URL}/${locale}/journal/${series}/${slug}`;
  const structured = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: entry.title,
      description: entry.deck,
      inLanguage: entry.locale,
      author: { "@type": "Person", name: entry.author },
      publisher: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
      datePublished: entry.date || undefined,
      dateModified: entry.revised ?? entry.date ?? undefined,
      mainEntityOfPage: url,
      isPartOf: { "@type": "CreativeWorkSeries", name: entry.seriesTitle },
      wordCount: words,
      citation: entry.references.map((r) => r.url),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: tn("home"), item: `${SITE_URL}/${locale}` },
        { "@type": "ListItem", position: 2, name: tn("journal"), item: `${SITE_URL}/${locale}/journal` },
        { "@type": "ListItem", position: 3, name: entry.seriesTitle, item: `${SITE_URL}/${locale}/journal/${series}` },
        { "@type": "ListItem", position: 4, name: entry.title, item: url },
      ],
    },
  ];

  const contents = (
    <ol className="qp-contents mt-3">
      {sections.filter((s) => s.heading).map((s) => (
        <li key={s.id}>
          <a href={`#${s.id}`} className="hover:text-deep">{s.heading}</a>
        </li>
      ))}
    </ol>
  );

  return (
    <article className="pb-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(structured)} />
      <ReadingProgress target="article-body" />

      {/* Title page: a narrow khatam band, then the title inside the jadwal. */}
      <header className="relative overflow-hidden border-b border-rule">
        <div aria-hidden="true" className="relative h-[22px] overflow-hidden border-b border-gold">
          <KhatamField tone="manuscript" tile={44} opacity={0.55} />
        </div>
        <div className="wrap pb-12 pt-10 md:pb-16 md:pt-14">
          <Breadcrumbs
            label={tn("breadcrumb")}
            items={[
              { label: tn("home"), href: "/" },
              { label: tn("journal"), href: "/journal" },
              { label: entry.seriesTitle, href: `/journal/${entry.series}`, lang: "en" },
              { label: entry.title, lang: "en" },
            ]}
          />
          <p className="qp-kicker mt-8">
            <span lang="en">{entry.seriesTitle}</span>, {t("episode").toLowerCase()} {entry.episode}
          </p>
          <h1 lang="en" className="qp-title mt-3 max-w-[20ch] text-[clamp(38px,6.4vw,76px)]">{entry.title}</h1>
          <p lang="en" className="qp-standfirst mt-6 text-muted">{entry.deck}</p>
          {/* Permanent on every Journal page (Prompt I §2.6). */}
          <StandingLine className="mt-5 max-w-[58ch]" />
          <dl className="qp-byline mt-8">
            <div>
              <dt>{t("author")}</dt>
              <dd lang="en">{entry.author}</dd>
            </div>
            <div>
              <dt>{t("reviewer")}</dt>
              {/* From the signed publication record only, never frontmatter. */}
              <dd lang={entry.signedReview ? "en" : undefined} data-state={entry.signedReview ? "reviewed" : "not-reviewed"}>
                {entry.signedReview?.editor ?? t("notReviewed")}
              </dd>
            </div>
            {entry.signedReview?.religious && (
              <div>
                <dt>{t("religiousReviewer")}</dt>
                <dd lang="en" data-state="religious-reviewed">{entry.signedReview.religious}</dd>
              </div>
            )}
            {entry.date && (
              <div>
                <dt>{t("published")}</dt>
                <dd><time dateTime={entry.date}>{longDate(entry.date)}</time></dd>
              </div>
            )}
            {entry.revised && (
              <div>
                <dt>{t("revised")}</dt>
                <dd><time dateTime={entry.revised}>{longDate(entry.revised)}</time></dd>
              </div>
            )}
            <div>
              <dt>{t("readingTimeLabel")}</dt>
              <dd>{minutes} {t("readingTime")}</dd>
            </div>
          </dl>
        </div>
      </header>

      <div className="wrap qp-article-layout pt-10 md:pt-14">
        {/* Contents: a margin column from 1280 px, a disclosure below it. */}
        <nav aria-labelledby="toc-title" className="qp-toc">
          <h2 id="toc-title" className="qp-kicker">{t("contents")}</h2>
          {contents}
        </nav>
        <details className="qp-toc-compact">
          <summary>{t("contentsToggle")}</summary>
          {contents}
        </details>

        <div id="article-body" lang="en">
          {sections.map((section, i) => (
            <section key={section.id} aria-labelledby={section.heading ? section.id : undefined} className="qp-sec">
              <div className={`qp-sec-text qp-article-body${i === firstHeaded ? " qp-dropcap" : ""}`}>
                {section.heading && <h2 id={section.id}>{section.heading}</h2>}
                <JournalMarkdown body={section.body} labels={labels} notes={section.notes} />
              </div>
              {section.notes.length > 0 && (
                <aside className="qp-sec-notes" aria-label={`${t("notes")}: ${section.heading || entry.title}`}>
                  <SectionNotes summary={`${t("notesForSection")} (${section.notes.length})`}>
                    {section.notes.map((n) => (
                      <NoteItem key={n.n} note={n} t={(k) => t(k as never)} />
                    ))}
                  </SectionNotes>
                </aside>
              )}
            </section>
          ))}
        </div>
      </div>

      {/* Connections: only relations the records support. Empty groups say why. */}
      <section aria-labelledby="connections-title" className="wrap qp-connections">
        <div className="qp-jadwal" aria-hidden="true" />
        <h2 id="connections-title" className="qp-title mt-10 text-[clamp(28px,3.4vw,40px)]">{t("connections")}</h2>
        <div className="qp-connections-grid mt-8">
          <RelatedGroup id="rel-quran" title={t("quranCited")} entities={ayat} empty="" />
          {hadith.length > 0 && <RelatedGroup id="rel-hadith" title={t("hadithCited")} entities={hadith} empty="" />}
          <RelatedGroup id="rel-principles" title={t("relatedPrinciples")} entities={principles} empty={t("noRelatedPrinciples")} />
          <RelatedGroup id="rel-words" title={t("relatedWords")} entities={vocab} empty={t("noRelatedWords")} />
          <RelatedGroup id="rel-articles" title={t("relatedArticles")} entities={sameSeries} empty={t("noRelatedArticles")} />
          <section aria-labelledby="rel-reading" className="qp-related-group">
            <h3 id="rel-reading" className="qp-kicker">{t("furtherReading")}</h3>
            <ul className="qp-reading-list" lang="en">
              {entry.references.map((r) => (
                <li key={r.url + r.label}>
                  <a href={r.url} target="_blank" rel="noreferrer">{r.label}</a>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <CorrectionNote
          contentId={entry.contentId ?? `${entry.locale}/${entry.series}/${entry.slug}`}
          labels={{ title: t("corrections"), body: t("correctionsBody"), open: t("correctionsOpen"), closed: t("correctionsClosed") }}
        />
      </section>
    </article>
  );
}

function NoteItem({ note, t }: { note: Note; t: (k: string) => string }) {
  const c = note.citation;
  const status =
    c.kind === "quran" ? (note.inQuote ? t("noteQuran") : t("noteQuranInline")) : c.url ? t("noteHadith") : t("noteHadithNoLink");
  return (
    <li id={`note-${note.n}`} className="qp-note">
      <span className="qp-note-n" aria-hidden="true">{note.n}</span>
      <div>
        <p className="qp-note-ref" lang="en">
          {c.url ? (
            <a href={c.url} target="_blank" rel="noreferrer">{c.label}</a>
          ) : (
            c.label
          )}
        </p>
        <p className="qp-note-status">{status}</p>
        <a href={`#ref-${note.n}`} className="qp-note-back">{t("backToText")}</a>
      </div>
    </li>
  );
}
