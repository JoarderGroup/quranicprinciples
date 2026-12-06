import ArabicHeading from "@/components/arabic/ArabicHeading";
import MashrabiyaBorder from "@/components/ornament/MashrabiyaBorder";
import ManuscriptFrame from "@/components/ornament/ManuscriptFrame";
import { CATEGORY, type BiographyRecord, type HistoricDate, type Sourced } from "@/lib/knowledge/biography";

/**
 * Biography template (M7). Typographic only: there is no image slot, so no
 * person can be depicted. Every list item shows its source keys or says it
 * is unsourced; disputed claims are listed with each position.
 */
function DateText({ d }: { d: HistoricDate | null }) {
  if (!d) return <span className="text-muted">Not recorded</span>;
  return (
    <span>
      {d.hijri ?? "—"} / {d.gregorian ?? "—"} <span className="qp-status ms-1">{d.certainty}</span>
    </span>
  );
}

function SourcedList({ items, empty }: { items: Sourced<string>[]; empty: string }) {
  if (items.length === 0) return <p className="qp-pending mt-3">{empty}</p>;
  return (
    <ul className="mt-3 grid gap-2">
      {items.map((i) => (
        <li key={i.value} className="font-journal text-[17px] leading-[1.5]">
          {i.value}{" "}
          {i.sources.length > 0 ? (
            <sup className="text-[12px] text-muted">[{i.sources.join(", ")}]</sup>
          ) : (
            <span className="qp-unverified text-[13px]">unsourced</span>
          )}
          {i.disputed && <span className="block text-[14px] text-muted">Disputed: {i.disputed}</span>}
        </li>
      ))}
    </ul>
  );
}

export default function BiographyTemplate({ record }: { record: BiographyRecord }) {
  const cat = CATEGORY[record.category];
  return (
    <article className="wrap py-10 md:py-14" data-synthetic={record.synthetic || undefined}>
      {record.synthetic && (
        <p className="qp-sample-banner mb-8" role="note">
          <span className="block px-4">Synthetic example. Every name, date and source on this page is placeholder text for testing the template. It describes no real person.</span>
        </p>
      )}
      <p className="qp-kicker">{cat.label}</p>
      <ArabicHeading as="h1" variant="biography" arabic={record.names.arabic} latin={record.names.english} className="mt-3" />
      <p className="mt-4 max-w-[62ch] text-[15px] leading-[1.6] text-muted">{cat.note}</p>
      <p className="mt-4"><span className="qp-status">{record.review === "reviewed" ? `Reviewed${record.reviewer ? ` by ${record.reviewer}` : ""}` : "Draft: not reviewed"}</span></p>

      <MashrabiyaBorder className="my-10" />

      <div className="qp-matn-grid">
        <div className="grid gap-12">
          <section aria-labelledby="b-contrib">
            <h2 id="b-contrib" className="qp-title text-[clamp(26px,3vw,34px)]">Contributions</h2>
            <SourcedList items={record.contributions} empty="No contribution recorded with a source yet." />
          </section>
          <section aria-labelledby="b-works">
            <h2 id="b-works" className="qp-title text-[clamp(26px,3vw,34px)]">Works</h2>
            <SourcedList items={record.works} empty="No work recorded yet." />
          </section>
          <section aria-labelledby="b-timeline">
            <h2 id="b-timeline" className="qp-title text-[clamp(26px,3vw,34px)]">Timeline</h2>
            {record.timeline.length === 0 ? (
              <p className="qp-pending mt-3">No dated events recorded yet.</p>
            ) : (
              <ol className="qp-timeline mt-4">
                {record.timeline.map((t, i) => (
                  <li key={i}>
                    <p className="text-[14px] text-muted"><DateText d={t.date} /></p>
                    <SourcedList items={[t.event]} empty="" />
                  </li>
                ))}
              </ol>
            )}
          </section>
          <section aria-labelledby="b-disputed">
            <h2 id="b-disputed" className="qp-title text-[clamp(26px,3vw,34px)]">Disputed claims</h2>
            {record.disputed.length === 0 ? (
              <p className="qp-pending mt-3">No disputed claim recorded.</p>
            ) : (
              <ul className="mt-3 grid gap-4">
                {record.disputed.map((d) => (
                  <li key={d.claim}>
                    <p className="font-semibold">{d.claim}</p>
                    <ul className="mt-1 list-disc ps-6 text-[15px]">{d.positions.map((p) => <li key={p}>{p}</li>)}</ul>
                    <p className="text-[13px] text-muted">Sources: {d.sources.join(", ")}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="qp-hashiya h-fit" aria-label="Facts">
          <dl>
            <div className="qp-gloss"><dt>Arabic name</dt><dd><bdi lang="ar" dir="rtl" className="font-quran text-[22px]">{record.names.arabic}</bdi></dd></div>
            <div className="qp-gloss"><dt>Period</dt><dd>{record.period ?? "Not recorded"}</dd></div>
            <div className="qp-gloss"><dt>Born (AH / CE)</dt><dd><DateText d={record.born} /></dd></div>
            <div className="qp-gloss"><dt>Died (AH / CE)</dt><dd><DateText d={record.died} /></dd></div>
          </dl>
          <h2 className="qp-kicker mt-8">Places</h2>
          <SourcedList items={record.places} empty="Not recorded." />
          <h2 className="qp-kicker mt-8">Teachers</h2>
          <SourcedList items={record.teachers} empty="Not recorded." />
          <h2 className="qp-kicker mt-8">Students</h2>
          <SourcedList items={record.students} empty="Not recorded." />
        </aside>
      </div>

      <ManuscriptFrame className="mt-14" innerClassName="p-6 md:p-8">
        <h2 className="qp-kicker">Sources</h2>
        <ol className="mt-3 grid gap-2 text-[14px] leading-[1.5]">
          {record.sources.map((s) => (
            <li key={s.key}>
              <span className="font-mono text-[12px]">[{s.key}]</span> <span className="qp-status">{s.kind}</span> {s.citation}
            </li>
          ))}
        </ol>
        {record.related.length > 0 && (
          <>
            <h2 className="qp-kicker mt-6">Related</h2>
            <ul className="mt-2 text-[14px]">{record.related.map((r) => <li key={r.id}>{r.label} ({r.kind})</li>)}</ul>
          </>
        )}
      </ManuscriptFrame>
    </article>
  );
}
