import { setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getPublishedJournalEntries } from "@/lib/journal/content";
import Chip from "@/components/primitives/Chip";
import MonoLabel from "@/components/primitives/MonoLabel";
import Panel from "@/components/primitives/Panel";
import PanelGrid from "@/components/primitives/PanelGrid";
import Rule from "@/components/primitives/Rule";
import SectionLabel from "@/components/primitives/SectionLabel";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const entries = getPublishedJournalEntries(locale);

  if (entries.length === 0) {
    return (
      <div className="wrap py-20">
        <SectionLabel>Quranic Principles</SectionLabel>
        <h1 className="mt-4 max-w-[16ch] font-display text-[clamp(42px,7vw,82px)] leading-[0.96] tracking-[-0.01em]">
          Essays worth returning to.
        </h1>
      </div>
    );
  }

  const [featured, ...remaining] = entries;
  const highlights = featured.highlights.slice(0, 3);

  return (
    <div className="wrap py-10 md:py-14">
      <section className="grid gap-10 border-b border-rule pb-14 lg:grid-cols-[minmax(0,1.3fr)_minmax(280px,.7fr)]">
        <div>
          <SectionLabel>Journal</SectionLabel>
          <MonoLabel as="p" className="mt-5 text-muted">
            {featured.seriesTitle} · Episode {String(featured.episode).padStart(2, "0")}
          </MonoLabel>
          <h1 className="mt-3 max-w-[15ch] font-display text-[clamp(42px,6vw,76px)] leading-[0.96] tracking-[-0.01em]">
            <Link href={`/journal/${featured.series}/${featured.slug}`}>{featured.title}</Link>
          </h1>
          <p className="mt-6 max-w-[58ch] font-editorial text-[clamp(20px,2.2vw,27px)] italic leading-[1.35]">
            {featured.deck}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Chip as={Link} href={`/journal/${featured.series}/${featured.slug}`} tone="signal">
              Read the Journal
            </Chip>
            <Chip as={Link} href="/journal" tone="solid">
              All journals
            </Chip>
          </div>
        </div>

        {highlights.length > 0 && (
          <aside className="border-t border-rule pt-5 lg:border-s lg:border-t-0 lg:ps-8 lg:pt-0">
            <SectionLabel>From this entry</SectionLabel>
            <ol className="mt-5 space-y-6">
              {highlights.map((highlight, index) => (
                <li key={`${highlight.heading}-${index}`}>
                  <MonoLabel className="text-signal">{String(index + 1).padStart(2, "0")}</MonoLabel>
                  <h2 className="mt-2 font-display text-[20px] leading-tight tracking-[-0.01em]">{highlight.heading}</h2>
                  <p className="mt-2 text-[15px] leading-[1.55] text-muted">{highlight.text}</p>
                </li>
              ))}
            </ol>
          </aside>
        )}
      </section>

      {remaining.length > 0 && (
        <section className="pt-14" aria-labelledby="latest-journals">
          <div className="flex items-end justify-between gap-6">
            <div>
              <SectionLabel>Journal archive</SectionLabel>
              <h2 id="latest-journals" className="mt-2 font-display text-[clamp(28px,4vw,46px)] leading-none tracking-[-0.01em]">
                More to read
              </h2>
            </div>
            <Link href="/journal" className="font-mono text-[11px] uppercase tracking-[0.2em] underline underline-offset-4">
              View all
            </Link>
          </div>
          <PanelGrid className="mt-7 grid-cols-1 md:grid-cols-3">
            {remaining.slice(0, 6).map((entry) => (
              <Panel key={entry.slug} as="article" className="flex min-h-[250px] flex-col p-6">
                <MonoLabel className="text-muted">
                  {entry.seriesTitle} · {String(entry.episode).padStart(2, "0")}
                </MonoLabel>
                <h3 className="mt-5 font-display text-[25px] leading-[1.05] tracking-[-0.01em]">
                  <Link href={`/journal/${entry.series}/${entry.slug}`}>{entry.title}</Link>
                </h3>
                <p className="mt-4 text-[15px] leading-[1.6] text-muted">{entry.deck}</p>
              </Panel>
            ))}
          </PanelGrid>
        </section>
      )}
      <Rule weight="hairline" className="mt-16" />
    </div>
  );
}
