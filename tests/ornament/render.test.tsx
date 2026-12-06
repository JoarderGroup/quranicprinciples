import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import IslamicFrame from "@/components/ornament/IslamicFrame";
import KhatamField from "@/components/ornament/KhatamField";
import ManuscriptDivider from "@/components/ornament/ManuscriptDivider";
import CalligraphyHeading from "@/components/knowledge/CalligraphyHeading";
import QuranicWordCard from "@/components/knowledge/QuranicWordCard";
import SourceNote from "@/components/knowledge/SourceNote";
import HijriDateBadge from "@/components/knowledge/HijriDateBadge";

const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);

test("decorative SVG is hidden from assistive tech", () => {
  const out = html(createElement(IslamicFrame, null, "content"));
  const svgs = out.match(/<svg[^>]*>/g) ?? [];
  assert.ok(svgs.length >= 5, "field + four corner rosettes");
  for (const tag of svgs) assert.match(tag, /aria-hidden="true"/);
  assert.match(out, /content/);
});

test("two pattern fields on one page get distinct ids", () => {
  const out = html(createElement("div", null, createElement(KhatamField), createElement(KhatamField)));
  const ids = [...out.matchAll(/<pattern id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(ids.length, 2);
  assert.notEqual(ids[0], ids[1]);
});

test("divider is announced as a separator", () => {
  assert.match(html(createElement(ManuscriptDivider)), /role="separator"/);
});

test("Arabic heading is real text with lang and dir, not an image", () => {
  const out = html(createElement(CalligraphyHeading, { arabic: "الميزان", transliteration: "Al-Mīzān", gloss: "The Balance" }));
  assert.match(out, /<span lang="ar" dir="rtl"[^>]*>الميزان<\/span>/);
  assert.doesNotMatch(out, /<img|<svg/);
});

test("word card shows unverified counts and review state on its face", () => {
  const out = html(
    createElement(QuranicWordCard, {
      word: {
        arabic: "الميزان",
        transliteration: "Al-Mīzān",
        glossEn: "The Balance",
        root: "و-ز-ن",
        occurrences: { value: 23, verified: false, source: "mock data" },
        anchor: { surah: 55, ayah: 7 },
        reviewStatus: "draft",
      },
    }),
  );
  assert.match(out, /unverified: mock data/);
  assert.match(out, /Draft · not reviewed/);
  assert.match(out, /Sūrah 55, āyah 7/);
});

test("source notes always print their status", () => {
  const out = html(createElement(SourceNote, { label: "Anecdote", status: "needs-source", children: "x" }));
  assert.match(out, /Needs a source before publication/);
});

test("contract: no hex colours in the QP-0201A runtime modules (ornament, knowledge, editorial, lab routes, lib/ornament, lib/hijri; docs are out of scope)", () => {
  const root = path.resolve(import.meta.dirname, "../..");
  const dirs = ["components/ornament", "components/knowledge", "components/editorial", "lib/ornament", "app/[locale]/lab"];
  const files = dirs.flatMap((d) =>
    fs.readdirSync(path.join(root, d), { recursive: true, encoding: "utf8" })
      .filter((f) => /\.(tsx?|css)$/.test(f))
      .map((f) => path.join(root, d, f)),
  );
  files.push(path.join(root, "lib/hijri.ts"));
  assert.ok(files.length >= 12);
  for (const f of files) {
    const src = fs.readFileSync(f, "utf8").replace(/&#x[0-9a-f]+;/gi, "");
    assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b(?![\w-])/, path.relative(root, f));
  }
});

test("review status is ink text with a signal rule, never signal-coloured small text (B-05)", () => {
  const out = html(
    createElement(QuranicWordCard, {
      word: {
        arabic: "ميزان",
        transliteration: "mīzān",
        glossEn: "balance",
        root: "و-ز-ن",
        anchor: { surah: 55, ayah: 7 },
        reviewStatus: "draft",
      },
    }),
  );
  const status = out.match(/<span[^>]*>Draft · not reviewed<\/span>/)?.[0] ?? "";
  assert.match(status, /text-ink/);
  assert.match(status, /border-signal/);
  assert.doesNotMatch(status, /text-signal/);
});

test("Hijri badge shows its caveat as text and dates <time> in the same zone", () => {
  const out = html(
    createElement(HijriDateBadge, { date: new Date("2026-02-17T22:00:00Z"), timeZone: "Asia/Riyadh" }),
  );
  assert.match(out, /datetime="2026-02-18"/i);
  assert.match(out, /1 Ramadan 1447 AH/);
  assert.match(out, />Local moon sighting may differ by a day\.</);
  assert.doesNotMatch(out, /title=/);
});
