import fs from "node:fs";
import { expect, test } from "@playwright/test";

/*
 * QP-0203 M2–M3 behaviour checks. They run once (desktop-light project) and
 * set their own viewport sizes, so the four colour/size projects do not
 * repeat them.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-light", "runs once, sizes set per test");
});

const WIDTHS = [320, 360, 390, 768, 1024, 1440];
const ROUTES = [
  "/en",
  "/ar",
  "/bn",
  "/en/journal",
  "/ar/journal",
  "/en/journal/soul/the-hour-when-the-sky-descends",
  "/en/principles",
  "/en/p/al-mizan",
  "/ar/p/al-mizan",
  "/en/p/al-mizan/sample",
  "/en/words",
  "/en/words/mizan",
  "/ar/words/mizan",
];

for (const width of WIDTHS) {
  test(`no horizontal overflow and header controls in view at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ROUTES) {
      await page.goto(route);
      await page.evaluate(async () => { await document.fonts.ready; });
      const m = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        const controls = [...document.querySelectorAll<HTMLElement>("header a, header button")]
          .filter((el) => el.offsetParent !== null && !el.closest("[hidden]"))
          .map((el) => el.getBoundingClientRect())
          .filter((r) => r.left < -1 || r.right > vw + 1).length;
        return { sw: document.documentElement.scrollWidth, vw, controls };
      });
      expect.soft(m.sw, `${route} overflow at ${width}px`).toBeLessThanOrEqual(m.vw);
      expect.soft(m.controls, `${route} header controls outside the viewport at ${width}px`).toBe(0);
    }
  });
}

test("long headlines and long Arabic still fit at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/en/journal/soul/the-hour-when-the-sky-descends");
  await page.evaluate(() => {
    document.querySelector("h1")!.textContent = "An Unusually Long Headline About Accountability, Measurement and Uncharacteristically Interdisciplinary Considerations";
    document.querySelector(".qp-crumbs li:last-child span")!.textContent = "A very long breadcrumb title that keeps going well past the edge of a narrow phone";
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.goto("/en/words/mizan");
  await page.evaluate(() => {
    // Test-only DOM text (a repeated word), never shown to readers.
    const el = document.querySelector('h1 [lang="ar"]');
    if (el) el.textContent = Array(8).fill("الميزان").join(" ");
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("mobile menu: keyboard open, focus kept inside, Escape closes and returns focus", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en/words/mizan");
  const button = page.locator("header button[aria-controls]");
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(button).toHaveAttribute("aria-expanded", "true");
  const drawer = page.locator(".qp-drawer");
  await expect(drawer).toBeVisible();
  await expect(drawer.locator('.qp-drawer-link[aria-current]')).toHaveText("Vocabulary");
  for (let i = 0; i < 12; i++) await page.keyboard.press("Tab");
  const inside = await page.evaluate(() => {
    const a = document.activeElement;
    return Boolean(a && (a.closest(".qp-drawer") || a.matches("header button[aria-controls]")));
  });
  expect(inside).toBe(true);
  await page.keyboard.press("Escape");
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(button).toBeFocused();
});

test("mobile menu closes when focus moves behind it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en");
  const button = page.locator("header button[aria-controls]");
  await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await page.locator('header button[aria-label^="Use"]').focus();
  await expect(button).toHaveAttribute("aria-expanded", "false");
});

test("desktop nav marks the current section; skip link reaches main", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/en/p/al-mizan");
  await expect(page.locator('header nav .qp-navlink[aria-current]')).toHaveText("Principles");
  await page.goto("/en/journal/soul/the-hour-when-the-sky-descends");
  await expect(page.locator('header nav .qp-navlink[aria-current]')).toHaveText("Journal");
  await page.keyboard.press("Tab");
  await expect(page.locator(".skip-link")).toBeFocused();
});

test("theme choice persists across pages", async ({ page }) => {
  await page.goto("/en");
  await page.locator('header button[aria-label^="Use"]').click();
  const chosen = await page.evaluate(() => localStorage.getItem("qp-theme"));
  expect(chosen === "light" || chosen === "dark").toBe(true);
  await page.goto("/en/words");
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe(chosen);
});

test("article: notes, markers and the standing line", async ({ page }) => {
  await page.goto("/en/journal/soul/the-hour-when-the-sky-descends");
  await expect(page.getByText("Quranic Principles is a magazine, not a madrasa.")).toBeVisible();
  const markers = await page.locator(".qp-noteref a").count();
  const notes = await page.locator(".qp-note").count();
  expect(markers).toBeGreaterThan(10);
  expect(markers).toBe(notes);
  // Every marker points at a note that exists, and every note links back.
  const broken = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLAnchorElement>(".qp-noteref a, .qp-note-back")]
      .filter((a) => !document.getElementById(a.hash.slice(1))).length,
  );
  expect(broken).toBe(0);
  // The byline names come from the signed record (here the synthetic test
  // keys of build:test), never from frontmatter.
  await expect(page.locator('[data-state="reviewed"]')).toHaveText("Test Publisher (synthetic)");
  await expect(page.locator('[data-state="religious-reviewed"]')).toHaveText("Test Religious Reviewer (synthetic)");
  // No English quotation from a Qur'an quote block is printed (F-03). The
  // held text is read from the source file at test time, never copied here.
  const md = fs.readFileSync("content/journal/published/the-hour-when-the-sky-descends.md", "utf8");
  const held = [...md.matchAll(/^> "([^"]{20,})" \*\*\(Qur'an /gm)].map((m) => m[1].slice(0, 40));
  expect(held.length).toBeGreaterThan(0);
  const text = await page.locator("#article-body").innerText();
  for (const h of held) expect(text).not.toContain(h);
});

test("article on a phone: notes are a disclosure that a marker opens", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en/journal/soul/the-hour-when-the-sky-descends");
  const first = page.locator(".qp-notes").first();
  await expect(first).not.toHaveAttribute("open", "");
  await page.locator(".qp-noteref a").first().click();
  await expect(first).toHaveAttribute("open", "");
  await expect(page.locator(".qp-note").first()).toBeVisible();
});

test("journal pages all carry the standing line", async ({ page }) => {
  for (const route of ["/en/journal", "/en/journal/soul", "/ar/journal"]) {
    await page.goto(route);
    await expect(page.getByText("Quranic Principles is a magazine, not a madrasa.")).toBeVisible();
  }
});

test("SEO: canonical, alternates, robots and structured data", async ({ page, request }) => {
  const meta = async (route: string) => {
    await page.goto(route);
    return page.evaluate(() => ({
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? null,
      robots: document.querySelector('meta[name="robots"]')?.getAttribute("content") ?? null,
      hreflang: [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map((l) => l.getAttribute("hreflang")),
      ogTitle: document.querySelector('meta[property="og:title"]')?.getAttribute("content") ?? null,
      ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent ?? "null")),
    }));
  };
  const article = await meta("/en/journal/soul/the-hour-when-the-sky-descends");
  expect(article.canonical).toMatch(/\/en\/journal\/soul\/the-hour-when-the-sky-descends$/);
  expect(article.robots).toContain("index");
  expect(article.robots).not.toContain("noindex");
  expect(article.hreflang).not.toContain("ar"); // English only: no Arabic alternate
  expect(article.ogTitle).toBeTruthy();
  expect(article.ld.flat().some((d: { "@type"?: string }) => d?.["@type"] === "Article")).toBe(true);

  for (const route of ["/en/p/al-mizan", "/en/p/al-mizan/sample", "/en/words/mizan", "/en/principles", "/en/words", "/en/issue/1", "/en/graph", "/ar/journal"]) {
    const m = await meta(route);
    expect(m.robots, `${route} must not be indexed`).toContain("noindex");
  }
  const home = await meta("/ar");
  expect(home.hreflang).toEqual(expect.arrayContaining(["en", "ar", "bn", "x-default"]));

  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/en/journal/soul/the-hour-when-the-sky-descends");
  for (const hidden of ["/lab/", "/p/", "/words", "/principles", "/issue/", "/graph", "/index/soul"]) {
    expect(sitemap, `sitemap must not list ${hidden}`).not.toContain(hidden);
  }
  const robots = await (await request.get("/robots.txt")).text();
  // The lab is gated by a server 404, not robots.txt, so crawlers can read noindex.
  expect(robots).not.toContain("/lab/");
  expect(robots).toContain("Disallow: /api/");
  expect(robots).toContain("Sitemap:");
});

test("principle journey: home → principle → āyāt → word → further learning", async ({ page }) => {
  await page.goto("/en");
  await page.getByRole("link", { name: "Read the principle" }).click();
  await expect(page).toHaveURL(/\/en\/p\/al-mizan$/);
  // The record is a draft: it says so, shows its āyāt by reference and
  // leaves interpretation empty instead of filling it.
  await expect(page.locator('[data-review="draft"]')).toBeVisible();
  await expect(page.getByText("does not yet state an established principle", { exact: false })).toBeVisible();
  await expect(page.getByText("No scholarly interpretation has been sourced and reviewed yet.", { exact: false })).toBeVisible();
  await expect(page.locator("#p-quran ~ .qp-ayah-quote")).toHaveCount(2);
  // The sample essay is behind its own, labelled, noindexed page.
  await expect(page.getByText("The grocer who reset his scale")).toHaveCount(0);
  await page.getByRole("link", { name: "Open the sample preview" }).click();
  await expect(page).toHaveURL(/\/en\/p\/al-mizan\/sample$/);
  await expect(page.locator('[data-sample="true"]')).toContainText("Sample preview. Not a reviewed principle.");
  expect(await page.locator('meta[name="robots"]').getAttribute("content")).toContain("noindex");
  await page.getByRole("link", { name: "Back to the principle record" }).click();
  await page.locator("aside a[href$='/words/mizan']").click();
  await expect(page).toHaveURL(/\/en\/words\/mizan$/);
  await expect(page.getByText(/Unverified:/)).toBeVisible();
  await expect(page.getByText("Awaiting a reviewed note.", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("No journal entry discusses this word yet.")).toBeVisible();
  await expect(page.locator("#w-further ~ ul a")).toHaveCount(2);
});

test("newsletter without qp-mail says it is not connected", async ({ page }) => {
  await page.goto("/en");
  await page.fill('input[name="email"]', "reader@example.com");
  await page.click("button.qp-cta[type=submit]");
  await expect(page.locator("#nl-status")).toHaveAttribute("data-tone", "note");
  await expect(page.locator('input[name="frequency"][value="weekly"]')).toBeChecked();
});
