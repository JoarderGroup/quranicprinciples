import type { Metadata } from "next";
import type { ReactNode } from "react";
import { setRequestLocale } from "next-intl/server";
import Ayah from "@/components/arabic/Ayah";
import Bidi from "@/components/arabic/Bidi";
import MonoLabel from "@/components/primitives/MonoLabel";
import Rule from "@/components/primitives/Rule";
import SectionLabel from "@/components/primitives/SectionLabel";
import IslamicFrame from "@/components/ornament/IslamicFrame";
import KhatamField from "@/components/ornament/KhatamField";
import ManuscriptDivider from "@/components/ornament/ManuscriptDivider";
import Rosette from "@/components/ornament/Rosette";
import { principle } from "@/lib/mock/principle";

/* QP-0201A — three visual directions, side by side, on the same content.
 * All three use ONLY the frozen contract palette and fonts; they differ in
 * where ornament lives and how much of it there is. Exploration, noindex. */

export const metadata: Metadata = {
  title: "Lab · Visual directions",
  robots: { index: false, follow: false },
};

function Word({ tone = "ink" }: { tone?: "ink" | "paper" }) {
  return (
    <div>
      <p lang="ar" dir="rtl" className={`ar-block font-arabic-ui text-[56px] font-extrabold leading-[1.3] ${tone === "paper" ? "text-paper" : "text-ink"}`}>
        {principle.name_ar}
      </p>
      <p className={`font-display text-[22px] font-black tracking-[-0.035em] ${tone === "paper" ? "text-paper" : ""}`}>
        {principle.name_translit}
      </p>
    </div>
  );
}

function Notes({ items }: { items: [string, string][] }) {
  return (
    <dl className="mt-6 grid gap-3 text-[15px] leading-[1.5]">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt><MonoLabel className="text-muted">{k}</MonoLabel></dt>
          <dd className="mt-0.5">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Direction({
  letter,
  name,
  arabicName,
  summary,
  specimen,
  notes,
  recommended = false,
}: {
  letter: string;
  name: string;
  arabicName: string;
  summary: string;
  specimen: ReactNode;
  notes: [string, string][];
  recommended?: boolean;
}) {
  return (
    <section aria-labelledby={`dir-${letter}`} className="grid content-start">
      <SectionLabel>Direction {letter}</SectionLabel>
      <div className="mt-2 flex items-baseline justify-between gap-3 border-b-[3px] border-ink pb-3">
        <h2 id={`dir-${letter}`} className="font-display text-[26px] font-black tracking-[-0.035em]">
          {name}{" "}
          <Bidi lang="ar" dir="rtl" className="font-arabic-ui text-[18px] font-bold text-deep">
            {arabicName}
          </Bidi>
        </h2>
        {recommended && (
          <MonoLabel className="border-s-[3px] border-signal ps-2 text-ink">Recommended</MonoLabel>
        )}
      </div>
      <p className="mt-3 text-[16px] leading-[1.55]">{summary}</p>
      <div className="mt-6">{specimen}</div>
      <Notes items={notes} />
    </section>
  );
}

export default async function DirectionsLabPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <div className="wrap pb-24 pt-10">
      <SectionLabel>QP-0201A · for founder review</SectionLabel>
      <h1 className="mt-3 max-w-[22ch] font-display text-[clamp(36px,5vw,60px)] font-black leading-[0.98] tracking-[-0.035em]">
        Three directions for the Islamic visual identity
      </h1>
      <p className="mt-4 max-w-[64ch] text-[17px] leading-[1.6] text-muted">
        All three keep the existing palette and fonts, so none of them is a rebrand. They differ
        in where the geometry lives and how much of it a reader sees. The Phase 01 green and gold
        proposal is already covered: deep green and gold are contract colours.
      </p>
      <p className="mt-3 max-w-[64ch] text-[15px] leading-[1.6] text-muted">
        The specimen word in each direction, {principle.name_translit}, comes from the site&rsquo;s
        mock data and has not been reviewed. Āyah 55:7 is fetched by reference.
      </p>

      <div className="mt-12 grid gap-14 lg:grid-cols-3 lg:gap-10">
        <Direction
          letter="A"
          name="Hāshiya"
          arabicName="حاشية"
          recommended
          summary="The manuscript page. Gold double ruling and a narrow star band frame the important moments; sources sit in the margin beside the text they support."
          specimen={
            <IslamicFrame tone="deep" innerClassName="px-5 py-7">
              <Word />
              <ManuscriptDivider className="my-4" />
              <Ayah surah={55} from={7} withTranslation={false} />
            </IslamicFrame>
          }
          notes={[
            ["Ornament", "Frames for hero, āyah and word plates only. Dividers between sections."],
            ["Reading", "Serif body with margin source notes. Best fit for long-form and trust."],
            ["Risk", "Frames lose meaning if used on every block. Rule: one frame per screen."],
          ]}
        />

        <Direction
          letter="B"
          name="Mashrabiya"
          arabicName="مشربية"
          summary="The lattice screen. Ink surfaces with the star field showing through like light through carved wood. Dramatic, best for reels, covers and night reading."
          specimen={
            <div className="relative overflow-hidden bg-ink px-6 py-8">
              <KhatamField tone="night" tile={30} opacity={0.5} />
              <div className="relative grid gap-4 bg-ink px-5 py-6">
                <Word tone="paper" />
                <div className="text-paper">
                  <Ayah surah={55} from={7} withTranslation={false} />
                </div>
              </div>
            </div>
          }
          notes={[
            ["Ornament", "Full-bleed lattice fields behind dark panels; gold is the only light."],
            ["Reading", "Strong for covers and video frames. Too heavy for daily long-form."],
            ["Risk", "Dark mode share cards break the theme-invariant card rule (D10)."],
          ]}
        />

        <Direction
          letter="C"
          name="Signal"
          arabicName="إشارة"
          summary="The current site, nearly unchanged. Geometry appears only as a rosette in section breaks; signal red stays the one accent. Fastest to ship, least distinctive."
          specimen={
            <div className="border border-rule bg-paper px-5 py-7">
              <SectionLabel>Issue 01 · Principle</SectionLabel>
              <div className="mt-2"><Word /></div>
              <Rule weight="major" className="my-4" />
              <Ayah surah={55} from={7} withTranslation={false} />
              <div className="mt-4 flex justify-center">
                <Rosette size={20} />
              </div>
            </div>
          }
          notes={[
            ["Ornament", "A single rosette motif in dividers and the favicon. Nothing else."],
            ["Reading", "Unchanged from today: grotesque body, mono labels, hairline grid."],
            ["Risk", "Reads as a modern magazine first, an Islamic publication second."],
          ]}
        />
      </div>

      <ManuscriptDivider weight="major" className="mt-20" />
      <p className="mx-auto mt-6 max-w-[60ch] text-center text-[15px] leading-[1.6] text-muted">
        Recommendation: A for the site and articles, with B reserved for video frames and covers.
        The full A prototype is at <span className="font-mono">/lab/foundation</span>.
      </p>
    </div>
  );
}
