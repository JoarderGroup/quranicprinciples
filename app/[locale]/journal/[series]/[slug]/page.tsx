import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getJournalEntry, getPublishedJournalEntries } from "@/lib/journal/content";
import JournalMarkdown from "@/components/journal/JournalMarkdown";
import ReadingProgress from "@/components/folio/ReadingProgress";
import KhatamField from "@/components/ornament/KhatamField";

export function generateStaticParams() {
  return getPublishedJournalEntries().map((entry) => ({ locale: entry.locale, series: entry.series, slug: entry.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; series: string; slug: string }> }) {
  const { locale, series, slug } = await params;
  const entry = getJournalEntry(locale, series, slug);
  return { title: entry ? `${entry.title} · Journal` : "Journal", description: entry?.deck };
}

function anchor(heading: string, i: number) {
  return `s${i + 1}-${heading.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
}

export default async function JournalEntryPage({ params }: { params: Promise<{ locale: string; series: string; slug: string }> }) {
  const { locale, series, slug } = await params;
  setRequestLocale(locale);
  const entry = getJournalEntry(locale, series, slug);
  if (!entry) notFound();
  const t = await getTranslations("folio");

  const words = entry.sections.reduce((n, s) => n + s.body.split(/\s+/).length, 0);
  const minutes = Math.max(1, Math.round(words / 230));
  const headed = entry.sections.map((s, i) => ({ ...s, id: anchor(s.heading || "opening", i) }));
  const labels = { quoteHeld: t("quoteHeld"), openOnQuranCom: t("openOnQuranCom") };

  return (
    <article className="pb-8">
      <ReadingProgress target="article-body" />

      {/* Title page: a narrow khatam band, then the title inside the jadwal. */}
      <header className="relative overflow-hidden border-b border-rule">
        <div aria-hidden="true" className="relative h-[22px] overflow-hidden border-b border-gold">
          <KhatamField tone="manuscript" tile={44} opacity={0.55} />
        </div>
        <div className="wrap pb-12 pt-14 md:pb-16 md:pt-20">
          <nav aria-label="Breadcrumb" className="text-[13px] text-muted">
            <Link href="/journal" className="underline decoration-rule underline-offset-4 hover:decoration-deep">{t("backToJournal")}</Link>
            <span aria-hidden="true"> / </span>
            <Link href={`/journal/${entry.series}`} className="underline decoration-rule underline-offset-4 hover:decoration-deep">{entry.seriesTitle}</Link>
          </nav>
          <p className="qp-kicker mt-8">
            {entry.seriesTitle}, {t("episode").toLowerCase()} {entry.episode}
          </p>
          <h1 lang="en" className="qp-title mt-3 max-w-[20ch] text-[clamp(40px,6.4vw,76px)]">{entry.title}</h1>
          <p lang="en" className="qp-standfirst mt-6 text-muted">{entry.deck}</p>
          <p className="mt-8 text-[14px] text-muted">
            {t("byLine")} <span className="text-ink">{entry.author}</span>
            {entry.date && (
              <>
                <span aria-hidden="true"> · </span>
                <time dateTime={entry.date}>
                  {new Date(entry.date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
                </time>
              </>
            )}
            <span aria-hidden="true"> · </span>
            {minutes} {t("readingTime")}
          </p>
        </div>
      </header>

      <div className="wrap pt-12 md:pt-16">
        <div className="qp-matn-grid">
          <div id="article-body" lang="en" className="qp-article-body">
            {headed.map((section) => (
              <section key={section.id} aria-labelledby={section.heading ? section.id : undefined}>
                {section.heading && <h2 id={section.id}>{section.heading}</h2>}
                <JournalMarkdown body={section.body} labels={labels} />
              </section>
            ))}
          </div>

          {/* Hāshiya: contents and references in the margin. */}
          <aside className="qp-hashiya h-fit lg:sticky lg:top-24">
            <h2 className="qp-kicker">{t("contents")}</h2>
            <ol className="qp-contents mt-3">
              {headed.filter((s) => s.heading).map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="hover:text-deep">{s.heading}</a>
                </li>
              ))}
            </ol>
            {entry.references.length > 0 && (
              <>
                <h2 className="qp-kicker mt-8">{t("references")}</h2>
                <ul className="mt-3 grid gap-3 text-[13px] leading-[1.5]">
                  {entry.references.map((r) => (
                    <li key={r.url}>
                      <a href={r.url} target="_blank" rel="noreferrer" className="underline decoration-rule underline-offset-4 hover:decoration-deep">
                        {r.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </aside>
        </div>
      </div>
    </article>
  );
}
