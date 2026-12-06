import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { getWord, vocabulary } from "@/lib/knowledge/vocabulary";
import { libraryWord } from "@/lib/knowledge/db";
import DataSourceNote from "@/components/knowledge/DataSourceNote";
import { relationsFrom, relationsTo, summarize } from "@/lib/knowledge/relations";
import type { EntitySummary } from "@/lib/knowledge/types";
import { getPublishedJournalEntries } from "@/lib/journal/content";
import { pageMetadata } from "@/lib/seo";
import Ayah from "@/components/arabic/Ayah";
import Bidi from "@/components/arabic/Bidi";
import CalligraphyHeading from "@/components/knowledge/CalligraphyHeading";
import RelatedGroup from "@/components/knowledge/RelatedGroup";
import SourceNote from "@/components/knowledge/SourceNote";
import Rosette from "@/components/ornament/Rosette";
import Breadcrumbs from "@/components/shell/Breadcrumbs";

export function generateStaticParams() {
  return routing.locales.flatMap((locale) => vocabulary.map((w) => ({ locale, slug: w.slug })));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  const view = await libraryWord(slug, getWord(slug));
  const w = view.value;
  if (!w) return { title: "Vocabulary" };
  return pageMetadata({
    locale,
    path: `/words/${slug}`,
    title: `${w.transliteration} (${w.meaning.en})`,
    description: `The Qur'anic word ${w.transliteration}, root ${w.root}: meanings, references and related principles.`,
    index: view.source === "database" && w.review === "approved",
  });
}

/** Buckwalter form of an Arabic root, for the Quranic Arabic Corpus dictionary link. */
const BUCKWALTER: Record<string, string> = { "و": "w", "ز": "z", "ن": "n" };
function corpusRoot(root: string) {
  const letters = root.split("-").map((l) => BUCKWALTER[l.trim()]);
  return letters.every(Boolean) ? letters.join("") : null;
}

