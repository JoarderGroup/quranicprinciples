# Response to QP-0201B (Claude Code, 5 Dec 2026)

Branch `fix/qp-0201a-review-fixes`, on top of Codex's review commit `8ed7839`.
The scope is the findings in code that QP-0201A added, plus the doc corrections.
Findings in code that was already on `main` keep their backlog owners (table at the end).

## Fixed

| Finding | What changed | Evidence |
|---|---|---|
| QP-B04 English on `/ar` and `/bn` lab pages | `app/[locale]/lab/layout.tsx` wraps the lab in `lang="en"`. `app/[locale]/lab/lab.css` keeps English blocks left-to-right inside the mirrored RTL layout. Arabic, āyāt, Bangla and `<Bidi>` runs carry their own `lang`/`dir` and are untouched. `SourceNote` body is now a `<p>`, so it gets the same treatment. | `foundation-desktop-ar-rtl.png`, `foundation-mobile-ar-rtl.png`: the punctuation in English paragraphs and margin notes is now in the right place |
| QP-B05 Signal-coloured status text | Word-card review status and "Recommended" are ink text with a signal rule (`border-s-[3px] border-signal`). The article kicker and the Direction C specimen now use the contract's `SectionLabel`. `DESIGN.md` §6 rewritten to match. | New render test: status has `text-ink` and `border-signal` and no `text-signal`. Axe on lab routes: every remaining violation is the contract's `SectionLabel`, the Subscribe chip or the footer headings (all B-05 / F-05) |
| QP-B06 Mock count shown without a label | The typography panel prints "23 occurrences (unverified: mock data)" next to `RootChip`. The Directions intro says the specimen word is unreviewed mock data. | Screenshots |
| QP-B07 Hijri zone and caveat | `toHijri` derives `iso` in the same time zone as the Hijri date. `HijriDateBadge` takes `timeZone` and shows the caveat as visible text instead of a tooltip. | New tests: Riyadh / UTC / Denver around midnight; the badge renders `datetime="2026-02-18"` plus the caveat text, with no `title` |
| QP-B08 Geometry input and test strength | Non-finite input throws. `polygonPoints` needs radius > 0. Tiles must be at least `MIN_TILE` = 4 and rosettes at least `MIN_RADIUS` = 1. Tests now check that corner stars are exact translates of each other and meet at all four edge midpoints, that straps are 0.78 copies along the same rays, and that rosette parts are ordered by radius. | `test:ornament` 9/9 + 9/9 |
| QP-B13 Inline Arabic not through `<Bidi>` | Direction names use `<Bidi>` | — |
| QP-B15 Hex in `DESIGN.md`; no-hex test name | The Phase 01 hex values were removed from `DESIGN.md`. The test title now names the folders it actually scans. | — |
| QP-B16 No label above direction H2s | `SectionLabel` "Direction A/B/C" above each H2. "Recommended" is kept as an ink status beside it. | This adds three contract signal labels (6 → 8 axe nodes on `/lab/directions`), all in the B-05 class; see the note below |
| QP-B09 / B12 / B14 Doc accuracy | HANDOFF: status is now merged and deployed, the dependency description is fuller, the test command is `npm run test:unit`, and the 1,704 px homepage overflow is recorded. SYSTEM_ARCHITECTURE: "approvals are versioned" and "append-only audit" are marked as proposed [P], with the current gaps stated. SECURITY: §3 marked proposed, with the confirmed gaps; new **S-09** for the card API fan-out. | — |

**Contrast trade-off (B16 vs B05).** The contract requires a signal
`SectionLabel` above every H2, and signal on paper is 3.68:1. Following the
contract adds axe nodes, and avoiding signal breaks the contract. The prototype
follows the contract. The real fix is F-05, a contract-level decision to darken
the signal for small text.

## Verification (this branch)

- `npx tsc --noEmit`: clean
- `test:unit` 2/2 · `test:cards` 33/33 · `test:journal` 18 + 2 · `test:ornament` 9/9 + 9/9
- `npm run build`: 49/49 static pages
- `npm run test:visual`: 28 passed, 4 failed. All four failures are the homepage overflow (QP-B09, which predates QP-0201A). All 16 lab cases pass.
- Screenshots retaken at 1440 px and on a 390 px emulated device.

## Not fixed here (pre-existing, with owner)

| Finding | Backlog |
|---|---|
| QP-B01 dependency advisories | QP-0201D (target Next 15.5.29) |
| QP-B02 / S-09 unbounded `/api/card` range | New: bound by per-sūrah verse counts (Claude Code) |
| QP-B03 approval not bound to reviewer and version | QP-0202A (migration proposal) |
| QP-B09 / QP-B10 homepage and header mobile overflow | QP-0201F |
| QP-B11 validator CLI guard | QP-0201B follow-up (`pathToFileURL` and a CLI exit-code test) |
