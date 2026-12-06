import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { PrincipleRecord, ProposedConcept } from "@/lib/knowledge/principles";
import type { DataSource } from "@/lib/knowledge/db";
import DataSourceNote from "@/components/knowledge/DataSourceNote";
import type { EntitySummary } from "@/lib/knowledge/types";
import { getWord } from "@/lib/knowledge/vocabulary";
import Ayah from "@/components/arabic/Ayah";
import Bidi from "@/components/arabic/Bidi";
import CalligraphyHeading from "@/components/knowledge/CalligraphyHeading";
import RelatedGroup from "@/components/knowledge/RelatedGroup";
import IslamicFrame from "@/components/ornament/IslamicFrame";
import ManuscriptDivider from "@/components/ornament/ManuscriptDivider";
import Breadcrumbs from "@/components/shell/Breadcrumbs";

/**
 * QP-0203 M3b principle template (Hāshiya). One layout for every principle:
 * title folio, Qur'anic references by reference, then the matn (explanation,
 * interpretations, applications) beside a hāshiya of facts, review state and
 * revision history. Empty fields say they are empty. Nothing here interprets:
 * the template only places what the record holds.
 */
function ref(r: { surah: number; from: number; to?: number }) {
  return `${r.surah}:${r.from}${r.to && r.to !== r.from ? `–${r.to}` : ""}`;
}
function url(r: { surah: number; from: number; to?: number }) {
  return `https://quran.com/${r.surah}/${r.from}${r.to && r.to !== r.from ? `-${r.to}` : ""}`;
}

