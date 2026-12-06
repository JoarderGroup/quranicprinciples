import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import LocaleSwitcher from "./LocaleSwitcher";
import ThemeToggle from "./ThemeToggle";
import MobileNav from "./MobileNav";
import NavLinks from "./NavLinks";
import { NAV_ITEMS } from "./nav";
import { publishedJournalLocales } from "@/lib/journal/content";

export default async function Header() {
  const t = await getTranslations("shell");
  const tn = await getTranslations("nav");
  const items = NAV_ITEMS.map((i) => ({ ...i, label: tn(i.key) }));
  const journalLocales = publishedJournalLocales();

  return (
    <header className="qp-header sticky top-0 z-50 bg-paper">
      <div className="wrap flex min-h-[68px] items-center gap-3 md:gap-6">
        <Link href="/" className="qp-wordmark inline-flex min-h-[44px] items-center">
          {t("masthead")}
        </Link>

        <nav aria-label={tn("label")} className="hidden flex-1 lg:block">
          <NavLinks items={items} className="flex items-center gap-7" linkClassName="qp-navlink" />
        </nav>

        <div className="ms-auto flex shrink-0 items-center gap-1 md:gap-2">
          <div className="hidden md:block">
            <LocaleSwitcher journalLocales={journalLocales} />
          </div>
          <ThemeToggle labels={{ toLight: tn("themeToLight"), toDark: tn("themeToDark") }} />
          <Link href={"/#newsletter" as never} className="qp-subscribe qp-header-subscribe">
            {t("subscribe")}
          </Link>
          <MobileNav
            items={items}
            labels={{ menu: tn("menu"), close: tn("close"), subscribe: t("subscribe"), nav: tn("label") }}
          >
            <LocaleSwitcher journalLocales={journalLocales} />
          </MobileNav>
        </div>
      </div>
      {/* Jadwal: the double gold ruling that closes the masthead. */}
      <div className="qp-jadwal" aria-hidden="true" />
    </header>
  );
}
