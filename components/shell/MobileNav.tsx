"use client";

import { Menu, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import NavLinks from "./NavLinks";
import type { NavItem } from "./nav";

/**
 * Menu panel under 1024 px. Escape closes it and returns focus to the
 * button; Tab wraps inside the button and panel while it is open; if focus
 * reaches anything else (a click behind the panel, assistive-tech jumps) the
 * menu closes, so focus is never inside a page hidden behind an open menu.
 * A route change closes it.
 */
export default function MobileNav({
  items,
  labels,
  children,
}: {
  items: NavItem[];
  labels: { menu: string; close: string; subscribe: string; nav: string };
  /** Locale switcher, rendered inside the panel. */
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLElement>("a, button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
        return;
      }
      if (e.key !== "Tab" || !panel.current) return;
      // Keep focus in the button + panel while the menu is open.
      const focusable = [button.current, ...panel.current.querySelectorAll<HTMLElement>("a, button, select")].filter(Boolean) as HTMLElement[];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    const onFocus = (e: FocusEvent) => {
      const t = e.target as Node | null;
      if (t && !panel.current?.contains(t) && t !== button.current) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("focusin", onFocus);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", onFocus);
    };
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
      <div ref={panel} id={panelId} hidden={!open} className="qp-drawer">
        <nav aria-label={labels.nav}>
          <NavLinks items={items} linkClassName="qp-drawer-link" onNavigate={() => setOpen(false)} />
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
