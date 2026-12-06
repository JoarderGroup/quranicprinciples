# QP-0203 M3b–M8: what was built

Branch `feature/qp-0203-m3b-m8`, stacked on #15. Everything here is a
template or a labelled preview. No religious content was written, translated
or generated.

| Milestone | Where | What | Honest limits |
|---|---|---|---|
| M3b | `/[locale]/p/al-mizan` | Principle template from `lib/knowledge/principles.ts`, id `c:mizan` from the archived graph. Āyāt 55:7–9 and 57:25 by reference; archive concepts shown as *proposed, not reviewed* | Linguistic note, scholars' views and applications are empty states. `noindex` until the record is `reviewed` |
| M3b | `/[locale]/p/al-mizan/sample` | The old feature essay, behind a "sample, not reviewed" banner, `noindex` | B-05 contrast (below) |
| M4 | `/[locale]/lab/arabic` | `ArabicHeading` (principle, sūrah, section, biography, vocabulary, chapter) in shipped fonts; `ManuscriptFrame`, `MosaicFrame`, `MashrabiyaBorder` (new `mashrabiyaTile` geometry, tested) | Amiri, AlYamama and Qalam are listed as candidates, **not loaded**. Frozen type unchanged |
| M5 | `/[locale]/words` | Search by Arabic (diacritics and letter variants folded) or transliteration (accents folded); root filter built from records | One record (mīzān). Count of 23 not shown or verified. No bulk population |
| M6 | all new pages | axe colour-contrast in light and dark at 390 and 1440 px, en/ar/bn; overflow at 320–1440 px | See results |
| M7 | `/[locale]/lab/biography` | Biography template, six categories, Hijri/CE dates, sources block; synthetic example only | Lab route, 404 on production. No image slot |
| M8 | `/ar`, `/bn` | 258 ar + 258 bn interface strings | Machine-drafted, **awaiting native review** (`messages/review-status.json`). Masthead stays English. Articles keep `lang="en"` |

## Verification (6 Dec 2026)

- `tsc` clean; journal 35 + 65, cards 35, unit 9, ornament 12 + 9 passing; `build:test` ok; Playwright 109 passed, 51 skipped (mobile/desktop-only cases).
- Matrix (`tests/visual/qp0203-matrix.mjs`): 252 page × width × locale × theme loads, all 200, **no horizontal overflow at 320, 360, 390, 768, 1024 or 1440 px**.
- Contrast: axe ran on 84 of the 252 loads (one per page × locale × theme × width pair it sampled); 78 passed. The 6 failures are all `/p/al-mizan/sample` in light mode: signal `#e0451f` on paper at 11–12 px, 3.68:1 (known **B-05**, frozen token, founder decision).
- Gold: new code uses `--gold` for rules and ornament only. Legacy `app/[locale]/issue/[n]` and `graph` (on `main`) still use `text-gold` for labels: recorded as **B-06**, not changed here.
- RTL: `/ar` has `lang="ar" dir="rtl"`; `/bn` `lang="bn"`; canonicals self-referential per locale; Journal articles exist only at `/en` (`/ar/journal/...` is 404, the switcher falls back to the Journal landing).
- Bangla conjuncts render in Hind Siliguri (screenshots).

Screenshots: `screenshots/m3b-m8/` (selection); the full 145-file matrix
and `report.json` are in the vault, `Assets QP/qp-0203-screens/`.

## Final independent review (QP-0202 §1)

One bounded Codex pass over this PR's diff. Fixed here: **16-01** (the public
sample no longer states the unverified root count, the "densest cluster"
claim or the ʿUmar incident; each is now a visible placeholder at the point
of use), **16-06** (English glosses marked `lang="en" dir="ltr"`; the lab's
root isolated with `<Bidi>`), **16-08** (contrast denominator corrected
above). **16-02** (B-05) is fixed in the separate accessibility PR, because it
changes a frozen design token. **16-03/16-04/16-05** (required before
automation) are addressed by the database work in QP-0202; **16-07** stays
open (related-articles needs a reviewed article→principle relation).

Not in this diff, still live on `main`: the issue cover and home "popular
reads" list a planned piece titled "ʿUmar in the market of Madīnah". It is a
title, not a claim, but it names an unsourced incident; flagged for the
editor.
