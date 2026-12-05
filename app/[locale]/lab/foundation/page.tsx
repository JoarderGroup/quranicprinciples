import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import Ayah from "@/components/arabic/Ayah";
import RootChip from "@/components/arabic/RootChip";
import Bidi from "@/components/arabic/Bidi";
import MonoLabel from "@/components/primitives/MonoLabel";
import Panel from "@/components/primitives/Panel";
import PanelGrid from "@/components/primitives/PanelGrid";
import PullQuote from "@/components/primitives/PullQuote";
import SectionLabel from "@/components/primitives/SectionLabel";
import IslamicFrame from "@/components/ornament/IslamicFrame";
import ManuscriptDivider from "@/components/ornament/ManuscriptDivider";
import CalligraphyHeading from "@/components/knowledge/CalligraphyHeading";
import HijriDateBadge from "@/components/knowledge/HijriDateBadge";
import QuranicWordCard, { type QuranicWord } from "@/components/knowledge/QuranicWordCard";
import SourceNote from "@/components/knowledge/SourceNote";
import { ArticleSection, EditorialArticle } from "@/components/editorial/EditorialArticle";
import { essay, principle, pullQuote, rootOccurrences, standfirst } from "@/lib/mock/principle";

/* QP-0201A — visual foundation prototype. A reversible exploration, not an
 * approved redesign: unlinked from navigation, noindex, and removable by
 * deleting app/[locale]/lab, components/{ornament,knowledge,editorial},
 * lib/ornament and lib/hijri.ts. Āyah text is fetched by reference only. */

/* The Hijri badge renders the build date here; real templates pass the
 * publication date instead. */

export const metadata: Metadata = {
  title: "Lab · Visual foundation",
  robots: { index: false, follow: false },
};

const word: QuranicWord = {
  arabic: principle.name_ar,
  transliteration: principle.name_translit,
  glossEn: principle.name_en,
  glossBn: principle.name_bn,
  root: principle.root_letters,
  occurrences: { value: rootOccurrences, verified: false, source: "mock data" },
  anchor: { surah: 55, ayah: 7 },
  reviewStatus: "draft",
};

const paras = essay.body_md.split("\n\n");

/** Same emphasis convention as the mock body_md (*…* = italic). */
function Para({ text }: { text: string }) {
  return (
    <p>
      {text.split(/(\*[^*]+\*)/g).map((part, i) =>
        part.startsWith("*") && part.endsWith("*") ? <em key={i}>{part.slice(1, -1)}</em> : part,
      )}
    </p>
  );
}

