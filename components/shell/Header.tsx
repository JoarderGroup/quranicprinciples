import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import LocaleSwitcher from "./LocaleSwitcher";
import ThemeToggle from "./ThemeToggle";
import MobileNav from "./MobileNav";

/** Section links. Only real routes or home anchors: no dead /d/* links. */
export const NAV_ITEMS = [
  { key: "journal", href: "/journal" },
  { key: "principles", href: "/p/al-mizan" },
  { key: "words", href: "/#words" },
  { key: "revelation", href: "/#revelation" },
  { key: "history", href: "/#history" },
] as const;

export default async function Header() {
  const t = await getTranslations("shell");
  const tn = await getTranslations("nav");
  const items = NAV_ITEMS.map((i) => ({ ...i, label: tn(i.key) }));

  return (
    <header className="qp-header sticky top-0 z-50 bg-paper">
      <div className="wrap flex min-h-[68px] items-center gap-3 md:gap-6">
        <Link href="/" className="qp-wordmark inline-flex min-h-[44px] items-center">
          {t("masthead")}
        </Link>

        <nav aria-label={tn("label")} className="hidden flex-1 lg:block">
          <ul className="flex items-center gap-7">
            {items.map((i) => (
              <li key={i.key}>
                <Link href={i.href as never} className="qp-navlink">
                  {i.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ms-auto flex shrink-0 items-center gap-1 md:gap-2">
          <div className="hidden md:block">
            <LocaleSwitcher />
          </div>
          <ThemeToggle labels={{ toLight: tn("themeToLight"), toDark: tn("themeToDark") }} />
          <Link href={"/#newsletter" as never} className="qp-subscribe hidden sm:inline-flex">
            {t("subscribe")}
          </Link>
          <MobileNav
            items={items}
            labels={{ menu: tn("menu"), close: tn("close"), subscribe: t("subscribe") }}
          >
            <LocaleSwitcher />
          </MobileNav>
        </div>
      </div>
      {/* Jadwal: the double gold ruling that closes the masthead. */}
      <div className="qp-jadwal" aria-hidden="true" />
    </header>
  );
}
