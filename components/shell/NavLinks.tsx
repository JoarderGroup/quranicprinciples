"use client";

import { Link, usePathname } from "@/i18n/navigation";
import { activeKey, type NavItem } from "./nav";

/** Section links with the current section marked (aria-current). */
export default function NavLinks({
  items,
  className,
  linkClassName,
  onNavigate,
}: {
  items: NavItem[];
  className?: string;
  linkClassName: string;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const active = activeKey(pathname, items);
  return (
    <ul className={className}>
      {items.map((i) => {
        const current = i.key === active;
        return (
          <li key={i.key}>
            <Link
              href={i.href as never}
              className={linkClassName}
              aria-current={current ? (pathname === i.href ? "page" : "true") : undefined}
              onClick={onNavigate}
            >
              {i.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
