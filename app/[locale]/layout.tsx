import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { fontClassNames } from "@/app/fonts";
import Header from "@/components/shell/Header";
import Footer from "@/components/shell/Footer";
import "../globals.css";
import "@/components/folio/folio.css";

/* Runs before paint: apply the reader's saved theme so dark readers never
 * see a light flash. No saved choice = follow the OS (tokens.css). */
const THEME_SCRIPT = `try{var t=localStorage.getItem("qp-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t;}catch(e){}`;

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: {
      default: "Quranic Principles",
      template: "%s · Quranic Principles",
    },
    description:
      "One principle. One incident. One thing you will not forget. A magazine of Quranic principles in English, Arabic and Bangla.",
    metadataBase: new URL(
      process.env.NEXT_PUBLIC_SITE_URL ?? "https://quranicprinciples.com",
    ),
    // Canonical and language alternates are set per page (lib/seo.ts), so a
    // page that exists in one language never advertises the other two.
    openGraph: { locale },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const messages = await getMessages();
  const t = await getTranslations("shell");
  const dir = locale === "ar" ? "rtl" : "ltr";

  return (
    <html lang={locale} dir={dir} className={fontClassNames} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <NextIntlClientProvider messages={messages}>
          <a href="#main" className="skip-link">
            {t("skipToContent")}
          </a>
          <Header />
          <main id="main">{children}</main>
          <Footer />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
