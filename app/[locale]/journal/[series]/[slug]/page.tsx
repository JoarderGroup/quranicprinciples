import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getJournalEntry, getPublishedJournalEntries } from "@/lib/journal/content";
import JournalMarkdown from "@/components/journal/JournalMarkdown";
import MonoLabel from "@/components/primitives/MonoLabel";
import Rule from "@/components/primitives/Rule";
import SectionLabel from "@/components/primitives/SectionLabel";

export function generateStaticParams() {
  return getPublishedJournalEntries().map((entry) => ({ locale: entry.locale, series: entry.series, slug: entry.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; series: string; slug: string }> }) {
  const { locale, series, slug } = await params;
  const entry = getJournalEntry(locale, series, slug);
  return { title: entry ? `${entry.title} · Journal` : "Journal" };
}

export default async function JournalEntryPage({ params }: { params: Promise<{ locale: string; series: string; slug: string }> }) {
  const { locale, series, slug } = await params;
  setRequestLocale(locale);
  const entry = getJournalEntry(locale, series, slug);
  if (!entry) notFound();

  return (
    <article className="wrap py-12 md:py-16">
      <MonoLabel className="text-muted"><Link href="/journal">Journal</Link> / <Link href={`/journal/${entry.series}`}>{entry.seriesTitle}</Link></MonoLabel>
      <SectionLabel className="mt-5">Episode {String(entry.episode).padStart(2, "0")}</SectionLabel>
      <h1 className="mt-3 max-w-[18ch] font-display text-[clamp(42px,7vw,82px)] leading-[0.96] tracking-[-0.01em]">{entry.title}</h1>
      <p className="mt-6 max-w-[59ch] font-editorial text-[clamp(21px,2.4vw,29px)] italic leading-[1.35]">{entry.deck}</p>
      <MonoLabel className="mt-7 block text-muted">{entry.seriesTitle} · {entry.author}{entry.date ? ` · ${entry.date}` : ""}</MonoLabel>
      <Rule weight="major" className="mt-10" />

      <div className="grid gap-12 pt-10 lg:grid-cols-[minmax(0,1fr)_240px]">
        <div className="max-w-[70ch] font-journal text-[18px] leading-[1.78] md:text-[19px]">
          {entry.sections.map((section, index) => (
            <section key={`${section.heading}-${index}`} className="mb-12">
              {section.heading && <h2 className="mb-5 font-display text-[clamp(27px,3.5vw,40px)] leading-tight tracking-[-0.01em]">{section.heading}</h2>}
              <JournalMarkdown body={section.body} />
            </section>
          ))}
        </div>
        <aside className="h-fit border-t border-rule pt-5 lg:sticky lg:top-24">
          <SectionLabel>References</SectionLabel>
          <ul className="mt-5 space-y-4">
            {entry.references.map((reference) => (
              <li key={reference.url} className="text-[13px] leading-[1.55]">
                <a href={reference.url} target="_blank" rel="noreferrer" className="underline decoration-rule underline-offset-4 hover:decoration-signal">{reference.label}</a>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </article>
  );
}
