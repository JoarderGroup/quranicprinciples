import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import BiographyTemplate from "@/components/biography/BiographyTemplate";
import { CATEGORY, syntheticExample } from "@/lib/knowledge/biography";
import { libraryFigures } from "@/lib/knowledge/db";
import DataSourceNote from "@/components/knowledge/DataSourceNote";

/* QP-0203 M7: biography template preview. Lab only (404 on production),
 * noindex, synthetic data. Real biographies are added only with sources and
 * review, and stay in this protected preview until published. */
export const metadata: Metadata = { title: "Lab · Biography template (M7)", robots: { index: false, follow: false } };

export default async function BiographyLabPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const figures = await libraryFigures();
  return (
    <>
      <BiographyTemplate record={syntheticExample} />
      <section className="wrap pb-16">
        <h2 className="qp-title text-[28px]">Templates by category</h2>
        <ul className="mt-4 grid max-w-[70ch] gap-3 text-[15px] leading-[1.6]">
          {Object.entries(CATEGORY).map(([k, c]) => (
            <li key={k}><strong>{c.label}.</strong> {c.note}</li>
          ))}
        </ul>
      </section>
      {figures.source !== "local" && (
        <section className="wrap pb-16" aria-labelledby="library-figures">
          <h2 id="library-figures" className="qp-title text-[28px]">Reviewed figures in the knowledge library</h2>
          {figures.value.length === 0 ? (
            <p className="qp-pending mt-4 max-w-[60ch]">No historical figure has been reviewed yet. Figures imported from the archive stay in review and are not shown.</p>
          ) : (
            <ul className="mt-4 grid max-w-[70ch] gap-4 text-[15px] leading-[1.6]">
              {figures.value.map((f) => (
                <li key={f.graphId} data-graph-id={f.graphId}>
                  <strong>{f.name}</strong>
                  {f.diedAh !== null && <> · d. {f.diedAh} AH{f.datesBasis ? ` (${f.datesBasis})` : ""}</>}
                  {f.teachers.length > 0 && <> · teachers: {f.teachers.join(", ")}</>}
                  {f.students.length > 0 && <> · students: {f.students.join(", ")}</>}
                </li>
              ))}
            </ul>
          )}
          <DataSourceNote source={figures.source} />
        </section>
      )}
    </>
  );
}
