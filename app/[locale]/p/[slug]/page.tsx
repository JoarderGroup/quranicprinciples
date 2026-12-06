import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import type { Depth } from "@/lib/types";
import { departments } from "@/lib/mock/departments";
import {
  deed,
  essay,
  principle,
  pullQuote,
  renderings,
  rootOccurrences,
  spine,
  standfirst,
} from "@/lib/mock/principle";
import Ayah from "@/components/arabic/Ayah";
import Bidi from "@/components/arabic/Bidi";
import RootChip from "@/components/arabic/RootChip";
import ArtFrame from "@/components/primitives/ArtFrame";
import Chip from "@/components/primitives/Chip";
import MonoLabel from "@/components/primitives/MonoLabel";
import Rule from "@/components/primitives/Rule";
import SectionLabel from "@/components/primitives/SectionLabel";
import FeatureArticle from "@/components/feature/FeatureArticle";
import Breadcrumbs from "@/components/shell/Breadcrumbs";
import QuranicWordCard from "@/components/knowledge/QuranicWordCard";
import RelatedGroup from "@/components/knowledge/RelatedGroup";
import { getPublishedJournalEntries } from "@/lib/journal/content";
import { relationsFrom, relationsTo, summarize } from "@/lib/knowledge/relations";
import type { EntitySummary } from "@/lib/knowledge/types";
import { vocabulary } from "@/lib/knowledge/vocabulary";
import { getTranslations } from "next-intl/server";
import { pageMetadata } from "@/lib/seo";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale, slug: principle.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  // Sample essay awaiting scholarly review: canonical and alternates set, not indexed.
  return pageMetadata({ locale, path: `/p/${principle.slug}`, title: `${principle.name_translit}: ${principle.name_en}`, description: "Prototype principle, awaiting scholarly review.", index: false });
}

