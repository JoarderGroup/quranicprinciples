import type { Metadata } from "next";
import { routing } from "@/i18n/routing";

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://quranicprinciples.com";
export const SITE_NAME = "Quranic Principles";

/**
 * Page metadata in one place: canonical URL, language alternates (only the
 * locales the page really exists in), Open Graph, and the index decision.
 *
 * `index: false` keeps sample, draft and lab pages out of search results.
 * It is not access control: those pages are still public URLs. The lab is
 * gated separately (404 on production, lib/lab.ts).
 */
export function pageMetadata({
  locale,
  path,
  title,
  description,
  locales = routing.locales as unknown as string[],
  index = true,
  type = "website",
  publishedTime,
  modifiedTime,
  authors,
}: {
  locale: string;
  /** Path after the locale, starting with "/" ("" for home). */
  path: string;
  title: string;
  description?: string;
  locales?: string[];
  index?: boolean;
  type?: "website" | "article";
  publishedTime?: string;
  modifiedTime?: string;
  authors?: string[];
}): Metadata {
  const url = `/${locale}${path}`;
  const languages: Record<string, string> = Object.fromEntries(locales.map((l) => [l, `/${l}${path}`]));
  if (locales.includes(routing.defaultLocale)) languages["x-default"] = `/${routing.defaultLocale}${path}`;
  return {
    title,
    description,
    alternates: { canonical: url, languages },
    robots: index ? { index: true, follow: true } : { index: false, follow: true },
    openGraph: {
      type,
      url,
      title,
      description,
      siteName: SITE_NAME,
      locale,
      ...(type === "article" ? { publishedTime, modifiedTime, authors } : {}),
    },
    twitter: { card: "summary", title, description },
  };
}

/** Serialise JSON-LD safely inside a <script> tag. */
export function jsonLd(data: unknown) {
  return { __html: JSON.stringify(data).replace(/</g, "\\u003c") };
}
