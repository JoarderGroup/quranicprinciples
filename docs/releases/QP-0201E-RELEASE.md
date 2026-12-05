# QP-0201E release readiness (5 Dec 2026)

Claude Code. All evidence is from commands run on 5 Dec 2026. Nothing has
been merged or deployed. **Every merge to `main` is a production
operation and needs the founder's go-ahead.**

## 1. Production today

| Item | State |
|---|---|
| Live site | `main@76c40c1`, the PR #7 merge. Git-deployed at 19:01Z to `quranicprinciples` and at 19:02Z to `quranicprinciples-src` |
| GitHub → Vercel | **Broken since about 19:03Z.** All 8 builds since then, on #8–#11, fail with "Cannot deploy from a private GitHub organization repository on the Hobby plan". The repo is `JoarderGroup/quranicprinciples`, private, org-owned. Its settings changed at 19:03:21Z. **The next merge to `main` will very likely not deploy.** This is inferred from the preview failures; no production deploy was attempted. |
| Live bugs | English translation never renders (B-01). The journal article `/en/journal/soul/the-hour-when-the-sky-descends` is a 404. Demo journal entries are listed publicly. `/lab/*` is public with noindex. Next 15.5.23 has critical advisories. |

## 2. Pull requests

| PR | Purpose | Head | Files | Status | Production effect |
|---|---|---|---|---|---|
| [#7](https://github.com/JoarderGroup/quranicprinciples/pull/7) | QP-0201A lab prototype, docs | `3a32715` | 36 | **Merged** 19:00Z, live | — |
| [#8](https://github.com/JoarderGroup/quranicprinciples/pull/8) | Journal launch: real article, demo entries removed, Cinzel/EB Garamond, theme toggle, new Header and home | `a20f73d` | 23 | Open, not draft, no review | Fixes the live 404 and the mobile overflow (B09/B10). **Edits the frozen `DESIGN-CONTRACT.md` and `tokens.css`** (F-04). `/ar` and `/bn/journal` become 404, which is intended: they have no entries and no links point to them. |
| [#9](https://github.com/JoarderGroup/quranicprinciples/pull/9) | Codex review and fixes, Playwright/axe suite, **lab gate** (new today) | `33f8345` | 34 | Draft | Lab returns 404 on production unless `QP_LAB_PUBLIC=1` (F-11). Adds devDependencies only. |
| [#10](https://github.com/JoarderGroup/quranicprinciples/pull/10) | `/api/card` range cap of 10, checked against the 114 verse counts (S-09) | `3149c55` | 5 | Draft | Invalid ranges return 400 with no upstream calls |
| [#11](https://github.com/JoarderGroup/quranicprinciples/pull/11) | English from AlQuran Cloud `en.sahih`; Arabic mirror fallback; timeouts, retries, typed errors | `23d5609` | 8 | Draft, stacked on #10, **blocked on F-03** | English appears on the home page and on cards. Pages showing English regenerate daily (ISR). |
| [#12](https://github.com/JoarderGroup/quranicprinciples/pull/12) | Next 15.5.29; postcss, sharp, source-map-js and fast-uri patched (B01) | `00010c7` | 2 | Draft | `npm audit`: 0 vulnerabilities |

No review approvals exist on any PR. GitHub's Vercel checks fail on #8–#12
for the plan reason in §1, not because of the code.

**Overlaps.** #8, #10 and #11 share no files. #9 and #12 both edit
`package.json` and `package-lock.json`; git merges them without conflict and
`npm ci` succeeds.

## 3. Integration result

Branch `integration/qp-0201e` = `main` + #8 + #9 (`f1b6efc`; `33f8345` adds docs only) + #11 (with #10)
+ #12. Head `4bc7041`. Pushed; not for merging.

| Check | `main` | Integration |
|---|---|---|
| `npm ci` | — | OK |
| `npm audit` (all dependencies) | 1 critical, 3 high | **0** |
| `tsc --noEmit` | clean | clean |
| `test:unit` | 2/2 | 17/17 |
| `test:cards` | 33/33 | 41/41 |
| `test:journal` | 18 + 2 | 18 + 2 |
| `test:ornament` | 8 + 7 | 11 + 9 |
| `npm run build` | 49 pages | 30 pages (#8 removed the demo journal entries) |
| `test:visual` (390 / 1440 px, light and dark, en and ar, overflow and axe) | 4 failing (home overflow) | **28/28.** The only axe findings left are the known B-05 contrast issues, annotated |

The first integration run failed 4 `/ar/journal` cases. #8 makes that route
a 404, so #9's visual test now audits `/journal` in English only (`d695131`).

**Live checks of #11** against the real sources with `next start`:
- 112:1–4, 55:7–9, 2:255, 114:1–6, 18:1–10 and 103:1–3 return 200.
- Out-of-range requests return 400.
- 20 concurrent requests for 36:1–5 all return 200.
- With `VERCEL_ENV=production`, `/en/lab/foundation` and `/ar/lab/directions` return 404.

## 4. API abuse assessment (`/api/card`)

The range cap alone does not prevent denial of service. Today:

| Control | State |
|---|---|
| Input bound | Range of at most 10, valid sūrah and āyah numbers, `surahName` of at most 80 characters. Invalid input returns 400 with zero upstream calls. |
| Upstream cost per request | Usually 1 English call plus N Arabic calls, so at most 11. Worst case, with jsDelivr failing and every retry used: 10 × 3 mirrors × 2 attempts + 2 = 62. |
| Concurrency | At most 4 upstream requests at once per range. Identical in-flight requests share one call within an instance. |
| Timeouts | 5 s per attempt. **There is no total deadline**: a slow Arabic āyah can take up to 30 s across its mirrors. Vercel's function limit cuts this off first and returns the platform's 504. |
| Caching | Next data cache keeps English for 1 day and Arabic for 7 days, so repeated references cost no upstream calls. |
| Rate limiting | **None.** Options:<br>(a) a Vercel Firewall rate-limit rule on `/api/card`; check what the plan allows;<br>(b) middleware with a store such as Upstash, a new service that needs approval;<br>(c) accept the risk for now, since the endpoint has no current consumer: no page calls it, because card export runs in the browser. |

Recommendation: (c) now. Add (a) when the plan allows. Add a total deadline
of about 8 s to `getEditionRange` in a follow-up.

## 5. Merge order (each step only on the founder's word)

0. **Fix the deploy path first (F-12)** or merges will not reach production.
   The options are:
   - make the repo public;
   - upgrade Vercel to Pro (paid);
   - move the repo to a personal account (an account change);
   - deploy by CLI (not reproducible from Git; avoid).
1. **#12 dependencies.** Security only, no behaviour change.
2. **#8 journal launch** (needs F-04, because it changes the contract). Fixes the live 404 and the overflow.
3. **#9 review fixes and lab gate.** Set `QP_LAB_PUBLIC=1` in Vercel first if the lab should stay visible (F-11).
4. **#10 range cap.**
5. **#11 translation** (needs F-03). Retarget it to `main` after #10 merges.

After each merge, check:
- the Vercel deployment status of the merge commit;
- the smoke tests in §6;
- for #11, also `curl /api/card?surahName=Ar-Rahman&surah=55&from=7&to=9`, which should return 200 with `attribution`.

## 6. Smoke tests (production URL)

| URL | Expect |
|---|---|
| `/en`, `/ar`, `/bn` | 200; the āyah of the day shows Arabic, plus English on `/en` after #11 |
| `/en/journal` | 200; no demo entries (after #8) |
| `/en/journal/soul/the-hour-when-the-sky-descends` | 200 (after #8) |
| `/en/p/al-mizan` | 200 |
| `/en/lab/foundation` | 404, or 200 if `QP_LAB_PUBLIC=1` (after #9) |
| `/api/card?surahName=T&surah=2&from=1&to=11` | 400 (after #10) |
| `/api/card?surahName=T&surah=55&from=7&to=9` | 200 (after #11) |
| Mobile 390 px | no horizontal scroll on `/en` or `/en/journal` |

## 7. Rollback

- **Known-good commit:** `76c40c1`, the current production.
- **Fastest:** Vercel → project → Deployments → the `76c40c1` production deployment → Instant Rollback. Do this for both projects. It needs no Git change. On Hobby, Instant Rollback only reaches the immediately previous production deployment, so judge each merge before making the next one.
- **Git:** `git revert -m 1 <merge-commit>`, then a PR and a merge. This only takes effect once Git deploys work again (F-12).
- Supabase is not involved: no migration is in any of these PRs.

## 8. Founder decisions needed

| ID | Decision | Blocks |
|---|---|---|
| **F-12** (new) | How production deploys: public repo, Vercel Pro (paid), personal-account repo, or CLI | Every merge |
| F-03 | Translation route: non-commercial with credit / Quran Foundation / publisher permission / other. See `docs/quran/TRANSLATION_SOURCE.md` §5 | #11 |
| F-04 | Accept #8's contract changes (Cinzel, EB Garamond, theme toggle) and deploy from Git only | #8 |
| **F-11** (new) | Lab visible on production (`QP_LAB_PUBLIC=1`) or hidden | #9 |
| F-05 | Darken the signal and gold small text (B-05 contrast) | QP-0203 |
| F-01, F-02, F-06 | Visual direction, khatam motif, Amiri for body Arabic | QP-0203 |
| — | Rate limiting option (§4) | — |

## 9. Remaining known issues

- B-05 contrast: signal 3.68:1 and gold 2.35:1 on paper, set by the contract (F-05).
- No total deadline on Quran fetches (§4).
- B11: the `validate.mjs` CLI guard fails when the path contains a space.
- Card image export (`lib/cards/capture.ts`) has no page yet, so mobile download is untested in a real browser. Its logic has 7 unit tests.
- `npm run lint` is not configured: `next lint` prompts for setup.
- B03: approvals are not bound to a reviewer or version (QP-0202A); no database change was made here.
- Supabase project `glxrdxvolumjfjrmldgm` is still paused (F-08).
