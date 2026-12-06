import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import ArabicHeading from "@/components/arabic/ArabicHeading";
import Bidi from "@/components/arabic/Bidi";
import CalligraphyHeading from "@/components/knowledge/CalligraphyHeading";
import ManuscriptFrame from "@/components/ornament/ManuscriptFrame";
import MosaicFrame from "@/components/ornament/MosaicFrame";
import MashrabiyaBorder from "@/components/ornament/MashrabiyaBorder";
import Rosette from "@/components/ornament/Rosette";
import { principle } from "@/lib/mock/principle";

/* QP-0203 M4: Arabic visual identity, for founder comparison. Lab only (404
 * on production), noindex. Every Arabic string is typeset Unicode in a font
 * the site already ships; nothing is drawn, generated or hand-lettered.
 * Candidate faces not yet in the site (Amiri, AlYamama) are listed, not
 * loaded: adding a face changes frozen typography and needs approval. */

export const metadata: Metadata = { title: "Lab · Arabic identity (M4)", robots: { index: false, follow: false } };

const SYNTHETIC = "Synthetic placeholder text for layout, not a real record.";

function Row({ name, note, children }: { name: string; note: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-6 border-t border-rule py-10 md:grid-cols-[16rem_minmax(0,1fr)]">
      <div>
        <h2 className="qp-kicker">{name}</h2>
        <p className="mt-2 text-[14px] leading-[1.55] text-muted">{note}</p>
      </div>
      <div>{children}</div>
    </section>
  );
}

export default async function ArabicLabPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <div className="wrap py-12">
      <p className="qp-kicker">QP-0203 M4 · lab</p>
      <h1 className="qp-title mt-3 text-[clamp(36px,5vw,60px)]">Arabic headings and ornament</h1>
      <p className="qp-standfirst mt-4 text-muted">
        Typeset Arabic for headings, and three ornaments. Hāshiya stays the primary system; ornament marks openings and ends.
      </p>

      <h2 className="qp-title mt-14 text-[30px]">Heading treatments</h2>
      <Row name="Principle heading" note="Noto Kufi Arabic 800 (shipped). Current CalligraphyHeading, unchanged.">
        <CalligraphyHeading as="div" arabic={principle.name_ar} transliteration={principle.name_translit} gloss={principle.name_en} size="xl" />
      </Row>
      <Row name="Sūrah heading" note="Amiri Quran (shipped) between gold rules. For a sūrah's name only, never āyah text.">
        <ArabicHeading as="div" variant="surah" arabic="سورة الرحمن" latin="Sūrat ar-Raḥmān (55)" />
      </Row>
      <Row name="Editorial section title" note="Noto Kufi 600, small, beside a Latin section title.">
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
          <span className="qp-title text-[32px]">Linguistic explanation</span>
          <ArabicHeading as="span" variant="section" arabic="البيان اللغوي" />
        </div>
      </Row>
      <Row name="Biography title" note={`Amiri Quran name with Latin line. ${SYNTHETIC}`}>
        <ArabicHeading as="div" variant="biography" arabic="اسم العالم" latin="Scholar's name (placeholder)" />
      </Row>
      <Row name="Vocabulary card" note="Amiri Quran at card scale; the word as stored in the record.">
        <ManuscriptFrame className="w-fit" innerClassName="p-6 min-w-[16rem]">
          <ArabicHeading as="div" variant="vocab" arabic={principle.name_ar} latin={<>{principle.name_translit} · root <Bidi className="font-arabic-ui not-italic">{principle.root_letters}</Bidi></>} />
        </ManuscriptFrame>
      </Row>
      <Row name="Chapter divider" note={`Manuscript chapter opening. ${SYNTHETIC}`}>
        <ArabicHeading as="div" variant="chapter" arabic="الفصل الأول" latin="Chapter one" />
      </Row>

      <h2 className="qp-title mt-14 text-[30px]">Ornaments</h2>
      <Row name="Manuscript double-rule frame" note="ManuscriptFrame. The quiet default for panels and cards.">
        <ManuscriptFrame innerClassName="p-8">
          <p className="font-journal text-[18px]">A panel inside two gold rules, with no pattern.</p>
        </ManuscriptFrame>
      </Row>
      <Row name="Eight-point mosaic frame" note="MosaicFrame (= IslamicFrame): khatam star-and-cross band, rosette corners. Title folios only.">
        <MosaicFrame innerClassName="p-8">
          <p className="font-journal text-[18px]">A title folio inside the mosaic band.</p>
        </MosaicFrame>
      </Row>
      <Row name="Mashrabiya-inspired border" note="MashrabiyaBorder: turned-bead lattice between rules. Section ends, timelines.">
        <MashrabiyaBorder />
        <div className="mt-6"><MashrabiyaBorder height={24} /></div>
      </Row>
      <Row name="Rosette" note="Existing khatam rosette, for medallions and section marks.">
        <Rosette size={72} />
      </Row>

      <h2 className="qp-title mt-14 text-[30px]">Candidates, not loaded</h2>
      <ul className="mt-4 grid max-w-[66ch] gap-3 text-[15px] leading-[1.6]">
        <li><strong>Amiri</strong> (OFL 1.1): naskh for running Arabic and biography names. Would add a face; needs a visual comparison sign-off.</li>
        <li><strong>AlYamama</strong> (OFL 1.1): modern Kufi display. Candidate to replace Noto Kufi for principle headings only.</li>
        <li><strong>Qalam Studio</strong>: hand-made calligraphy as licensed image assets with the same text as alt. None exists in the repository; none may be generated.</li>
      </ul>
    </div>
  );
}
