import { Link } from "@/i18n/navigation";
import Bidi from "@/components/arabic/Bidi";
import type { EntitySummary } from "@/lib/knowledge/types";

/**
 * One related entity, set as a ruled catalogue line rather than a card:
 * what it is, its name, and how far it has been checked. External links say
 * that they leave the site.
 */
export default function RelatedEntityCard({
  entity,
  labels,
}: {
  entity: EntitySummary;
  labels: { kind: string; review: string; opensElsewhere: string };
}) {
  const body = (
    <>
      <span className="qp-entity-kind">{labels.kind}</span>
      <span className="qp-entity-title">
        {entity.title}
        {entity.arabic && (
          <>
            {" "}
            <Bidi className="font-arabic-ui text-[0.9em]">{entity.arabic}</Bidi>
          </>
        )}
      </span>
      {entity.subtitle && <span className="qp-entity-sub">{entity.subtitle}</span>}
      <span className="qp-entity-review" data-review={entity.review}>
        {labels.review}
      </span>
    </>
  );
  return (
    <li className="qp-entity" data-kind={entity.ref.kind}>
      {entity.href ? (
        entity.external ? (
          <a href={entity.href} target="_blank" rel="noreferrer" className="qp-entity-link">
            {body}
            <span className="sr-only"> ({labels.opensElsewhere})</span>
          </a>
        ) : (
          <Link href={entity.href as never} className="qp-entity-link">
            {body}
          </Link>
        )
      ) : (
        <div className="qp-entity-link">{body}</div>
      )}
    </li>
  );
}
