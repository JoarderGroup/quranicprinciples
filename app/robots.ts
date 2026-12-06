import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

/**
 * Crawl directives. Disallow is a request to well-behaved crawlers, not access
 * control. The lab is not disallowed: it is protected by its server-side 404
 * (lib/lab.ts), and where it is enabled crawlers must be able to read its
 * noindex. Draft and sample pages carry noindex on the page itself.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
