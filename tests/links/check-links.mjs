#!/usr/bin/env node
/**
 * Internal link check: crawls the built site from each locale home, follows
 * every same-origin link (and fragment) it finds, and fails on any non-200
 * page or missing #fragment target. Lab pages are skipped on purpose.
 *
 * Usage: BASE=http://127.0.0.1:3304 node tests/links/check-links.mjs
 */
const BASE = process.env.BASE ?? "http://127.0.0.1:3202";
const start = ["/en", "/ar", "/bn"];
const seen = new Map();
const queue = [...start];
const problems = [];
const pages = new Map();

const linksIn = (html) => [...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));
const idsIn = (html) => new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));

while (queue.length) {
  const path = queue.shift();
  if (seen.has(path)) continue;
  const res = await fetch(BASE + path, { redirect: "manual" });
  seen.set(path, res.status);
  if (res.status !== 200) {
    problems.push(`${res.status} ${path}`);
    continue;
  }
  const html = await res.text();
  pages.set(path, { html, ids: idsIn(html) });
  for (const href of linksIn(html)) {
    if (/^(https?:|mailto:)/.test(href)) continue;
    const [p, frag] = href.split("#");
    const target = p === "" ? path : p;
    if (frag) pages.get(path).frags = [...(pages.get(path).frags ?? []), [target, frag]];
    if (!target.startsWith("/") || /\/lab\//.test(target)) continue;
    if (!seen.has(target)) queue.push(target);
  }
}
for (const [path, page] of pages) {
  for (const [target, frag] of page.frags ?? []) {
    const t = pages.get(target);
    if (t && !t.ids.has(decodeURIComponent(frag))) problems.push(`missing #${frag} on ${target} (linked from ${path})`);
  }
}
console.log(`checked ${seen.size} pages`);
for (const [p, s] of seen) console.log(`${s} ${p}`);
if (problems.length) {
  console.error("\nproblems:\n" + problems.join("\n"));
  process.exit(1);
}