export default async function PrincipleTemplate({
  record,
  articles,
  reviewedConcepts = [],
  dataSource = "local",
}: {
  record: PrincipleRecord;
  articles: EntitySummary[];
  /** QP-0202: relations a human reviewed in the knowledge library. */
  reviewedConcepts?: (ProposedConcept & { basis: string })[];
  dataSource?: DataSource;
}) {
  const t = await getTranslations("principle");
  const tn = await getTranslations("nav");
  const tk = await getTranslations("knowledge");
  const tf = await getTranslations("folio");
  const words = record.vocabulary.map(getWord).filter((w) => w !== undefined);

  return (
    <div className="wrap py-10 md:py-14">
      <Breadcrumbs
        label={tn("breadcrumb")}
        items={[{ label: tn("home"), href: "/" }, { label: tn("principles"), href: "/principles" }, { label: record.names.en.value }]}
      />

      {/* Title folio. The Arabic is typeset (Amiri), selectable, and named for screen readers by the heading. */}
      <header className="mt-8">
        <IslamicFrame tone="manuscript" innerClassName="p-[clamp(20px,4vw,52px)]">
          <p className="qp-kicker">{t("label")}</p>
          <h1 className="mt-4">
            <CalligraphyHeading as="span" arabic={record.arabic} transliteration={record.transliteration} gloss={record.names.en.value} size="xl" />
          </h1>
          <dl className="qp-principle-names mt-6">
            <div>
              <dt>{t("nameEn")}</dt>
              <dd>
                {record.names.en.value} <span className="qp-status">{t(`field_${record.names.en.review}`)}</span>
              </dd>
            </div>
            <div>
              <dt>{t("nameBn")}</dt>
              <dd>
                {record.names.bn ? (
                  <>
                    <Bidi lang="bn" dir="ltr" className="font-bangla-body">{record.names.bn.value}</Bidi>{" "}
                    <span className="qp-status">{t(`field_${record.names.bn.review}`)}</span>
                  </>
                ) : (
                  t("notYet")
                )}
              </dd>
            </div>
          </dl>
          <p className="mt-6" data-review={record.review}>
            <span className="qp-status">{t(`review_${record.review}`)}</span>
          </p>
          {record.review !== "reviewed" && <p className="mt-4 max-w-[62ch] text-[15px] leading-[1.6] text-muted">{t("notEstablished")}</p>}
        </IslamicFrame>
      </header>

      <div className="qp-matn-grid mt-14">
        <div>
          {/* Qur'anic references: Arabic by reference only, no translation (F-03). */}
          <section aria-labelledby="p-quran">
            <h2 id="p-quran" className="qp-title text-[clamp(26px,3vw,36px)]">{t("quran")}</h2>
            {record.quranRefs.length === 0 && <p className="qp-pending mt-4">{t("notYet")}</p>}
            {record.quranRefs.map((r) => (
              <div key={ref(r)} className="qp-ayah-quote">
                <div>
                  <Ayah
                    surah={r.surah}
                    from={r.from}
                    to={r.to}
                    withTranslation={false}
                    sourceLine={
                      <span className="qp-ayah-ref">
                        Qur&apos;an {ref(r)} ·{" "}
                        <a href={url(r)} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                          {tf("openOnQuranCom")}
                        </a>
                        <br />
                        {tf("translationHeld")}
                      </span>
                    }
                  />
                </div>
              </div>
            ))}
          </section>

          <ManuscriptDivider weight="minor" className="my-12" />

          <section aria-labelledby="p-ling" className="qp-principle-part">
            <h2 id="p-ling" className="qp-title text-[clamp(26px,3vw,36px)]">{t("linguistic")}</h2>
            {record.linguistic ? <p className="qp-standfirst mt-4">{record.linguistic}</p> : <p className="qp-pending mt-4">{t("linguisticEmpty")}</p>}
          </section>

          <section aria-labelledby="p-interp" className="qp-principle-part">
            <h2 id="p-interp" className="qp-title text-[clamp(26px,3vw,36px)]">{t("interpretations")}</h2>
            {record.interpretations.length === 0 ? (
              <p className="qp-pending mt-4">{t("interpretationsEmpty")}</p>
            ) : (
              <ul className="mt-4 grid gap-6">
                {record.interpretations.map((i) => (
                  <li key={`${i.scholar}-${i.citation}`} className="border-s border-deep ps-5">
                    <p className="font-journal text-[18px] leading-[1.6]">{i.summary}</p>
                    <p className="mt-2 text-[14px] text-muted">
                      {i.scholar}, <cite>{i.work}</cite>, {i.citation} · {t("reviewedBy")} {i.reviewedBy}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="p-apply" className="qp-principle-part">
            <h2 id="p-apply" className="qp-title text-[clamp(26px,3vw,36px)]">{t("applications")}</h2>
            {record.applications.length === 0 ? (
              <p className="qp-pending mt-4">{t("applicationsEmpty")}</p>
            ) : (
              <ul className="mt-4 list-disc ps-6 font-journal text-[18px] leading-[1.6]">
                {record.applications.map((a) => <li key={a}>{a}</li>)}
              </ul>
            )}
            {record.samplePreview && (
              <p className="mt-6 text-[15px] leading-[1.6] text-muted">
                {t("sampleExists")}{" "}
                <Link href={`/p/${record.slug}/sample`} className="qp-link">{t("openSample")}</Link>
              </p>
            )}
          </section>
        </div>

        {/* Hāshiya: the facts of the record, its review state and its history. */}
        <aside className="qp-hashiya h-fit" aria-label={t("recordLabel")}>
          <dl>
            <div className="qp-gloss">
              <dt>{tk("root")}</dt>
              <dd><Bidi className="font-arabic-ui text-[22px]">{record.root}</Bidi></dd>
            </div>
            <div className="qp-gloss">
              <dt>{tk("vocabFromPrinciple")}</dt>
              <dd>
                {words.length === 0
                  ? t("notYet")
                  : words.map((w) => (
                      <Link key={w.slug} href={`/words/${w.slug}`} className="underline decoration-rule underline-offset-4 hover:decoration-deep">
                        <Bidi className="font-arabic-ui text-[20px]">{w.arabic}</Bidi> {w.transliteration}
                      </Link>
                    ))}
              </dd>
            </div>
            <div className="qp-gloss">
              <dt>{t("reviewStatus")}</dt>
              <dd>{t(`review_${record.review}`)}{record.reviewer ? ` · ${record.reviewer}` : ""}</dd>
            </div>
            <div className="qp-gloss">
              <dt>{t("recordId")}</dt>
              <dd className="font-mono text-[13px]">{record.graphId}</dd>
            </div>
          </dl>

          <h2 className="qp-kicker mt-8">{t("revisions")}</h2>
          <ol className="mt-3 grid gap-3 text-[13px] leading-[1.5]">
            {record.revisions.map((r) => (
              <li key={r.date + r.note}>
                <time dateTime={r.date} className="text-muted">{r.date}</time> · {r.note}
              </li>
            ))}
          </ol>

          <h2 className="qp-kicker mt-8">{tk("attribution")}</h2>
          <ul className="mt-3 grid gap-2 text-[13px] leading-[1.5]">
            {record.sources.map((s) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noreferrer" className="underline decoration-rule underline-offset-4 hover:decoration-deep">{s.label}</a>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      <section aria-labelledby="p-connections" className="qp-connections">
        <div className="qp-jadwal" aria-hidden="true" />
        <h2 id="p-connections" className="qp-title mt-10 text-[clamp(28px,3.4vw,40px)]">{tk("principleLinks")}</h2>
        <div className="qp-connections-grid mt-8">
          <RelatedGroup id="p-articles" title={tf("relatedArticles")} entities={articles} empty={tk("noArticleForPrinciple")} />
          <section aria-labelledby="p-concepts" className="qp-related-group">
            <h3 id="p-concepts" className="qp-kicker">{t("relatedConcepts")}</h3>
            {reviewedConcepts.length > 0 && (
              <ul className="qp-reading-list" data-review="reviewed">
                {reviewedConcepts.map((c) => (
                  <li key={`r-${c.graphId}`} data-confidence={c.confidence}>
                    {c.title}{" "}
                    <span className="text-[13px] text-muted">
                      ({t(`rel_${c.relation}`)}, {t("reviewedRelation")})
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {record.proposedConcepts.length === 0 ? (
              reviewedConcepts.length === 0 && <p className="mt-3 text-[14px] text-muted">{t("notYet")}</p>
            ) : (
              <>
                <p className="mt-2 text-[13px] leading-[1.5] text-muted">{t("conceptsProposed")}</p>
                <ul className="qp-reading-list">
                  {record.proposedConcepts.map((c) => (
                    <li key={c.graphId} data-confidence={c.confidence}>
                      {c.title}{" "}
                      <span className="text-[13px] text-muted">
                        ({t(`rel_${c.relation}`)}, {t(`conf_${c.confidence}`)})
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
          <section aria-labelledby="p-further" className="qp-related-group">
            <h3 id="p-further" className="qp-kicker">{tk("furtherLearning")}</h3>
            {record.furtherLearning.length === 0 ? (
              <p className="mt-3 text-[14px] text-muted">{t("notYet")}</p>
            ) : (
              <ul className="qp-reading-list">
                {record.furtherLearning.map((f) => (
                  <li key={f.url}>
                    <a href={f.url} target="_blank" rel="noreferrer">{f.label}</a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </section>
      <DataSourceNote source={dataSource} />
    </div>
  );
}
