import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { getPublishedJournalEntries } from "@/lib/journal/content";
import { SITE_URL } from "@/lib/seo";

/**
 * Only pages that are published and meant for search. Sample, draft and
 * prototype pages (principles, vocabulary, issue, soul index, graph) and the
 * lab are left out, and those pages also send noindex. Leaving a URL out of
 * the sitemap does not hide it: anything that must not be reachable is gated
 * on the server (the lab returns 404 on production).
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const entries = getPublishedJournalEntries();
  const journalLocales = [...new Set(entries.map((e) => e.locale))];
  const alt = (path: string, locales: readonly string[]) => ({
    languages: Object.fromEntries(locales.map((l) => [l, `${SITE_URL}/${l}${path}`])),
  });

  const home = routing.locales.map((l) => ({
    url: `${SITE_URL}/${l}`,
    changeFrequency: "weekly" as const,
    priority: 1,
    alternates: alt("", routing.locales),
  }));
  const journal = journalLocales.map((l) => ({
    url: `${SITE_URL}/${l}/journal`,
    changeFrequency: "weekly" as const,
    priority: 0.8,
    alternates: alt("/journal", journalLocales),
  }));
  const series = [...new Set(entries.map((e) => `${e.locale}/journal/${e.series}`))].map((p) => ({
    url: `${SITE_URL}/${p}`,
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));
  const articles = entries.map((e) => ({
    url: `${SITE_URL}/${e.locale}/journal/${e.series}/${e.slug}`,
    lastModified: e.revised || e.date || undefined,
    changeFrequency: "monthly" as const,
    priority: 0.9,
  }));
  return [...home, ...journal, ...series, ...articles];
}
