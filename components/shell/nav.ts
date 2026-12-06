/**
 * Primary navigation. Only routes that render real pages: no anchors to
 * empty sections and no future modules. Revelation, History, About, Research,
 * Contributors, Community and Contact are listed in the footer as
 * "in preparation" (plain text, not links) until they have reviewed material.
 */
export const NAV_ITEMS = [
  { key: "home", href: "/", match: [] as string[] },
  { key: "principles", href: "/principles", match: ["/principles", "/p/"] },
  { key: "vocabulary", href: "/words", match: ["/words"] },
  { key: "journal", href: "/journal", match: ["/journal"] },
] as const;

export type NavItem = { key: string; href: string; label: string; match: readonly string[] };

/** The section a path belongs to, for aria-current. */
export function activeKey(pathname: string, items: readonly { key: string; match: readonly string[] }[]) {
  if (pathname === "/" || pathname === "") return "home";
  const hit = (m: string) => (m.endsWith("/") ? pathname.startsWith(m) : pathname === m || pathname.startsWith(`${m}/`));
  return items.find((i) => i.match.some(hit))?.key ?? null;
}
