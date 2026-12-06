import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getPublishedJournalEntries } from "@/lib/journal/content";
import MonoLabel from "@/components/primitives/MonoLabel";
import Rule from "@/components/primitives/Rule";
import SectionLabel from "@/components/primitives/SectionLabel";

export function generateStaticParams() {
  return getPublishedJournalEntries().map((entry) => ({ locale: entry.locale, series: entry.series }));
}

export default async function JournalSeriesPage({ params }: { params: Promise<{ locale: string; series: string }> }) {
  const { locale, series } = await params;
  setRequestLocale(locale);
  const entries = getPublishedJournalEntries(locale).filter((entry) => entry.series === series);
  if (entries.length === 0) notFound();

  return (
    <div className="wrap py-12 md:py-16">
      <MonoLabel className="text-muted"><Link href="/journal">Journal</Link></MonoLabel>
      <SectionLabel className="mt-5">Series</SectionLabel>
      <h1 className="mt-2 font-display text-[clamp(44px,7vw,78px)] leading-[0.96] tracking-[-0.01em]">{entries[0].seriesTitle}</h1>
      <ol className="mt-16 border-t border-rule">
        {entries.map((entry) => (
          <li key={entry.slug} className="border-b border-rule">
            <Link href={`/journal/${entry.series}/${entry.slug}`} className="grid gap-3 py-7 md:grid-cols-[80px_minmax(0,1fr)_minmax(220px,.7fr)] md:items-baseline">
              <MonoLabel className="text-signal">Episode {String(entry.episode).padStart(2, "0")}</MonoLabel>
              <span className="font-display text-[clamp(25px,3vw,38px)] leading-tight tracking-[-0.01em]">{entry.title}</span>
              <span className="text-[15px] leading-[1.6] text-muted">{entry.deck}</span>
            </Link>
          </li>
        ))}
      </ol>
      <Rule weight="major" className="mt-16" />
    </div>
  );
}
