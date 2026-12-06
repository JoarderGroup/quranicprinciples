import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { principle } from "@/lib/mock/principle";
import { principles } from "@/lib/knowledge/principles";
import { libraryPrinciples } from "@/lib/knowledge/db";
import DataSourceNote from "@/components/knowledge/DataSourceNote";
import { pageMetadata } from "@/lib/seo";
import Bidi from "@/components/arabic/Bidi";
import IslamicFrame from "@/components/ornament/IslamicFrame";
import Breadcrumbs from "@/components/shell/Breadcrumbs";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "knowledge" });
  // Only a prototype principle so far: kept out of search until reviewed.
  return pageMetadata({ locale, path: "/principles", title: t("principlesTitle"), description: t("principlesBody"), index: false });
}

export default async function PrinciplesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("knowledge");
  const tn = await getTranslations("nav");
  const tf = await getTranslations("folio");
  const library = await libraryPrinciples(principles.map((p) => p.slug));

  return (
    <div className="wrap py-10 md:py-14">
      <Breadcrumbs label={tn("breadcrumb")} items={[{ label: tn("home"), href: "/" }, { label: tn("principles") }]} />
      <header className="qp-section-head mt-8">
        <p className="qp-kicker">{t("principlesLabel")}</p>
        <h1 className="qp-title text-[clamp(38px,5.6vw,68px)]">{t("principlesTitle")}</h1>
        <p className="qp-standfirst text-muted">{t("principlesBody")}</p>
      </header>

      <ol className="mt-12 grid gap-8 md:grid-cols-2">
        <li>
          <IslamicFrame tone="manuscript" innerClassName="p-[clamp(20px,3vw,36px)]">
            <p className="qp-kicker">{tf("principleLabel")}</p>
            <h2 className="mt-3">
              <Link href={`/p/${principle.slug}`} className="qp-principle-link">
                <Bidi className="font-arabic-ui text-[clamp(40px,6vw,60px)] leading-[1.3]">{principle.name_ar}</Bidi>
                <span className="qp-title block text-[clamp(26px,3vw,34px)]">{principle.name_translit}</span>
                <span className="block font-journal text-[19px] text-muted">{tf("principleTitle")}</span>
              </Link>
            </h2>
            <p className="mt-4"><span className="qp-status">{tf("principleStatus")}</span></p>
            <p className="mt-4 text-[14px] text-muted">{tf("ayahRef")}</p>
          </IslamicFrame>
        </li>
        {library.value.map((p) => (
          <li key={p.graph_id}>
            <IslamicFrame tone="manuscript" innerClassName="p-[clamp(20px,3vw,36px)]">
              <p className="qp-kicker">{tf("principleLabel")}</p>
              <h2 className="mt-3">
                <Link href={`/p/${p.slug}`} className="qp-principle-link">
                  {p.arabic_label && <Bidi className="font-arabic-ui text-[clamp(40px,6vw,60px)] leading-[1.3]">{p.arabic_label}</Bidi>}
                  <span className="qp-title block text-[clamp(26px,3vw,34px)]">{p.transliteration ?? p.title_en}</span>
                  <span className="block font-journal text-[19px] text-muted">{p.title_en}</span>
                </Link>
              </h2>
              <p className="mt-4"><span className="qp-status" data-review="reviewed">{t("review_reviewed")}</span></p>
            </IslamicFrame>
          </li>
        ))}
        <li className="qp-pending h-fit">{t("principlesNext")}</li>
      </ol>
      <DataSourceNote source={library.source} />
    </div>
  );
}
