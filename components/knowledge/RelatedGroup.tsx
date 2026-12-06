import { getTranslations } from "next-intl/server";
import type { EntitySummary } from "@/lib/knowledge/types";
import RelatedEntityCard from "./RelatedEntityCard";

/** A titled list of related entities, or the reason there are none. */
export default async function RelatedGroup({
  title,
  entities,
  empty,
  id,
}: {
  title: string;
  entities: EntitySummary[];
  empty: string;
  id: string;
}) {
  const t = await getTranslations("knowledge");
  return (
    <section aria-labelledby={id} className="qp-related-group">
      <h3 id={id} className="qp-kicker">{title}</h3>
      {entities.length > 0 ? (
        <ul className="qp-entity-list">
          {entities.map((e) => (
            <RelatedEntityCard
              key={`${e.ref.kind}:${e.ref.id}`}
              entity={e}
              labels={{ kind: t(`kind_${e.ref.kind}` as never), review: t(`review_${e.review}` as never), opensElsewhere: t("opensElsewhere") }}
            />
          ))}
        </ul>
      ) : (
        <p className="qp-related-empty">{empty}</p>
      )}
    </section>
  );
}
