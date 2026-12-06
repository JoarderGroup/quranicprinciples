import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { getPublishedJournalEntries } from "@/lib/journal/content";
import { getPrinciple, principles } from "@/lib/knowledge/principles";
import { principleFromLibrary } from "@/lib/knowledge/db";
import { relationsTo, summarize } from "@/lib/knowledge/relations";
import type { EntitySummary } from "@/lib/knowledge/types";
import { pageMetadata } from "@/lib/seo";
import PrincipleTemplate from "@/components/principle/PrincipleTemplate";

export function generateStaticParams() {
  return routing.locales.flatMap((locale) => principles.map((p) => ({ locale, slug: p.slug })));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  const view = await principleFromLibrary(slug, getPrinciple(slug));
  const p = view.value.record;
  if (!p) return { title: "Principle" };
  return pageMetadata({
    locale,
    path: `/p/${slug}`,
    title: `${p.names.en.value}: a Qur'anic principle`,
    description: `The principle ${p.names.en.value} (${p.arabic}): Qur'anic references, root, review status and sources.`,
    // Only a principle reviewed in the knowledge library (a human decision
    // bound to the exact record) may be indexed; a field in a file is not enough.
    index: view.source === "database" && p.review === "reviewed",
  });
}

export default async function PrinciplePage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const view = await principleFromLibrary(slug, getPrinciple(slug));
  const found = view.value.record;
  if (!found) notFound();
  // Interpretations and reviewer bylines come only from the reviewed library.
  const libraryReviewed = view.source === "database" && found.review === "reviewed";
  const record = libraryReviewed ? found : { ...found, interpretations: [], reviewer: null };
  const entries = getPublishedJournalEntries();
  const articles = relationsTo({ kind: "principle", id: record.slug }, entries)
    .filter((r) => r.from.kind === "article")
    .map((r) => summarize(r.from, entries))
    .filter(Boolean) as EntitySummary[];
  return <PrincipleTemplate record={record} articles={articles} reviewedConcepts={view.value.reviewedConcepts} dataSource={view.source} />;
}
