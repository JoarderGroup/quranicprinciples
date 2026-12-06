import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { NAV_ITEMS } from "./nav";

/** Colophon. Same jadwal as the masthead, so every page is ruled at both ends. */
export default async function Footer() {
  const t = await getTranslations("footer");
  const tShell = await getTranslations("shell");
  const tn = await getTranslations("nav");
  const preparing = t.raw("preparing") as string[];

  return (
    <footer className="mt-24 bg-paper-2">
      <div className="qp-jadwal" aria-hidden="true" />
      <div className="wrap grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.3fr_0.8fr_1fr_1.3fr]">
        <div>
          <p className="qp-wordmark">{tShell("masthead")}</p>
          <p className="mt-4 max-w-[34ch] font-journal text-[18px] leading-[1.5]">{t("subscribeLead")}</p>
          <Link href={"/#newsletter" as never} className="qp-link mt-3">
            {tShell("subscribe")}
          </Link>
        </div>
        <nav aria-labelledby="footer-read">
          <h2 id="footer-read" className="qp-kicker">{t("readHeading")}</h2>
          <ul className="mt-2 grid">
            {NAV_ITEMS.map((i) => (
              <li key={i.key}>
                <Link href={i.href as never} className="qp-navlink">
                  {tn(i.key)}
                </Link>
              </li>
            ))}
            <li>
              <Link href={"/#newsletter" as never} className="qp-navlink">
                {t("newsletter")}
              </Link>
            </li>
          </ul>
        </nav>
        <div>
          <h2 className="qp-kicker">{t("preparingHeading")}</h2>
          <ul className="mt-3 grid gap-1 text-[14px] text-muted">
            {preparing.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          <p className="mt-3 max-w-[30ch] text-[13px] leading-[1.5] text-muted">{t("preparingNote")}</p>
        </div>
        <div className="text-[13px] leading-[1.7] text-muted">
          <h2 className="qp-kicker">{t("attributions")}</h2>
          <p className="mt-3">{t("quranLine")}</p>
          <p className="mt-3">{t("fontsLine")}</p>
          <p className="mt-6">
            © {new Date().getFullYear()} Quranic Principles. {t("rights")}
          </p>
        </div>
      </div>
    </footer>
  );
}
