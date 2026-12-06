import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getPublishedJournalEntries, journalSeries } from "@/lib/journal/content";
import { pageMetadata } from "@/lib/seo";
import Breadcrumbs from "@/components/shell/Breadcrumbs";
import StandingLine from "@/components/journal/StandingLine";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const own = getPublishedJournalEntries(locale).length > 0;
  return pageMetadata({
    locale,
    path: "/journal",
    title: "Journal",
    description: "Long-form writing from Quranic Principles, kept in sequence by series.",
    // Arabic and Bangla show the English list until entries exist in those languages.
    locales: [...new Set(getPublishedJournalEntries().map((e) => e.locale))],
    index: own,
  });
}

export default async function JournalLandingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("folio");
  const tn = await getTranslations("nav");
  const own = getPublishedJournalEntries(locale);
  // No entries in this language yet: list the English ones, marked as English,
  // instead of a 404 behind a navigation link.
  const entries = own.length > 0 ? own : getPublishedJournalEntries("en");
  const entryLocale = own.length > 0 ? undefined : "en";

  return (
    <div className="wrap py-10 md:py-14">
      <Breadcrumbs label={tn("breadcrumb")} items={[{ label: tn("home"), href: "/" }, { label: tn("journal") }]} />
      <header className="qp-section-head mt-8">
        <p className="qp-kicker">{tn("journal")}</p>
        <h1 lang="en" className="qp-title text-[clamp(38px,5.6vw,68px)]">Long-form writing, kept in sequence.</h1>
        <p lang="en" className="qp-standfirst text-muted">
          Each series is a continuing conversation. Read in order, or enter where the question meets you.
        </p>
        <StandingLine className="max-w-[58ch]" />
        {entryLocale && entries.length > 0 && <p className="qp-status mt-2 w-fit">{t("journalOnlyEnglish")}</p>}
      </header>

      {entries.length === 0 && (
        <div className="qp-pending mt-14 max-w-[58ch]" data-state="journal-empty">
          <p className="font-semibold text-ink">{t("journalNoneTitle")}</p>
          <p className="mt-2">{t("journalNoneBody")}</p>
        </div>
      )}

      <div className="mt-14 space-y-14">
        {journalSeries(entries).map(({ key, title }) => {
          const seriesEntries = entries.filter((entry) => entry.series === key);
          return (
            <section key={key} aria-labelledby={`series-${key}`}>
              <div className="flex items-baseline justify-between gap-6 border-t border-gold pt-4">
                <h2 id={`series-${key}`} lang="en" className="qp-title text-[clamp(28px,4vw,42px)]">
                  <Link href={`/journal/${key}`} locale={entryLocale as never}>{title}</Link>
                </h2>
                <span className="text-[13px] text-muted">{seriesEntries.length} {seriesEntries.length === 1 ? "entry" : "entries"}</span>
              </div>
              <ol className="mt-4">
                {seriesEntries.map((entry) => (
                  <li key={entry.slug} className="border-b border-rule">
                    <Link
                      href={`/journal/${key}/${entry.slug}`}
                      locale={entryLocale as never}
                      lang="en"
                      className="grid gap-2 py-6 md:grid-cols-[90px_minmax(0,1fr)_minmax(200px,.8fr)] md:items-baseline md:gap-6"
                    >
                      <span className="qp-kicker">{t("episode")} {entry.episode}</span>
                      <span className="qp-title text-[26px]">{entry.title}</span>
                      <span className="font-journal text-[16px] leading-[1.5] text-muted">{entry.deck}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          );
        })}
      </div>
    </div>
  );
}
