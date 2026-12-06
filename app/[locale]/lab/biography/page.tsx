import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import BiographyTemplate from "@/components/biography/BiographyTemplate";
import { CATEGORY, syntheticExample } from "@/lib/knowledge/biography";

/* QP-0203 M7: biography template preview. Lab only (404 on production),
 * noindex, synthetic data. Real biographies are added only with sources and
 * review, and stay in this protected preview until published. */
export const metadata: Metadata = { title: "Lab · Biography template (M7)", robots: { index: false, follow: false } };

export default async function BiographyLabPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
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
    </>
  );
}
