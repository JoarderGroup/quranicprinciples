# QP-0201B — independent review of QP-0201A (Codex)

You are Codex, the independent reviewer for Quranic Principles. You are working
in an isolated worktree on branch `review/qp-0201b-audit`, which starts at the
QP-0201A commit `3a32715` (draft PR JoarderGroup/quranicprinciples#7).
Claude Code wrote that commit; you did not. Review it skeptically.

## Read first
`AGENTS.md`, `DESIGN-CONTRACT.md`, `DESIGN.md`, `docs/HANDOFF.md`,
`docs/SECURITY_AND_PERMISSIONS.md`, `docs/SYSTEM_ARCHITECTURE.md`.
See what QP-0201A changed with `git show --stat 3a32715` and `git diff 335fc24 3a32715`.

## Hard limits
- Do **not** edit any file that QP-0201A added or changed, and do not edit any
  existing app code. You may only add: `docs/reviews/QP-0201B-review.md`,
  `playwright.config.ts`, files under `tests/visual/`, `.gitignore` entries
  for test output, and a `test:visual` script in `package.json`.
  (`@playwright/test` and `@axe-core/playwright` are already installed as
  devDependencies; Chromium v1255 is cached.)
- No git commit, push, branch or worktree commands. Leave changes in the
  working tree; Claude Code will commit them after reading your report.
- No deploys, no Supabase or Vercel calls, no account changes, no secrets.
  Never print environment values.
- Never author Quranic text, translations or religious claims. If you need
  to quote an āyah reference, give only surah:ayah.
- Report honestly: say what you ran, paste the key output, and mark anything
  you could not run as NOT RUN with the reason.

## Tasks

1. **Code review of QP-0201A.** Check at least:
   - no hex colours outside `app/tokens.css` (contract rule);
   - every ornament SVG is `aria-hidden`, dividers expose only `role="separator"`;
   - RTL: logical properties, correct mirroring on `/ar/lab/*`;
   - no āyah text authored anywhere (all via `<Ayah>` / `lib/quran.ts`);
   - mock data is clearly labelled on screen;
   - correctness of `lib/ornament/geometry.ts` and `lib/hijri.ts` (edge cases,
     time zones, invalid input) and whether their tests actually prove anything;
   - React/Next issues: `useId` use, server vs client components, metadata/noindex
     on the lab routes, anything that could leak lab pages into sitemap or nav;
   - accuracy of the docs: any claim in HANDOFF / SECURITY / SYSTEM_ARCHITECTURE
     that the code or repo contradicts.
   Every finding needs `file:line`, severity (blocker / should-fix / nit), and why.

2. **Security pass** over `app/`, `lib/`, `components/`, `content/`,
   `supabase/migrations/`, `next.config.*`, `middleware.*`. Confirm or refute
   each of S-01…S-08 in `docs/SECURITY_AND_PERMISSIONS.md` with evidence
   (run `npm audit --omit=dev` yourself). Look also for: secrets in the repo,
   unsafe `dangerouslySetInnerHTML`, open redirects, SSRF via fetch URLs built
   from params, RLS gaps or `security definer` functions without `search_path`,
   overly broad grants. The Cloudflare security-audit skill (OPS-18) is not
   available locally, so do this as a manual pass and say so.

3. **Playwright regression + accessibility suite.**
   - `playwright.config.ts` that runs `next start -p 3202` against an existing
     build (`npm run build` first) and uses the cached Chromium.
   - `tests/visual/` specs covering `/en`, `/en/journal`, `/en/lab/foundation`,
     `/en/lab/directions` and their `/ar` versions, at 390x844 (mobile) and
     1440x900, in light and dark colour schemes.
   - For each: a horizontal-overflow assertion
     (`document.documentElement.scrollWidth <= clientWidth`) and an axe scan
     (WCAG 2 A/AA). Record results; known failures (the header overflow B-02,
     contrast B-05) should be marked with `test.fail()` or an annotation that
     names the bug ID, so the suite documents them rather than hiding them.
   - Full-page screenshots as test attachments (not committed baselines yet).
   - Add `"test:visual": "playwright test"` to package.json scripts.
   - Run it and include the summary in your review.

4. **Not in this run:** the Next.js upgrade (QP-0201D) and the T3 Code trial
   (needs founder approval F-10). List what you would do for QP-0201D in the
   review's last section, with the target version you'd pick and why.

## Output
`docs/reviews/QP-0201B-review.md` with sections: Summary verdict (approve /
approve with fixes / request changes), Findings (table), Security S-01…S-08
(confirmed / refuted / partly, with evidence), Visual + a11y results, Commands
run with outcomes, NOT RUN items, Recommended next steps.

Your final message: a 10-line summary of the verdict and the top findings.
