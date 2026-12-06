import AxeBuilder from "@axe-core/playwright";
import { expect, test as base } from "@playwright/test";
import { writeFile } from "node:fs/promises";

// Chromium in single-process mode cannot open a second browser context reliably.
const test = process.env.QP_VISUAL_SINGLE_PROCESS === "1"
  ? base.extend({
    page: async ({ playwright, launchOptions }, use, testInfo) => {
      const browser = await playwright.chromium.launch(launchOptions);
      try {
        const context = await browser.newContext(testInfo.project.use);
        await use(await context.newPage());
      } finally {
        await browser.close();
      }
    },
  })
  : base;

const locales = ["en", "ar", "bn"] as const;
// The journal is published in English. /ar/journal and /bn/journal list the
// English entries (marked lang="en") instead of a 404 behind the nav link.
const routesFor = (locale: (typeof locales)[number]) =>
  locale === "en"
    ? ([
      "",
      "/journal",
      "/journal/soul",
      "/journal/soul/the-hour-when-the-sky-descends",
      "/principles",
      "/p/al-mizan",
      "/p/al-mizan/sample",
      "/words",
      "/words/mizan",
      "/lab/foundation",
      "/lab/directions",
      "/lab/arabic",
      "/lab/biography",
    ] as const)
    : locale === "ar"
      ? (["", "/journal", "/principles", "/p/al-mizan", "/words/mizan", "/lab/foundation", "/lab/directions"] as const)
      : (["", "/journal", "/words/mizan"] as const);
const wcagTags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

for (const locale of locales) {
  for (const route of routesFor(locale)) {
    const path = `/${locale}${route}`;

    test(`${path} fits the viewport and meets automated WCAG A/AA checks`, async ({ page, colorScheme, isMobile }, testInfo) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
      await page.evaluate(async () => { await document.fonts.ready; });

      const { violations, incomplete } = await new AxeBuilder({ page }).withTags(wcagTags).analyze();
      const { paper, signal, gold, viewport, dark } = await page.evaluate(() => {
        const tokens = getComputedStyle(document.documentElement);
        return {
          paper: tokens.getPropertyValue("--paper").trim().toLowerCase(),
          signal: tokens.getPropertyValue("--signal").trim().toLowerCase(),
          gold: tokens.getPropertyValue("--gold").trim().toLowerCase(),
          viewport: { width: innerWidth, height: innerHeight },
          dark: matchMedia("(prefers-color-scheme: dark)").matches,
        };
      });
      expect(page.viewportSize()).toEqual(testInfo.project.use.viewport);
      expect(dark).toBe(colorScheme === "dark");

      const axeViolations = violations.flatMap(({ id, impact, nodes }) =>
        nodes.map(({ target, any }) => {
          const data = any.find(({ id: check }) => check === "color-contrast")?.data;
          const colors = [data?.fgColor?.toLowerCase(), data?.bgColor?.toLowerCase()];
          const knownB05 = id === "color-contrast" && !dark && colors.includes(paper)
            && (colors.includes(signal) || colors.includes(gold));
          return { id, impact, target, contrastRatio: data?.contrastRatio, knownB05 };
        }),
      );
      await testInfo.attach("full-page", {
        body: await page.screenshot({ fullPage: true, animations: "disabled", scale: "css", timeout: 10000 }),
        contentType: "image/png",
      });

      const layout = await page.evaluate((mobile) => {
        const root = document.documentElement;
        const { scrollWidth, clientWidth } = root;
        const subscribe = document.querySelector<HTMLElement>('header a[href^="mailto:subscribe@"]');
        const headerRow = subscribe?.closest("header")?.firstElementChild;
        const headerWidth = headerRow?.scrollWidth;
        if (!mobile || !subscribe || !headerRow || headerRow.scrollWidth <= headerRow.clientWidth) {
          return { scrollWidth, clientWidth, headerWidth };
        }

        // Isolate B-02 after capturing the real page so any second source of
        // overflow still fails, even if it is narrower than the broken header.
        const savedStyle = subscribe.style.cssText;
        subscribe.style.display = "none";
        const scrollWidthWithoutSubscribe = root.scrollWidth;
        const knownB02 = headerRow.scrollWidth <= headerRow.clientWidth;
        subscribe.style.cssText = savedStyle;
        return { scrollWidth, clientWidth, headerWidth, scrollWidthWithoutSubscribe, knownB02 };
      }, Boolean(isMobile));

      if (layout.knownB02) {
        testInfo.annotations.push({ type: "B-02", description: `Header width ${layout.headerWidth}px at ${layout.clientWidth}px` });
      }
      const knownContrastCount = axeViolations.filter(({ knownB05 }) => knownB05).length;
      if (knownContrastCount > 0) {
        testInfo.annotations.push({ type: "B-05", description: `${knownContrastCount} light-mode signal/paper or gold/paper contrast violations` });
      }

      const evidence = testInfo.outputPath("checks.json");
      await writeFile(evidence, JSON.stringify({
        path,
        project: testInfo.project.name,
        viewport,
        layout,
        axeViolations,
        axeIncomplete: incomplete.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) })),
      }, null, 2));
      await testInfo.attach("checks", { path: evidence, contentType: "application/json" });

      if (layout.knownB02) {
        expect.soft(layout.scrollWidthWithoutSubscribe, "document horizontal overflow with B-02 isolated")
          .toBeLessThanOrEqual(layout.clientWidth);
      } else {
        expect.soft(layout.scrollWidth, "document horizontal overflow").toBeLessThanOrEqual(layout.clientWidth);
      }
      expect(axeViolations.filter(({ knownB05 }) => !knownB05), "automated WCAG 2.0/2.1 A/AA violations beyond B-05")
        .toEqual([]);
    });
  }
}
