import { getTranslations, setRequestLocale } from "next-intl/server";
import { vocabulary } from "@/lib/knowledge/vocabulary";
import { libraryWords } from "@/lib/knowledge/db";
import DataSourceNote from "@/components/knowledge/DataSourceNote";
import { pageMetadata } from "@/lib/seo";
import { getPrinciple } from "@/lib/knowledge/principles";
import { rootsOf } from "@/lib/knowledge/search";
import VocabularyIndex, { type IndexItem } from "@/components/vocabulary/VocabularyIndex";
import Breadcrumbs from "@/components/shell/Breadcrumbs";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "knowledge" });
  return pageMetadata({ locale, path: "/words", title: t("vocabTitle"), description: t("vocabBody"), index: false });
}

export default async function WordsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("knowledge");
  const tn = await getTranslations("nav");
  // Only records that exist. The count of the root stays unverified on each word page.
  const library = await libraryWords(vocabulary);
  const words = library.value;
  const items: IndexItem[] = words.map((w) => ({
    slug: w.slug,
    arabic: w.arabic,
    transliteration: w.transliteration,
    root: w.root,
    meaning: { en: w.meaning.en },
    reviewed: w.review === "approved",
    refs: w.references.map((r) => `${r.surah}:${r.ayah}`),
    principles: w.relatedPrinciples.map((slug) => ({ slug, title: getPrinciple(slug)?.names.en.value ?? slug })),
  }));

  return (
    <div className="wrap py-10 md:py-14">
      <Breadcrumbs label={tn("breadcrumb")} items={[{ label: tn("home"), href: "/" }, { label: tn("vocabulary") }]} />
      <header className="qp-section-head mt-8">
        <p className="qp-kicker">{t("vocabLabel")}</p>
        <h1 className="qp-title text-[clamp(38px,5.6vw,68px)]">{t("vocabTitle")}</h1>
        <p className="qp-standfirst text-muted">{t("vocabBody")}</p>
      </header>

      <VocabularyIndex
        items={items}
        roots={rootsOf(words)}
        labels={{
          search: t("searchLabel"),
          searchHint: t("searchHint"),
          root: t("root"),
          allRoots: t("allRoots"),
          results: t.raw("resultsCount") as string,
          none: t("noResults"),
          reviewed: t("review_reviewed"),
          unreviewed: t("review_draft"),
          refs: t("references"),
          principles: t("relatedPrinciples"),
          clear: t("clearSearch"),
        }}
      />
      <p className="qp-pending mt-8 max-w-[46rem]">{t("vocabNext")}</p>
      <DataSourceNote source={library.source} />
    </div>
  );
}
