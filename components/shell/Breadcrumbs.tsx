import { Link } from "@/i18n/navigation";

export interface Crumb {
  label: string;
  href?: string;
  /** Locale override for a link into a single-language section (the Journal). */
  locale?: string;
  lang?: string;
}

/** Trail from home to the current page. The last item is the page itself. */
export default function Breadcrumbs({ items, label, className = "" }: { items: Crumb[]; label: string; className?: string }) {
  return (
    <nav aria-label={label} className={`qp-crumbs ${className}`}>
      <ol>
        {items.map((c, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${c.label}-${i}`} lang={c.lang}>
              {c.href && !last ? (
                <Link href={c.href as never} locale={c.locale as never}>
                  {c.label}
                </Link>
              ) : (
                <span aria-current={last ? "page" : undefined}>{c.label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
