// QP-0202 local demo screenshots and axe scan of the database-backed pages and
// the editorial workspace. Not part of CI: needs the local Supabase stack with
// `npm run knowledge:demo`, and a server started with QP_KNOWLEDGE_DB=on and
// QP_WORKSPACE=on against it.
// Usage: OUT=<dir> BASE=http://localhost:3210 node tests/visual/qp0202-demo.mjs
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs";

const BASE = process.env.BASE ?? "http://localhost:3210";
const OUT = process.env.OUT;
if (!OUT) throw new Error("set OUT");
fs.mkdirSync(OUT, { recursive: true });

const viewports = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } };
const publicPages = ["/en/principles", "/en/p/al-mizan", "/en/p/synthetic-demo", "/en/words", "/en/words/synthetic-word", "/en/words/mizan", "/en/lab/biography"];
// Demo identities from scripts/knowledge/demo-editorial.sql (local test values).
const people = ["editor", "reviewer", "agent"];

const report = [];
const browser = await chromium.launch();

async function check(page, name, vp) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await page.screenshot({ path: `${OUT}/${vp}-${name}.png`, fullPage: true });
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  const violations = axe.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target.join(" ")).slice(0, 5) }));
  report.push({ vp, name, url: page.url(), overflow, violations });
}

for (const [vp, viewport] of Object.entries(viewports)) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  for (const p of publicPages) {
    const res = await page.goto(`${BASE}${p}`, { waitUntil: "networkidle" });
    if (res?.status() !== 200) report.push({ vp, name: p, status: res?.status() });
    await check(page, p.replace(/\//g, "_"), vp);
  }
  await page.goto(`${BASE}/en/workspace`, { waitUntil: "networkidle" });
  await check(page, "workspace-signin", vp);

  for (const who of people) {
    await page.goto(`${BASE}/en/workspace`, { waitUntil: "networkidle" });
    await page.fill('input[name="email"]', `demo-${who}@qp-demo.example.test`);
    await page.fill('input[name="password"]', `local-demo-${who}`);
    await page.click('button[type="submit"]');
    await page.waitForSelector("text=Signed in as");
    await check(page, `workspace-${who}`, vp);
    await page.click('button:has-text("Sign out")');
    await page.waitForSelector('input[name="email"]');
  }
  await ctx.close();
}

// A reviewer records a religious decision on the demo revision, bound to its
// hash (desktop only). Refusals for every role are in tests/database/rls-api.test.mjs.
{
  const ctx = await browser.newContext({ viewport: viewports.desktop });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/en/workspace`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo-reviewer@qp-demo.example.test");
  await page.fill('input[name="password"]', "local-demo-reviewer");
  await page.click('button[type="submit"]');
  await page.waitForSelector("text=Signed in as");
  await page.selectOption('select[name="decision"]', "religious_approved|religious_reviewer");
  await page.fill('textarea[name="note"]', "Synthetic demo decision.");
  await page.click('button:has-text("Record decision")');
  await page.waitForSelector('[role="status"], [role="alert"]');
  await check(page, "workspace-reviewer-after-decision", "desktop");
  await ctx.close();
}

await browser.close();
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
const bad = report.filter((r) => r.status || r.overflow > 0 || r.violations?.length);
console.log(`checked ${report.length}; problems ${bad.length}`);
for (const b of bad) console.log(JSON.stringify(b));
