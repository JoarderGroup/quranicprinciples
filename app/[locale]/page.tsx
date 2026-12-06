import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { principle } from "@/lib/mock/principle";
import { getPublishedJournalEntries } from "@/lib/journal/content";
import Ayah from "@/components/arabic/Ayah";
import Bidi from "@/components/arabic/Bidi";
import IslamicFrame from "@/components/ornament/IslamicFrame";
import ManuscriptDivider from "@/components/ornament/ManuscriptDivider";
import CalligraphyHeading from "@/components/knowledge/CalligraphyHeading";
import QuranicWordCard, { type QuranicWord } from "@/components/knowledge/QuranicWordCard";
import NewsletterForm from "@/components/newsletter/NewsletterForm";
import { jsonLd, pageMetadata, SITE_NAME, SITE_URL } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return pageMetadata({
    locale,
    path: "",
    title: SITE_NAME,
    description: "One principle. One incident. One thing you will not forget. Quranic principles in English, Arabic and Bangla.",
  });
}

/* QP-0203 M1 homepage (preview). Every block uses existing, sourced material:
 * the Al-Mīzān principle (āyāt by reference only), the one published journal
 * entry, and the draft word card. Sections with no reviewed material say so. */

const WORD: QuranicWord = {
  arabic: principle.name_ar,
  transliteration: principle.name_translit,
  glossEn: principle.name_en,
  glossBn: principle.name_bn,
  root: principle.root_letters,
  anchor: { surah: 55, ayah: 7 },
  reviewStatus: "draft",
};

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("folio");
  const tn = await getTranslations("newsletter");

  // The journal is published in English only so far; other locales show it
  // marked lang="en" and link to the English page.
  const featured = getPublishedJournalEntries(locale)[0] ?? getPublishedJournalEntries("en")[0];
  const contents = featured?.sections.filter((s) => s.heading).map((s) => s.heading) ?? [];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: SITE_NAME,
          url: `${SITE_URL}/${locale}`,
          inLanguage: locale,
          publisher: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
        })}
      />
      <p className="qp-preview-banner">
        <span className="wrap block">{t("previewBanner")}</span>
      </p>

      {/* Hero folio: the principle, its āyāt, and a margin gloss. */}
      <section aria-labelledby="principle-title" className="wrap pt-10 md:pt-14">
        <IslamicFrame tone="manuscript" innerClassName="p-[clamp(20px,4vw,52px)]">
          <div className="qp-matn-grid">
            <div>
              <p className="qp-kicker">{t("principleLabel")}</p>
              <h1 id="principle-title" className="mt-4">
                <CalligraphyHeading
                  as="span"
                  arabic={principle.name_ar}
                  transliteration={principle.name_translit}
                  gloss={t("principleTitle")}
                  size="xl"
                />
              </h1>
              <p className="mt-5">
                <span className="qp-status">{t("principleStatus")}</span>
              </p>
              <ManuscriptDivider weight="minor" className="my-8" />
              <Ayah
                surah={55}
                from={7}
                to={9}
                withTranslation={false}
                size="lg"
                sourceLine={
                  <span className="qp-ayah-ref">
                    {t("ayahRef")} · {t("ayahGloss")}.{" "}
                    <a href="https://quran.com/55/7-9" target="_blank" rel="noreferrer" className="underline underline-offset-4">
                      {t("openOnQuranCom")}
                    </a>
                    <br />
                    {t("translationHeld")}
                  </span>
                }
              />
              <p className="mt-8 max-w-[58ch] text-[15px] leading-[1.6] text-muted">{t("principleNote")}</p>
              <Link href={`/p/${principle.slug}`} className="qp-link mt-2">
                {t("readPrinciple")}
              </Link>
            </div>

            <aside className="qp-hashiya" aria-label={t("principleLabel")}>
              <dl>
                <div className="qp-gloss">
                  <dt>{t("rootGloss")}</dt>
                  <dd>
                    <Bidi className="font-arabic-ui text-[20px]">{principle.root_letters}</Bidi>
                  </dd>
                </div>
                <div className="qp-gloss">
                  <dt>{t("anchorGloss")}</dt>
                  <dd>{t("ayahRef")}</dd>
                </div>
                <div className="qp-gloss">
                  <dt>{t("occurrencesGloss")}</dt>
                  <dd>{t("occurrencesValue")}</dd>
                </div>
              </dl>
            </aside>
          </div>
        </IslamicFrame>
      </section>

      {/* Featured journal entry. */}
      {featured && (
        <section aria-labelledby="featured-title" className="qp-section wrap mt-16">
          <div className="qp-matn-grid">
            <div>
              <p className="qp-kicker">{t("featuredLabel")}</p>
              <h2 id="featured-title" lang="en" className="qp-title mt-3 max-w-[20ch] text-[clamp(34px,4.6vw,58px)]">
                <Link href={`/journal/${featured.series}/${featured.slug}`} locale={featured.locale as never}>
                  {featured.title}
                </Link>
              </h2>
              <p lang="en" className="qp-standfirst mt-5 text-muted">{featured.deck}</p>
              <p className="mt-6 text-[14px] text-muted">
                <span lang="en">{featured.seriesTitle}</span>, {t("episode").toLowerCase()} {featured.episode} ·{" "}
                {featured.author}
              </p>
              <Link
                href={`/journal/${featured.series}/${featured.slug}`}
                locale={featured.locale as never}
                className="qp-cta mt-6"
              >
                {t("readEssay")}
              </Link>
            </div>
            <aside className="qp-hashiya" aria-labelledby="contents-title">
              <h3 id="contents-title" className="qp-kicker">{t("inThisEssay")}</h3>
              <ol lang="en" className="qp-contents mt-3">
                {contents.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ol>
              <Link href="/journal" locale={"en" as never} className="qp-link mt-3">
                {t("allJournal")}
              </Link>
            </aside>
          </div>
        </section>
      )}

      {/* Words of the Qur'an. */}
      <section id="words" aria-labelledby="words-title" className="qp-section wrap scroll-mt-24">
        <div className="qp-section-head">
          <p className="qp-kicker">{t("wordsLabel")}</p>
          <h2 id="words-title" className="qp-title text-[clamp(30px,3.8vw,46px)]">{t("wordsTitle")}</h2>
          <p className="qp-standfirst text-muted">{t("wordsBody")}</p>
        </div>
        <div className="mt-10 grid gap-8 md:grid-cols-2">
          <div>
            <QuranicWordCard word={WORD} />
            <Link href="/words/mizan" className="qp-link mt-3">{t("openWord")}</Link>
          </div>
          <div className="qp-pending h-fit">
            <p className="font-semibold text-ink">{t("wordsNext")}</p>
            <p className="mt-2">{t("wordsNextBody")}</p>
          </div>
        </div>
      </section>

      {/* Revelation and history: announced, not yet written. */}
      <div className="wrap grid gap-x-14 md:grid-cols-2">
        {(["revelation", "history"] as const).map((k) => (
          <section key={k} id={k} aria-labelledby={`${k}-title`} className="qp-section scroll-mt-24">
            <p className="qp-kicker">{t(`${k}Label`)}</p>
            <h2 id={`${k}-title`} className="qp-title mt-3 text-[clamp(28px,3.2vw,40px)]">{t(`${k}Title`)}</h2>
            <p className="mt-4 max-w-[48ch] font-journal text-[18px] leading-[1.6] text-muted">{t(`${k}Body`)}</p>
            <div className="qp-pending mt-6">
              <p className="font-semibold text-ink">{t("inPreparation")}</p>
              <p className="mt-1">{t("inPreparationNote")}</p>
            </div>
          </section>
        ))}
      </div>

      {/* Newsletter. */}
      <section id="newsletter" aria-labelledby="newsletter-title" className="qp-section wrap scroll-mt-24">
        <div className="qp-split">
          <div className="qp-section-head">
            <p className="qp-kicker">{tn("label")}</p>
            <h2 id="newsletter-title" className="qp-title text-[clamp(30px,3.8vw,46px)]">{tn("title")}</h2>
            <p className="qp-standfirst text-muted">{tn("body")}</p>
          </div>
          <NewsletterForm
            locale={locale}
            labels={{
              email: tn("email"),
              frequency: tn("frequency"),
              weekly: tn("weekly"),
              weeklyHint: tn("weeklyHint"),
              daily: tn("daily"),
              dailyHint: tn("dailyHint"),
              submit: tn("submit"),
              sending: tn("sending"),
              success: tn("success"),
              invalid: tn("invalid"),
              notConnected: tn("notConnected"),
              failed: tn("failed"),
            }}
          />
        </div>
      </section>
    </>
  );
}
