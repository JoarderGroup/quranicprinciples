import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

/**
 * Crawl directives. Disallow is a request to well-behaved crawlers, not access
 * control: the lab is protected by its server-side 404 (lib/lab.ts), and
 * draft or sample pages carry noindex on the page itself.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/*/lab/", "/api/"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
