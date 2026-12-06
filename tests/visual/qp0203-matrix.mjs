// QP-0203 screenshot matrix and M6 contrast scan. Not part of the CI suite.
// Usage: OUT=<dir> node tests/visual/qp0203-matrix.mjs   (server on :3202)
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs";
const BASE = process.env.BASE ?? "http://127.0.0.1:3202";
const OUT = process.env.OUT;
const widths = [320, 360, 390, 768, 1024, 1440];
const locales = ["en", "ar", "bn"];
const pages = process.env.PAGES ? process.env.PAGES.split(",") : ["/p/al-mizan", "/p/al-mizan/sample", "/words", "/words/mizan", "/lab/arabic", "/lab/biography", "/journal"];
const report = [];
const browser = await chromium.launch();
for (const scheme of ["light", "dark"]) {
  for (const w of widths) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, colorScheme: scheme });
    const page = await ctx.newPage();
    for (const loc of locales) for (const p of pages) {
      const url = `${BASE}/${loc}${p}`;
      const res = await page.goto(url, { waitUntil: "networkidle" });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      const name = `${scheme}-${w}-${loc}${p.replace(/\//g, "_")}.png`;
      if ([320, 390, 1440].includes(w) || p.startsWith("/p/al-mizan") && !p.endsWith("sample")) await page.screenshot({ path: `${OUT}/${name}`, fullPage: true });
      let contrast = null;
      if (w === 390 || w === 1440) {
        const r = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
        contrast = r.violations.flatMap((v) => v.nodes.map((n) => ({ target: n.target.join(" "), summary: n.failureSummary?.split("\n").slice(-1)[0] })));
      }
      report.push({ scheme, w, loc, p, status: res?.status(), overflow, contrast });
    }
    await ctx.close();
  }
}
await browser.close();
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
const bad = report.filter((r) => r.status !== 200 || r.overflow > 0 || (r.contrast && r.contrast.length));
console.log(`checked ${report.length}; problems ${bad.length}`);
for (const b of bad) console.log(b.scheme, b.w, b.loc, b.p, b.status, "overflow", b.overflow, JSON.stringify(b.contrast));
