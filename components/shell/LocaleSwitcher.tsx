"use client";

import { ChevronDown, Languages } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

const LABELS: Record<string, { label: string; lang: string; className: string }> = {
  en: { label: "English", lang: "en", className: "font-mono text-[11px] uppercase tracking-[0.14em]" },
  ar: { label: "العربية", lang: "ar", className: "font-arabic-ui text-[12px]" },
  bn: { label: "বাংলা", lang: "bn", className: "font-bangla-ui text-[12px]" },
};

export default function LocaleSwitcher({ availableLocales }: { availableLocales: string[] }) {
  const t = useTranslations("shell");
  const locale = useLocale();
  const pathname = usePathname();
  const params = useParams();
  const locales = routing.locales.filter((item) => availableLocales.includes(item));

  if (locales.length <= 1) return null;

  return (
    <details className="relative">
      <summary aria-label={t("localeSwitcher")} className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 rounded-full border border-rule px-3 text-ink hover:border-ink [&::-webkit-details-marker]:hidden">
        <Languages size={16} aria-hidden="true" />
        <span className="hidden font-mono text-[10px] uppercase tracking-[0.14em] sm:inline">{LABELS[locale]?.label ?? locale}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </summary>
      <div className="absolute end-0 top-[calc(100%+8px)] z-50 min-w-36 border border-rule bg-paper p-1 shadow-sm">
        {locales.map((item) => {
          const { label, lang, className } = LABELS[item];
          return (
            <Link key={item} href={{ pathname, params } as never} locale={item} lang={lang} aria-current={item === locale ? "true" : undefined} className={`block px-3 py-2 hover:bg-paper-2 ${className}`}>
              {label}
            </Link>
          );
        })}
      </div>
    </details>
  );
}
