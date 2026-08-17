import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getPublishedJournalEntries, publishedJournalLocales } from "@/lib/journal/content";
import Chip from "@/components/primitives/Chip";
import LocaleSwitcher from "./LocaleSwitcher";
import ThemeToggle from "./ThemeToggle";

export default async function Header() {
  const t = await getTranslations("shell");
  const locale = await getLocale();
  const hasJournal = getPublishedJournalEntries(locale).length > 0;

  return (
    <header className="sticky top-0 z-50 border-b border-rule bg-paper/95 backdrop-blur">
      <div className="wrap flex min-h-[68px] items-center justify-between gap-4">
        <div className="flex items-center gap-5 sm:gap-8">
          <Link href="/" className="inline-flex min-h-[44px] items-center font-display text-[18px] tracking-[-0.01em] sm:text-[21px]">
            {t("masthead")}
          </Link>
          {hasJournal && (
            <Link href="/journal" className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted hover:text-ink">
              Journal
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2">
          <LocaleSwitcher availableLocales={publishedJournalLocales()} />
          <ThemeToggle />
          <Chip as="a" href="mailto:subscribe@quranicprinciples.com" tone="signal" className="hidden sm:inline-flex">
            {t("subscribe")}
          </Chip>
        </div>
      </div>
    </header>
  );
}