export default async function FoundationLabPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const today = new Date();

  return (
    <div className="wrap pb-24 pt-10">
      <p className="border border-signal px-4 py-3 text-[14px] leading-[1.5]">
        <strong className="font-semibold">Visual exploration for review.</strong> Nothing on this
        page is approved for publication. Sample words and text come from the existing mock data;
        āyah text is fetched by reference from the Quran API.
      </p>

      {/* 1 · Frame — hero ---------------------------------------------- */}
      <IslamicFrame tone="deep" as="header" className="mt-10" innerClassName="px-6 py-10 md:px-14 md:py-16">
        <div className="grid items-end gap-10 md:grid-cols-2">
          <div>
            <SectionLabel>Issue {principle.issue_no} · Principle</SectionLabel>
            <CalligraphyHeading
              as="h1"
              size="xl"
              arabic={principle.name_ar}
              transliteration={principle.name_translit}
              gloss={principle.name_en}
              className="mt-4"
            />
          </div>
          <div className="grid gap-5">
            <Ayah surah={55} from={7} size="lg" />
            <HijriDateBadge date={today} />
          </div>
        </div>
      </IslamicFrame>

      <ManuscriptDivider weight="major" className="my-16" />

      {/* 2 · Arabic typography -------------------------------------------- */}
      <section aria-labelledby="type-h">
        <SectionLabel>Typography</SectionLabel>
        <h2 id="type-h" className="mt-3 font-display text-[clamp(30px,4vw,44px)] font-black tracking-[-0.035em]">
          Four registers, one page
        </h2>
        <p className="mt-3 max-w-[60ch] text-[17px] leading-[1.6] text-muted">
          Each script and purpose gets one face from the design contract. Quranic text is never set
          in a display face, and Arabic is never letter-spaced or uppercased.
        </p>
        <PanelGrid className="mt-8 md:grid-cols-2">
          <Panel className="p-6 md:p-8">
            <MonoLabel as="p" className="text-muted">Quranic text · Amiri Quran (OFL)</MonoLabel>
            <Ayah surah={55} from={8} withTranslation={false} className="mt-4" />
            <p className="mt-3 text-[14px] text-muted">Naskh, full vowelling, fetched by reference. Line height 2.1 so marks never collide.</p>
          </Panel>
          <Panel className="p-6 md:p-8">
            <MonoLabel as="p" className="text-muted">Arabic display · Noto Kufi Arabic 800 (OFL)</MonoLabel>
            <p lang="ar" dir="rtl" className="ar-block mt-4 font-arabic-ui text-[clamp(44px,6vw,72px)] font-extrabold leading-[1.3]">
              {principle.name_ar}
            </p>
            <p className="mt-3 text-[14px] text-muted">Kufi-inspired headings for words and section names. Typeset, not drawn — still selectable text.</p>
          </Panel>
          <Panel className="p-6 md:p-8">
            <MonoLabel as="p" className="text-muted">Arabic inside English · bidi isolated</MonoLabel>
            <p className="mt-4 text-[19px] leading-[1.6]">
              The word <Bidi className="font-arabic-ui">{principle.name_ar}</Bidi> shares its root with
              the verb for weighing.
            </p>
            <RootChip root={principle.root_letters} className="mt-3 block text-ink" />
            <p className="mt-1 text-[14px]">
              {rootOccurrences} occurrences{" "}
              <span className="border-b-2 border-signal">(unverified: mock data)</span>
            </p>
            <p className="mt-3 text-[14px] text-muted">Without isolation this line reorders itself. Every Arabic fragment in a Latin run passes through Bidi.</p>
          </Panel>
          <Panel className="p-6 md:p-8">
            <MonoLabel as="p" className="text-muted">Latin · Archivo + Instrument Serif (OFL)</MonoLabel>
            <p className="mt-4 font-display text-[clamp(30px,3.6vw,42px)] font-black leading-[1] tracking-[-0.035em]">The Balance</p>
            <p className="mt-2 font-editorial text-[22px] italic leading-[1.35]">Set between the sun and the moon.</p>
            <p className="mt-3 text-[14px] text-muted">Grotesque for headlines and interface, serif for reading.</p>
          </Panel>
        </PanelGrid>
      </section>

      <ManuscriptDivider className="my-16" />

      {/* 3 · Quranic word card ------------------------------------------- */}
      <section aria-labelledby="word-h" className="grid gap-10 md:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] md:items-start">
        <QuranicWordCard word={word} ayahSlot={<Ayah surah={55} from={7} />} />
        <div className="max-w-[46ch]">
          <SectionLabel>Quranic words</SectionLabel>
          <h2 id="word-h" className="mt-3 font-display text-[clamp(30px,4vw,44px)] font-black leading-[1] tracking-[-0.035em]">
            One word, its root, and where it lives
          </h2>
          <p className="mt-4 text-[17px] leading-[1.6]">
            The vocabulary library starts with twenty words. Each card carries the word, its
            reading, its root, a count of where the root occurs, and the āyah it is anchored to.
          </p>
          <p className="mt-4 text-[17px] leading-[1.6]">
            The ornament stays on the word&rsquo;s plate. Facts sit on plain paper, and anything a
            reviewer has not checked says so in words, marked with a signal-red rule.
          </p>
        </div>
      </section>

      <ManuscriptDivider className="my-16" />

      {/* 4 · Editorial article ------------------------------------------- */}
      <EditorialArticle
        kicker="Long read · sample layout"
        title={essay.title}
        dek={standfirst}
        byline={
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
            <span className="font-display text-[15px] font-semibold">{essay.author}</span>
            <HijriDateBadge date={today} showArabic={false} />
            <MonoLabel className="text-muted">{Math.round(essay.word_count / 220)} min read</MonoLabel>
          </div>
        }
      >
        <ArticleSection
          dropCap
          note={
            <SourceNote label="Anecdote" status="needs-source">
              The grocer&rsquo;s story is sample copy from the mock issue. It needs a named, dated
              source before it can run.
            </SourceNote>
          }
        >
          {paras.slice(0, 3).map((p, i) => (
            <Para key={i} text={p} />
          ))}
        </ArticleSection>

        <IslamicFrame tone="manuscript" as="figure" innerClassName="px-6 py-8 md:px-12 md:py-10">
          <Ayah
            surah={55}
            from={7}
            to={9}
            sourceLine={
              <MonoLabel className="text-ink">
                Sūrah ar-Raḥmān 55:7–9 · Arabic ara-quranuthmanihaf
              </MonoLabel>
            }
          />
        </IslamicFrame>

        <ArticleSection
          note={
            <>
              <SourceNote label="Āyah 55:7–9" status="by-reference">
                Arabic is requested from the Quran API by sūrah and āyah number at build time; no
                verse text is stored in this codebase. The English edition id currently configured
                returns 404, so the translation is withheld rather than guessed.
              </SourceNote>
              <SourceNote label="Reading of the passage" status="sample">
                The four-step reading is the mock essay&rsquo;s. Interpretation needs a qualified
                reviewer&rsquo;s sign-off.
              </SourceNote>
            </>
          }
        >
          {paras.slice(3).map((p, i) => (
            <Para key={i} text={p} />
          ))}
        </ArticleSection>

        <div className="md:max-w-[38rem]">
          <PullQuote>{pullQuote}</PullQuote>
        </div>
      </EditorialArticle>

      <ManuscriptDivider className="mt-16" />
      <p className="mt-6 text-center text-[14px] text-muted">
        Three visual directions are compared at <span className="font-mono">/lab/directions</span>.
      </p>
    </div>
  );
}