/** ⭐ FEATURE — board 03 exactly. The Depth Dial lives here. */
export default async function FeaturePage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  if (slug !== principle.slug) notFound();
  const t = await getTranslations("feature");
  const tn = await getTranslations("nav");
  const tk = await getTranslations("knowledge");
  const tf = await getTranslations("folio");
  const waqiah = departments.find((d) => d.key === "waqiah")!;

  const renderingBodies = Object.fromEntries(
    (Object.keys(renderings) as Depth[]).map((d) => [d, renderings[d].body_md]),
  ) as Record<Depth, string>;

  const breadcrumb = (
    <Breadcrumbs
      label={tn("breadcrumb")}
      items={[{ label: tn("home"), href: "/" }, { label: tn("principles"), href: "/principles" }, { label: principle.name_translit }]}
    />
  );

  const kicker = (
    <SectionLabel>
      <Bidi className="font-arabic-ui text-[12px] normal-case tracking-normal">
        {waqiah.name_ar}
      </Bidi>{" "}
      &middot; {waqiah.name_en} &middot;{" "}
      <Bidi lang="bn" className="font-bangla-ui text-[12px] normal-case tracking-normal">
        {waqiah.name_bn}
      </Bidi>
    </SectionLabel>
  );

  const ayahSlot = (
    <Ayah
      surah={55}
      from={7}
      to={9}
      sourceLine={
        <MonoLabel className="text-muted">
          Sūrah ar-Raḥmān 55:7–9 &middot;{" "}
          <RootChip root={principle.root_letters} occurrences={rootOccurrences} className="text-muted" />
        </MonoLabel>
      }
    />
  );

  const rightRail = (
    <aside className="flex flex-col">
      <ArtFrame
        ratio="16/10"
        overlay={
          <p
            lang="ar"
            className="ar-block absolute start-6 top-5 font-arabic-ui text-[34px] font-bold text-paper"
          >
            {principle.name_ar}
          </p>
        }
        caption={
          <MonoLabel>
            Illustration &middot; {waqiah.name_translit} &middot; Issue 01 &middot;
            placeholder
          </MonoLabel>
        }
      />

      <div className="mt-10">
        <SectionLabel>{t("spineTitle")}</SectionLabel>
        <Rule weight="major" className="mt-3" />
        <ol>
          {spine.map((beat) => (
            <li key={beat.n} className="border-b border-rule py-4">
              <div className="flex items-baseline gap-4">
                <MonoLabel className="text-signal">{beat.n}</MonoLabel>
                <p className="font-display text-[17px] font-black tracking-[-0.02em]">
                  {beat.en}{" "}
                  <Bidi className="ms-1 font-arabic-ui text-[15px] font-bold text-deep">
                    {beat.ar}
                  </Bidi>
                </p>
              </div>
              <p className="mt-2 ps-10 text-[13px] leading-[1.6] text-muted">{beat.line}</p>
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-10">
        <SectionLabel>{t("takeItWithYou")}</SectionLabel>
        <div className="mt-4 flex flex-wrap gap-2">
          {["Story card 9:16", "Post 1:1", "A4 poster", "PDF issue"].map((label) => (
            <Chip key={label} tone="disabled" aria-disabled="true" title={t("comingSoon")}>
              ↓ {label}
            </Chip>
          ))}
          <Chip tone="disabled" aria-disabled="true">
            4 min
          </Chip>
        </div>
      </div>
    </aside>
  );

  // Connections read from the principle record (ayah_ref rows) and the
  // vocabulary record it names. Nothing is linked that the records do not hold.
  const all = getPublishedJournalEntries();
  const pref = { kind: "principle" as const, id: principle.slug };
  const rel = relationsFrom(pref, all);
  const ayat = rel.filter((r) => r.to.kind === "ayah").map((r) => summarize(r.to, all)).filter(Boolean) as EntitySummary[];
  const words = rel.filter((r) => r.to.kind === "word").map((r) => summarize(r.to, all)).filter(Boolean) as EntitySummary[];
  const articles = relationsTo(pref, all).filter((r) => r.from.kind === "article").map((r) => summarize(r.from, all)).filter(Boolean) as EntitySummary[];
  const word = vocabulary.find((w) => w.relatedPrinciples.includes(principle.slug));

  return (
    <>
    <p className="qp-preview-banner" role="note">
      <span className="wrap block">{tf("principleSampleNotice")}</span>
    </p>
    <FeatureArticle
      renderings={renderingBodies}
      standfirst={standfirst}
      pullQuote={pullQuote}
      deed={deed}
      kicker={kicker}
      title={essay.title}
      breadcrumb={breadcrumb}
      ayahSlot={ayahSlot}
      rightRail={rightRail}
    />
    <section aria-labelledby="p-connections" className="wrap qp-connections">
      <div className="qp-jadwal" aria-hidden="true" />
      <h2 id="p-connections" className="qp-title mt-10 text-[clamp(28px,3.4vw,40px)]">{tk("principleLinks")}</h2>
      <div className="qp-split mt-8">
        {word && (
          <div>
            <p className="qp-kicker">{tk("vocabFromPrinciple")}</p>
            <QuranicWordCard
              className="mt-4"
              word={{
                arabic: word.arabic,
                transliteration: word.transliteration,
                glossEn: word.meaning.en,
                glossBn: word.meaning.bn ?? undefined,
                root: word.root,
                anchor: word.references[0],
                occurrences: word.occurrences ? { value: word.occurrences.value, verified: word.occurrences.verified, source: "prototype record" } : undefined,
                reviewStatus: word.review,
              }}
            />
            <Link href={`/words/${word.slug}`} className="qp-link mt-3">{tk("journeyNext")}: {word.transliteration}</Link>
          </div>
        )}
        <div className="grid content-start gap-10">
          <RelatedGroup id="p-ayat" title={tk("quranForPrinciple")} entities={ayat} empty="" />
          <RelatedGroup id="p-words" title={tf("relatedWords")} entities={words} empty={tf("noRelatedWords")} />
          <RelatedGroup id="p-articles" title={tf("relatedArticles")} entities={articles} empty={tk("noArticleForPrinciple")} />
        </div>
      </div>
    </section>
    </>
  );
}
