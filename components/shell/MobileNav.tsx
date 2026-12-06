"use client";

import { Menu, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link, usePathname } from "@/i18n/navigation";

export default function MobileNav({
  items,
  labels,
  children,
}: {
  items: { key: string; href: string; label: string }[];
  labels: { menu: string; close: string; subscribe: string };
  /** Locale switcher, rendered inside the panel. */
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const button = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();

  // Close on navigation and on Escape; return focus to the button.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="qp-iconbtn"
      >
        {open ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
        <span className="sr-only">{open ? labels.close : labels.menu}</span>
      </button>
      <div id={panelId} hidden={!open} className="qp-drawer">
        <nav aria-label={labels.menu}>
          <ul>
            {items.map((i) => (
              <li key={i.key}>
                <Link href={i.href as never} className="qp-drawer-link" onClick={() => setOpen(false)}>
                  {i.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {children}
          <Link href={"/#newsletter" as never} className="qp-subscribe" onClick={() => setOpen(false)}>
            {labels.subscribe}
          </Link>
        </div>
      </div>
    </div>
  );
}