export default async function WordPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const view = await libraryWord(slug, getWord(slug));
  const w = view.value;
  if (!w) notFound();
  const t = await getTranslations("knowledge");
  const tn = await getTranslations("nav");
  const tf = await getTranslations("folio");
  const entries = getPublishedJournalEntries();

  const ref = { kind: "word" as const, id: w.slug };
  const out = relationsFrom(ref, entries);
  const principles = out.filter((r) => r.to.kind === "principle").map((r) => summarize(r.to, entries)).filter(Boolean) as EntitySummary[];
  const articles = relationsTo(ref, entries).filter((r) => r.from.kind === "article").map((r) => summarize(r.from, entries)).filter(Boolean) as EntitySummary[];
  const first = w.references[0];
  const last = w.references[w.references.length - 1];
  const contiguous = w.references.length > 0 && w.references.every((r, i) => r.surah === first.surah && r.ayah === first.ayah + i);
  const corpus = corpusRoot(w.root);

  return (
    <div className="wrap py-10 md:py-14">
      <Breadcrumbs
        label={tn("breadcrumb")}
        items={[{ label: tn("home"), href: "/" }, { label: tn("vocabulary"), href: "/words" }, { label: w.transliteration }]}
      />

      <div className="qp-matn-grid mt-8">
        <div>
          <p className="qp-kicker">{t("vocabLabel")}</p>
          <h1 className="mt-4">
            <CalligraphyHeading as="span" arabic={w.arabic} transliteration={w.transliteration} gloss={w.meaning.en} size="xl" />
          </h1>
          <p className="mt-5"><span className="qp-status">{t(`review_${w.review === "approved" ? "reviewed" : "draft"}` as never)}</span></p>

          <dl className="qp-lex-facts mt-10">
            <div><dt>{t("word")}</dt><dd><Bidi className="font-arabic-ui text-[26px]">{w.arabic}</Bidi></dd></div>
            <div><dt>{t("transliteration")}</dt><dd>{w.transliteration}</dd></div>
            <div><dt>{t("root")}</dt><dd><Bidi className="font-arabic-ui text-[22px]">{w.root}</Bidi></dd></div>
            <div><dt>{t("meaningEn")}</dt><dd lang="en" dir="ltr">{w.meaning.en}</dd></div>
            <div><dt>{t("meaningBn")}</dt><dd>{w.meaning.bn ? <Bidi lang="bn" dir="ltr" className="font-bangla-body">{w.meaning.bn}</Bidi> : t("awaitingNote")}</dd></div>
            <div>
              <dt>{t("occurrences")}</dt>
              <dd>
                {w.occurrences ? (
                  <>
                    {t("occurrencesRoot", { n: w.occurrences.value })}{" "}
                    <span className={w.occurrences.verified ? "text-deep" : "qp-unverified"}>
                      {w.occurrences.verified ? "" : `${t("unverified")}: `}{w.occurrences.source}
                    </span>
                  </>
                ) : (
                  tf("occurrencesValue")
                )}
              </dd>
            </div>
          </dl>

          <section aria-labelledby="appears" className="mt-12">
            <h2 id="appears" className="qp-kicker">{t("appearsIn")}</h2>
            <div className="qp-ayah-quote mt-4">
              <div>
                {w.references.length === 0 ? (
                  <p className="qp-pending">{t("noReferencesYet")}</p>
                ) : contiguous ? (
                  <Ayah
                    surah={first.surah}
                    from={first.ayah}
                    to={last.ayah !== first.ayah ? last.ayah : undefined}
                    withTranslation={false}
                    sourceLine={
                      <span className="qp-ayah-ref">
                        Qur&apos;an {first.surah}:{first.ayah}{last.ayah !== first.ayah ? `–${last.ayah}` : ""} ·{" "}
                        <a href={`https://quran.com/${first.surah}/${first.ayah}${last.ayah !== first.ayah ? `-${last.ayah}` : ""}`} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                          {tf("openOnQuranCom")}
                        </a>
                        <br />
                        {tf("translationHeld")}
                      </span>
                    }
                  />
                ) : (
                  w.references.map((r) => <Ayah key={`${r.surah}:${r.ayah}`} surah={r.surah} from={r.ayah} withTranslation={false} />)
                )}
              </div>
            </div>
          </section>

          <section aria-labelledby="notes-ling" className="mt-12 grid gap-8 md:grid-cols-2">
            <div>
              <h2 id="notes-ling" className="qp-kicker">{t("linguistic")}</h2>
              {w.linguisticNote ? <p className="mt-3 font-journal text-[18px] leading-[1.6]">{w.linguisticNote}</p> : <p className="qp-pending mt-3">{t("awaitingNote")}</p>}
            </div>
            <div>
              <h2 className="qp-kicker">{t("contextual")}</h2>
              {w.contextualNote ? <p className="mt-3 font-journal text-[18px] leading-[1.6]">{w.contextualNote}</p> : <p className="qp-pending mt-3">{t("awaitingNote")}</p>}
            </div>
          </section>
        </div>

        <aside className="qp-hashiya" aria-label={t("principleLinks")}>
          <div className="flex justify-center py-2" aria-hidden="true">
            <Rosette size={56} tone="manuscript" />
          </div>
          <div className="mt-4 grid gap-6">
            {w.attribution.map((a) => (
              <SourceNote key={a} label={t("attribution")} status={a.includes("lib/quran.ts") ? "by-reference" : "sample"}>
                {a}
              </SourceNote>
            ))}
          </div>
        </aside>
      </div>

      <section aria-labelledby="word-connections" className="qp-connections">
        <div className="qp-jadwal" aria-hidden="true" />
        <h2 id="word-connections" className="qp-title mt-10 text-[clamp(28px,3.4vw,40px)]">{t("principleLinks")}</h2>
        <div className="qp-connections-grid mt-8">
          <RelatedGroup id="w-principles" title={t("relatedPrinciples")} entities={principles} empty="" />
          <RelatedGroup id="w-articles" title={tf("relatedArticles")} entities={articles} empty={t("noArticleYet")} />
          <section aria-labelledby="w-further" className="qp-related-group">
            <h3 id="w-further" className="qp-kicker">{t("furtherLearning")}</h3>
            <ul className="qp-reading-list">
              {w.references.length > 0 && (
                <li>
                  <a href={`https://quran.com/${first.surah}/${first.ayah}${last.ayah !== first.ayah ? `-${last.ayah}` : ""}`} target="_blank" rel="noreferrer">
                    Qur&apos;an {first.surah}:{first.ayah}{last.ayah !== first.ayah ? `–${last.ayah}` : ""} (quran.com)
                  </a>
                </li>
              )}
              {corpus && (
                <li>
                  <a href={`https://corpus.quran.com/qurandictionary.jsp?q=${corpus}`} target="_blank" rel="noreferrer">
                    {t("corpusRoot")} (<Bidi className="font-arabic-ui">{w.root}</Bidi>)
                  </a>
                </li>
              )}
            </ul>
          </section>
        </div>
      </section>
      <DataSourceNote source={view.source} />
    </div>
  );
}
