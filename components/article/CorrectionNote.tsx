/**
 * Corrections and feedback. The channel is configuration, not code:
 * QP_CORRECTIONS_URL (a contact form or mailbox the founder chooses). Until it
 * is set the block says the channel is not open, rather than offering a link
 * that goes nowhere or collecting reports in a store nobody reads.
 */
export default function CorrectionNote({
  contentId,
  labels,
}: {
  contentId: string;
  labels: { title: string; body: string; open: string; closed: string };
}) {
  const base = process.env.QP_CORRECTIONS_URL;
  let href: string | null = null;
  if (base) {
    try {
      const url = new URL(base);
      if (url.protocol === "https:" || url.protocol === "mailto:") {
        if (url.protocol === "https:") url.searchParams.set("about", contentId);
        href = url.toString();
      }
    } catch {
      href = null;
    }
  }
  return (
    <section aria-labelledby="corrections-title" className="qp-corrections">
      <h2 id="corrections-title" className="qp-kicker">{labels.title}</h2>
      <p className="mt-3 max-w-[60ch] text-[15px] leading-[1.6]">{labels.body}</p>
      {href ? (
        <a href={href} className="qp-link mt-2">{labels.open}</a>
      ) : (
        <p className="mt-3 text-[14px] text-muted" data-state="not-connected">{labels.closed}</p>
      )}
    </section>
  );
}
