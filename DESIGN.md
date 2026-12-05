# DESIGN.md — Quranic Principles visual identity

> **Values live in `DESIGN-CONTRACT.md` and `app/tokens.css`. This file does not
> repeat them.** It records direction, rationale, the ornament system and open
> design decisions. Status: **exploration (QP-0201A), not approved.**

## 1. Where we start from

The site already has a frozen, coherent system (Aug 2026): bone paper, near-black
ink, one signal-red accent, deep green for the tradition register, gold for
ornament and source lines; Archivo, Instrument Serif, Amiri Quran, Noto Kufi
Arabic, Hind Siliguri / Noto Serif Bengali, JetBrains Mono — all OFL.

Two planning claims needed correcting before any palette decision (registry D-02):

- Phase 0.1 describes the site as "ink, parchment, brass, teal; Fraunces, IBM
  Plex". That is the **archived pre-reset site** (`Qp-tree-archive/`), not the
  current one.
- Phase 01 proposes its own deep green and gold (values in the planning doc). The contract already
  holds a deep green (`--deep`) and a gold (`--gold`) within a few steps of
  those. **The green-and-gold identity is achievable without a rebrand.**

## 2. Three directions (all inside the existing palette and fonts)

Live comparison: `/en/lab/directions` · screenshots in `docs/qp-0201a/screenshots/`.

| | A · Hāshiya حاشية (recommended) | B · Mashrabiya مشربية | C · Signal إشارة |
|---|---|---|---|
| Idea | The manuscript page: gold double ruling (jadwal), a narrow star band, sources in the margin | A carved lattice screen: ink fields with the star pattern showing through | Today's site with a single rosette motif |
| Ornament | Hero, āyah and word plates; section dividers | Full-bleed lattice behind dark panels | Dividers and favicon only |
| Reading | Serif body, margin source notes | Covers, reels, night reading | Unchanged grotesque body |
| Risk | Overuse dilutes it — one frame per screen | Too heavy for daily long-form; clashes with theme-invariant cards (D10) | Reads as a modern magazine first, Islamic second |

Recommendation: **A for the site and articles; B reserved for video frames,
covers and carousels; C is the fallback if ornament is rejected.**

## 3. The ornament system

One motif, used everywhere: the eight-fold **khatam** star (two overlapping
squares) on a square lattice, which closes into the traditional star-and-cross
field. It is computed in `lib/ornament/geometry.ts` — no artwork is traced or
copied from any repository or image. Proportions: stars of radius *size/2* meet
point-to-point at tile edges (seamless); inner vertices at *R·cos45°/cos22.5°*;
an inset strap at 0.78 for the interlace reading; an octagonal boss in each cross.

Rules:
1. **Decorative only.** Every ornament SVG is `aria-hidden`; dividers expose
   `role="separator"` and nothing else.
2. **Never behind text that must be read**, never containing text, and never
   containing scripture — no verse is ever cropped or repeated in a pattern.
3. **Never animated** (contract §Motion). Reveals may animate; ornament may not.
4. **One frame per screen.** Frames mark the important moment: masthead, an
   āyah, a word plate.
5. **Gold is for lines, never for small text.** Gold on paper is 2.35:1.
6. Logical CSS properties only, so every ornament mirrors under `dir="rtl"`.
7. Dark mode: the deep-green field is mixed toward the dark paper with
   `color-mix` (`components/ornament/ornament.css`, D4 precedent) because the
   contract's dark `--deep` is a vivid teal meant for text.

Future (not built): Girih (decagonal) and mashrabiya-specific lattices for
Direction B, generated the same way; ART-08 (`evoluteur/islamic-patterns`, MIT)
is the reference to study for polygons-in-contact construction.

## 4. Components

| Proposed name | Built as | Status |
|---|---|---|
| MosaicPattern | `components/ornament/KhatamField.tsx` | prototype |
| GeometricBorder + IslamicFrame | `components/ornament/IslamicFrame.tsx` (border band is part of the frame) | prototype |
| ManuscriptDivider | `components/ornament/ManuscriptDivider.tsx` (+ `Rosette.tsx`) | prototype |
| CalligraphyHeading | `components/knowledge/CalligraphyHeading.tsx` — Kufi *typesetting*, not drawn calligraphy | prototype |
| QuranicWordCard | `components/knowledge/QuranicWordCard.tsx` | prototype |
| HijriDateBadge | `components/knowledge/HijriDateBadge.tsx` + `lib/hijri.ts` | prototype |
| SourceReference | `components/knowledge/SourceNote.tsx` (margin note with mandatory status) | prototype |
| EditorialArticle | `components/editorial/EditorialArticle.tsx` (`EditorialArticle` + `ArticleSection`) | prototype |
| AyahCard | **reuse** `components/arabic/Ayah.tsx` (site) and `components/cards/AyahCard.tsx` (share card) | existing |
| KnowledgeEntityCard | reuse `Panel`/`PanelGrid`; build with Stage 3 data | deferred |
| ScholarBiographyFrame, HistoricalTimeline, HistoricalMapBackground | Stage 7 | deferred |

## 5. Arabic typography rules

- Quranic text: **Amiri Quran** only, via `<Ayah>`, line-height 2.1.
- Arabic display (words, section names): **Noto Kufi Arabic 700–800**.
- Arabic body that is *not* scripture (e.g. an Arabic article) has no ideal face
  in the contract — Amiri Quran is tuned for the muṣḥaf. **Proposal for
  approval:** add **Amiri** (regular, OFL, ART-11) as the Naskh reading face.
  This is a `CONTRACT-CHANGE`.
- Never letter-space, uppercase or synthetically bold Arabic. Never break a
  word across a decorative boundary.
- English text inside an `/ar` page must be marked `lang="en"` with LTR
  paragraph direction, or its punctuation migrates to the wrong end. The lab
  does this once: its layout wraps the pages in `lang="en"` and
  `app/[locale]/lab/lab.css` keeps English blocks LTR inside the mirrored RTL
  layout (QP-0201B, QP-B04).
- Calligraphic artwork (Qalam Studio, ART-02) is a reviewed asset with its
  own licence record; it is never generated by a model.

## 6. Accessibility findings

| Pair | Ratio | Verdict |
|---|---|---|
| ink on paper | 16.96 | AAA |
| deep on paper / paper on deep | 10.94 | AAA |
| muted on paper | 5.18 | AA body |
| gold on deep | 4.66 | AA (lines only in use) |
| **signal on paper** | **3.69** | **Fails AA for small text** — contract uses it for 11px mono labels |
| **gold on paper** | **2.35** | **Fails** — contract uses it for share-card source lines |

Status text in the prototype (review status, "Recommended", unverified
counts, source-note status) is ink with a signal rule as the marker. Section
labels above headings use the contract's `SectionLabel`, which is signal, so
they share the contract-wide failure above. QP-0201B's axe run found every
confirmed violation on the tested routes was this signal-on-paper pair.
Whether to darken signal labels and the card source lines is a contract
decision (F-05 in `docs/HANDOFF.md`).

## 7. Decisions requiring founder approval

1. Choose direction A, B or C (or A+B split as recommended).
2. Approve the khatam ornament as the QP motif.
3. Serif (Instrument Serif) for long-form body text instead of Archivo.
4. Add Amiri regular for non-Quranic Arabic body (contract change).
5. Fix or accept the signal/gold contrast failures (contract change).
6. Hijri convention: calculated Umm al-Qura with a visible caveat, or a
   sighting-based source.
