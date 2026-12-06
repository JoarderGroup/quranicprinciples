# QP-0203 handoff: website implementation

**Goal:** visible improvements to the live site, built on what already
exists. Do not write another architecture document, do not rebuild the
Next.js app, and do not add a chatbot, careers or commerce.

## Start here

```bash
cd ~/HQ/20_Businesses/QP/Quranic-Principles
git fetch origin
git worktree add ../worktrees/qp-0203 feature/qp-0203-website
cd ../worktrees/qp-0203 && npm ci
```

Branch `feature/qp-0203-website` starts from `integration/qp-0201e`. That is
`main` plus #8, #9, #11 (with #10) and #12, because #8 rewrites the Header
and the home page, and those are the files this work changes. **Rebase onto
`main` after those PRs merge.** Open the PR against `main` only after that.

Read first: `AGENTS.md`, `DESIGN-CONTRACT.md` (frozen; #8 amends it),
`DESIGN.md` and `docs/releases/QP-0201E-RELEASE.md` §8.

## Rules that still apply

- Āyah text only through `<Ayah>` or `fetchAyahContent` → `lib/quran.ts`. Never typed, generated or pasted.
- Hex values only in `app/tokens.css`. Arabic inside Latin text goes through `<Bidi>`.
- No depictions of prophets, angels or companions. No AI-drawn Arabic calligraphy: use real type (Amiri Quran, per the contract) and the original khatam geometry in `lib/ornament/`.
- Biography content needs sources. Interpretive text needs the reviewer (F-09). Templates can ship with labelled sample content.
- Log START and DONE in the vault `_BUILD-LOG.md`.

## Status (6 Dec 2026)

- M1 merged to `main` (PR #14) and live.
- M2, M3 and the start of M5: draft PR from `feature/qp-0203-m2m3`; see `M2M3.md`.
- Next: M3b (`/p/al-mizan` in the Hāshiya layout), M8 (ar/bn strings), qp-mail endpoint.

## Milestones, in order

Each one ends with screenshots at 390 px and 1440 px, in light, dark, `/en`
and `/ar`, and with `npm run test:visual` green.

| # | What the visitor sees | Reuse | Files | Blocked by |
|---|---|---|---|---|
| M1 | **Home as a magazine.** Lead story, āyah of the day framed in `IslamicFrame`, a strip of journal entries, a vocabulary card, `ManuscriptDivider` between sections | `IslamicFrame`, `KhatamField`, `ManuscriptDivider`, `QuranicWordCard`, `SectionLabel`, `Ayah` | `app/[locale]/page.tsx` | F-01 direction (default to A if not decided; record it) |
| M2 | **Responsive navigation.** Menu drawer under 768 px, active section, skip link, focus ring; no overflow at 360 px | `Header`, `LocaleSwitcher`, `ThemeToggle` | `components/shell/Header.tsx` + new `MobileNav.tsx` | — |
| M3 | **Article reading.** Drop cap, measure ≤ 70ch, `SourceNote` side notes, reading progress, related entries | `EditorialArticle`, `editorial.css`, `SourceNote`, `JournalMarkdown` | `app/[locale]/journal/[series]/[slug]/page.tsx` | — |
| M4 | **Arabic calligraphy headings** for sūrah and section titles, in real type with a geometric frame | `CalligraphyHeading`, `Rosette` | home, `p/[slug]` | F-06 (Amiri body) for non-Quranic Arabic |
| M5 | **Quranic vocabulary cards** on `/[locale]/p/[slug]`: word, root, occurrences (unverified until reviewed), āyah reference | `QuranicWordCard`, `RootChip`, `Ayah` | `app/[locale]/p/[slug]/page.tsx` | Counts stay labelled "unverified" until F-09 |
| M6 | **Light/dark consistency.** Every ornament tone and card token checked in both themes | `components/ornament/tones.ts`, `tokens.css` | — | F-05 (contrast) |
| M7 | **Historical biography template.** Name, dates, `HijriDateBadge`, timeline, sources block; sample content labelled | `HijriDateBadge`, `SourceNote`, `EditorialArticle` | new `components/biography/BiographyTemplate.tsx`, `app/[locale]/lab/biography` until approved | F-07 Hijri convention |
| M8 | **Bangla ready.** `/bn` strings complete for shell and home; Bangla font in the contract | `messages/bn.json` | — | Bangla font is a contract change |

## Done means

- Live-looking pages, not documents. Before and after screenshots go in `docs/qp-0203/screenshots/`.
- `tsc`, `test:unit`, `test:cards`, `test:journal`, `test:ornament`, `build` and `test:visual` all pass. No new axe violations beyond B-05.
- A draft PR to `main` with the screenshots. No merge or deploy without the founder.
