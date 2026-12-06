import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { vocabulary } from "@/lib/knowledge/vocabulary";
import { pageMetadata } from "@/lib/seo";
import Bidi from "@/components/arabic/Bidi";
import Rosette from "@/components/ornament/Rosette";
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

  return (
    <div className="wrap py-10 md:py-14">
      <Breadcrumbs label={tn("breadcrumb")} items={[{ label: tn("home"), href: "/" }, { label: tn("vocabulary") }]} />
      <header className="qp-section-head mt-8">
        <p className="qp-kicker">{t("vocabLabel")}</p>
        <h1 className="qp-title text-[clamp(38px,5.6vw,68px)]">{t("vocabTitle")}</h1>
        <p className="qp-standfirst text-muted">{t("vocabBody")}</p>
      </header>

      <ol className="qp-lexicon mt-12">
        {vocabulary.map((w) => (
          <li key={w.id}>
            <Link href={`/words/${w.slug}`} className="qp-lexicon-row">
              <Rosette size={40} tone="manuscript" className="shrink-0" />
              <Bidi className="qp-lexicon-ar font-arabic-ui">{w.arabic}</Bidi>
              <span className="qp-lexicon-name">
                <span className="qp-title block text-[28px]">{w.transliteration}</span>
                <span className="block text-[15px] text-muted">{w.meaning.en}</span>
              </span>
              <span className="qp-lexicon-root">
                {t("root")}: <Bidi className="font-arabic-ui">{w.root}</Bidi>
              </span>
              <span className="qp-status">{t(`review_${w.review === "approved" ? "reviewed" : "draft"}` as never)}</span>
            </Link>
          </li>
        ))}
      </ol>
      <p className="qp-pending mt-8 max-w-[46rem]">{t("vocabNext")}</p>
    </div>
  );
}
