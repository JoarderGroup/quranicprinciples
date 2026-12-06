import { getTranslations } from "next-intl/server";
import type { DataSource } from "@/lib/knowledge/db";

/** QP-0202: says where a knowledge page's data came from. Renders nothing
 * when the database flag is off, so the default site is unchanged. */
export default async function DataSourceNote({ source }: { source: DataSource }) {
  if (source === "local") return null;
  const t = await getTranslations("knowledge");
  return (
    <p className="mt-10 text-[13px] text-muted" data-source={source} role={source === "local-fallback" ? "status" : undefined}>
      {t(source === "database" ? "sourceDatabase" : "sourceFallback")}
    </p>
  );
}
