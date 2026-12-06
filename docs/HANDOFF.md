> **Superseded for current work** by `docs/qp-0203/HANDOFF.md` (6 Dec 2026). This file records QP-0201A. Its mentions of PR #8 are history: do not merge or rebase onto #8 or #11.

# HANDOFF — QP-0201A

Branch `design/qp-0201a-visual-foundation` from `origin/main@335fc24`.
Worktree: `~/HQ/20_Businesses/QP/worktrees/qp-0201a-visual-foundation`.
Status (updated 5 Dec 2026, after QP-0201B): **merged to `main` as PR #7
(`76c40c1`) by the owner and therefore deployed to production by Vercel's Git
integration.** The lab routes are live but noindex and unlinked. No database
change. Codex's review and the fixes for it: `docs/reviews/`.

Status labels: **[V]** verified this session with a command or tool · **[R]**
founder-reported / vault-reported, not re-checked · **[P]** proposed · **[U]** untested.

## 1. Verified state at handoff

| Area | State |
|---|---|
| Repo [V] | `main@335fc24` at the start of this task (now `76c40c1` with PR #7); Next 15.5.23, React 19, Tailwind 4, next-intl (en/ar/bn), node:test suites |
| Production [V] | Was a **CLI** deploy (16 Aug 2026) from unpushed branch `agent/journal-launch`. Since the PR #7 merge (5 Dec, 19:01 UTC) it serves `main`, which dropped the journal article; PR #8 restores `agent/journal-launch` to `main` |
| Dev/preview [V] | `quranicprinciples-src` built from `main` on 15 Aug 2026 |
| Supabase [V] | Project `glxrdxvolumjfjrmldgm` **INACTIVE (paused)**; advisors unavailable; local migrations exist, remote state unknown ([R]: never applied) |
| Dependencies [V] | `npm audit --omit=dev`: next critical (several advisory classes, including RCE and cache poisoning; see QP-0201B S-01); postcss, sharp, source-map-js high |
| Resource Hub [V] | 161 root items, 147 root ZIPs (matches sheet REG-02) |
| T3 Code [V] | MIT, active upstream; **not installed on this Mac — [U]** |

## 2. What this branch adds

Prototype routes (noindex, under `app/[locale]/lab/`, not linked from navigation):
- `/en/lab/foundation` — frame, dividers, Arabic typography, word card, editorial article, Hijri badge.
- `/en/lab/directions` — three visual directions side by side.

| Path | Purpose |
|---|---|
| `lib/ornament/geometry.ts` | Original khatam / star-and-cross geometry (pure functions) |
| `lib/hijri.ts` | Umm al-Qura calculated Hijri date with method label and caveat |
| `components/ornament/*` | `KhatamField` (MosaicPattern), `IslamicFrame`, `ManuscriptDivider`, `Rosette`, tones, dark-mode CSS |
| `components/knowledge/*` | `CalligraphyHeading`, `QuranicWordCard`, `HijriDateBadge`, `SourceNote` |
| `components/editorial/*` | `EditorialArticle`, `ArticleSection`, prose and drop-cap CSS |
| `tests/ornament/*` | 8 geometry/Hijri tests + 7 render/a11y/no-hex tests |
| `package.json` | `test:ornament` script |
| `AGENTS.md`, `DESIGN.md` | Portable agent rules; design direction and ornament rules |
| `docs/SYSTEM_ARCHITECTURE.md`, `RESOURCE_MAP.md`, `SECURITY_AND_PERMISSIONS.md`, `EXECUTION_BACKLOG.md`, `HANDOFF.md` | Architecture, evidence, security, backlog, this file |
| `docs/qp-0201a/screenshots/` | Desktop and 390 px mobile; light, dark, `/ar` RTL |
| `docs/qp-0201a/REGISTRY_UPDATE.md` | What was written to the Google Sheet |

No existing component, token, migration or route was modified. No āyah text is
authored: all verses come from `<Ayah>` → `lib/quran.ts` by reference.

## 3. Testing evidence

| Check | Result |
|---|---|
| `npx tsc --noEmit` | clean |
| `npm run test:unit` | 2/2 |
| `npm run test:cards` | 33/33 |
| journal tests | 18 + 2 |
| `npm run test:ornament` | 8/8 + 7/7 |
| `npm run build` | OK |
| Screenshots | CDP device emulation, 390 px mobile and 1440 px desktop |
| `npm run test:db` | **not run** — no DB change in this task |

Mock content on the lab pages is labelled on screen: the word **Al-Mīzān**
(الميزان), root و-ز-ن and an occurrence count of 23 are **unverified mock data**,
marked "Draft · not reviewed". The editorial essay is sample copy, not scholarship.

## 4. Bugs found (not fixed here — out of scope)

| ID | Bug | Where | Backlog |
|---|---|---|---|
| B-01 | English translation never renders: edition `eng-saheeh` returns 404 while the footer credits Saheeh International | `lib/quran.ts` config | QP-0201E |
| B-02 | Mobile horizontal overflow to 482 px at 390 px width, caused by the header Subscribe chip (every route). Separately, both homepages overflow to 1,704 px from a grid item that cannot shrink (QP-0201B, QP-B09) | `Header.tsx`, `app/[locale]/page.tsx` | QP-0201F |
| B-03 | `validate.mjs` CLI guard fails when the path contains a space | `content/journal/validate.mjs` | QP-0201B |
| B-04 | Verse number can orphan on its own line on mobile; join with a non-breaking space | `lib/quran.ts` | QP-0203B |
| B-05 | Contract colours fail contrast: signal on paper 3.69:1 for 11 px labels, gold on paper 2.35:1 for card source lines | contract | F-05 |
| B-06 | Uncommitted work in three checkouts inside a Drive-synced folder; worktree registrations point at stale paths | local git | QP-0201H |
| B-07 | `Qp-tree-archive` stores Arabic verse text and model-written English (violates rule 1) | archive | QP-0202D |

## 5. Deferred (deliberately not built)

Production chatbot, careers system, payments, autonomous publishing, Supabase
migrations, ScholarBiographyFrame / HistoricalTimeline / HistoricalMapBackground,
KnowledgeEntityCard with real data, any Next.js upgrade.

## 6. Founder decisions needed

| ID | Decision | Blocks |
|---|---|---|
| F-01 | Direction A / B / C (recommended: A for site, B for video and covers) | QP-0203A |
| F-02 | Approve the khatam motif; approve Instrument Serif for long-form body | QP-0203B |
| F-03 | English translation to display, and confirmation of its licence | QP-0201E |
| F-04 | What production should serve: push `agent/journal-launch` or redeploy from `main`; deploy from Git only from now on | QP-0201C |
| F-05 | Darken signal labels and gold source lines (contract change), or accept | QP-0203B |
| F-06 | Add Amiri regular for non-Quranic Arabic body (contract change) | QP-0203B |
| F-07 | Hijri convention: calculated Umm al-Qura with caveat, or a sighting source | QP-0203D |
| F-08 | When to resume Supabase; rotate keys on resume | QP-0202E |
| F-09 | Name the qualified religious reviewer (scope, turnaround) | QP-0202C, all interpretive content |
| F-10 | Whether to install and trial T3 Code as the control UI | Codex task 5 |

## 7. Next assignment — Codex (QP-0201B)

Work in a new worktree; do not edit this branch except to add tests.

```
git worktree add ../worktrees/qp-0201b-review -b review/qp-0201b-audit design/qp-0201a-visual-foundation
```

1. **Independent review of this branch.** Read `AGENTS.md`, `DESIGN-CONTRACT.md`,
   `DESIGN.md`. Check: no hex outside `app/tokens.css`; every ornament SVG
   `aria-hidden`; RTL mirroring on `/ar/lab/*`; no āyah text authored; mock data
   labelled. Output `docs/reviews/QP-0201B-review.md` with file:line findings.
2. **Security pass** using the security-audit skill (OPS-18, read and scanned
   with SkillSpector OPS-19 before use). Scope: `app/`, `lib/`, `supabase/migrations/`.
   Confirm or refute S-01…S-08 in `docs/SECURITY_AND_PERMISSIONS.md`.
3. **Playwright regression** (OPS-05): screenshots of `/`, `/en/journal`,
   `/en/lab/foundation`, `/en/lab/directions` at 390 and 1440 px, light and dark,
   en and ar; an overflow assertion (`scrollWidth <= clientWidth`); an axe scan.
   Add as `npm run test:visual`, not wired into CI yet.
4. **Next.js upgrade PR (QP-0201D)** on its own branch after 1–3: upgrade to the
   patched release, rerun every suite and the visual baseline, and report any
   breaking changes. Draft PR only — no merge, no deploy.
5. **T3 Code local test** only if F-10 = yes: install from the official release,
   open this repo read-only, record version, licence, what it can do with Codex
   and Claude Code, and any network calls. Add a TEST row to the Tool Test Log.

Done means: review file, findings filed, test scripts committed on the review
branch, draft PR for the upgrade, `_BUILD-LOG.md` START/DONE entries.

## 8. Next assignment — Claude Cowork (QP-0201G and research)

Documents and registry only; no code, no account changes.

1. **Registry evidence.** In `QP_Resources_Tools_List`, copy the evidence and
   verdict from `docs/RESOURCE_MAP.md` into each Resource Playbook row. Mark
   ART-05 as a duplicate of ART-12. Change nothing to "verified" without evidence.
2. **Rights check** for the papercut-explainer (VID-22) SFX and music beds: find
   the source and licence of each file, and record "usable / not usable /
   unknown". Unknown means not usable.
3. **Drive structure proposal** for the Resource Hub (147 ZIPs at root): a folder
   plan by category, with no files moved until the founder approves.
4. **Reviewer candidates** (for F-09): a list of 3–5 qualified people or
   institutions with public credentials and contact routes. No outreach.
5. **Translation licence options** (for F-03): for Saheeh International, Umm
   Muhammad and two alternatives, the licence terms for web display and for
   commercial products.

Done means: sheet rows updated with links, one Google Doc per item 2–5, and a
summary row in Dated Rollout.

## 9. Deliverables map (QP-0201A §13)

| # | Deliverable | Where |
|---|---|---|
| 1 | Assessment | §1 here; `docs/SYSTEM_ARCHITECTURE.md` §1–2 |
| 2 | Resource shortlist | `docs/RESOURCE_MAP.md` |
| 3 | Risks | `docs/SECURITY_AND_PERMISSIONS.md` §1; §4 here |
| 4 | Three directions | `DESIGN.md` §2; `/en/lab/directions` |
| 5 | Prototype | `/en/lab/foundation`; §2 here |
| 6 | Screenshots | `docs/qp-0201a/screenshots/` |
| 7 | Supabase architecture | `docs/SYSTEM_ARCHITECTURE.md` §4 (schemas, ERD, authorization matrix) |
| 8 | Multi-agent workflow | `AGENTS.md` §3–5 (roles, worktrees, locks, done) |
| 9 | Backlog | `docs/EXECUTION_BACKLOG.md` |
| 10 | Docs and records | this set; `docs/qp-0201a/REGISTRY_UPDATE.md`; vault `_BUILD-LOG.md` |
| 11 | Codex assignment | §7 |
| 12 | Cowork assignment | §8 |
| 13 | Founder decisions | §6 |
