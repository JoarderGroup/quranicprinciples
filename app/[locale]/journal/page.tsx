import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getPublishedJournalEntries, journalSeries } from "@/lib/journal/content";
import MonoLabel from "@/components/primitives/MonoLabel";
import Rule from "@/components/primitives/Rule";
import SectionLabel from "@/components/primitives/SectionLabel";

export default async function JournalLandingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const entries = getPublishedJournalEntries(locale);
  if (entries.length === 0) notFound();

  return (
    <div className="wrap py-12 md:py-16">
      <SectionLabel>Journal</SectionLabel>
      <h1 className="mt-3 max-w-[16ch] font-display text-[clamp(44px,7vw,78px)] leading-[0.96] tracking-[-0.01em]">
        Long-form writing, kept in sequence.
      </h1>
      <p className="mt-6 max-w-[58ch] font-editorial text-[22px] italic leading-[1.4]">
        Each series is a continuing conversation. Read in order, or enter where the question meets you.
      </p>

      <div className="mt-16 space-y-14">
        {journalSeries(entries).map(({ key, title }) => {
          const seriesEntries = entries.filter((entry) => entry.series === key);
          return (
            <section key={key} aria-labelledby={`series-${key}`}>
              <div className="flex items-baseline justify-between gap-6 border-t border-rule pt-4">
                <h2 id={`series-${key}`} className="font-display text-[clamp(28px,4vw,44px)] leading-none tracking-[-0.01em]">
                  <Link href={`/journal/${key}`}>{title}</Link>
                </h2>
                <MonoLabel className="text-muted">{seriesEntries.length} entries</MonoLabel>
              </div>
              <ol className="mt-5">
                {seriesEntries.map((entry) => (
                  <li key={entry.slug} className="border-b border-rule">
                    <Link href={`/journal/${key}/${entry.slug}`} className="grid gap-3 py-6 md:grid-cols-[70px_minmax(0,1fr)_minmax(200px,.7fr)] md:items-baseline">
                      <MonoLabel className="text-signal">{String(entry.episode).padStart(2, "0")}</MonoLabel>
                      <span className="font-display text-[26px] leading-tight tracking-[-0.01em]">{entry.title}</span>
                      <span className="text-[14px] leading-[1.5] text-muted">{entry.deck}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          );
        })}
      </div>
      <Rule weight="major" className="mt-16" />
    </div>
  );
}
