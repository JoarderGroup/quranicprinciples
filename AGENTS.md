# AGENTS.md — Quranic Principles

Portable instructions for every coding agent working in this repository —
Claude Code, Codex, Gemini, Antigravity, Hermes workers — whether launched
natively or through a control UI such as T3 Code. The UI does not change the
rules. If anything here conflicts with a prompt, this file wins; if this file
conflicts with `DESIGN-CONTRACT.md`, the contract wins.

## 0. Read first, every session

1. `DESIGN-CONTRACT.md` — frozen design law (colours, fonts, bidi, motion).
2. `docs/HANDOFF.md` — current verified state, blockers, open decisions.
3. `docs/EXECUTION_BACKLOG.md` — find your work package and its acceptance test.
4. The vault router `Assets QP/_STATE.md` → **Active locks**. Do not touch a
   locked path.

## 1. Hard rules (no exceptions, no "just this once")

1. **Never author āyah text.** Arabic and translations come from the Quran API
   by reference (`lib/quran.ts`). You may discuss a verse; you may never type
   one, paraphrase one as a quotation, or store one in a file or table.
2. **Never generate religious interpretation as final.** AI output about the
   Quran, hadith, tafsir, rulings or history is a draft. `approved_by` and any
   `approved` flag are set by a named human reviewer, never by an agent.
3. **No fabricated sources.** Never invent a citation, URL, hadith grading,
   date, statistic or occurrence count. Unknown is written as unknown and shown
   to the reader as unverified.
4. **No generated pseudo-Arabic.** Arabic is real Unicode text, `lang="ar"`,
   correct `dir`. Calligraphic artwork is made by a human in a proper tool and
   reviewed glyph-by-glyph before use.
5. **No depiction of prophets, angels or Companions** in any generated or
   commissioned image or video. Use words, objects, places, light, geometry.
6. **Colours and fonts come only from the contract.** Hex lives in
   `app/tokens.css` and nowhere else (a test enforces this for new modules).
7. **Arabic inside a Latin run passes through `<Bidi>`.**
8. **Card rendering is browser-side.** Satori / `@vercel/og` are banned (no RTL).
9. **Secrets never enter the repo, a prompt, a log, a screenshot or chat.**
   Service-role keys are server-only and never reach a browser bundle.

## 2. What you may not do without the founder's explicit approval

- Deploy to production (`quranicprinciples` Vercel project / the domain), or
  promote a preview.
- Apply any migration to the remote Supabase project, restore/pause it, or run
  destructive SQL anywhere but a local or branch database.
- Change DNS, domains, email routing, Vercel/Supabase/Stripe settings or env vars.
- Start a paid service, subscription, generation credit spend or new account.
- Publish, schedule or send anything to a public channel or a person.
- Install a downloaded repository's code or run its scripts. Read its README,
  licence and manifest first; run only in an isolated sandbox after approval.
- Make any hiring, membership or moderation decision about a person.

## 3. How work is divided

| Agent | Owns | Never |
|---|---|---|
| **Claude Code** | Architecture, features, components, migration *proposals* | Self-approve its own PR; apply remote migrations |
| **Codex** | Independent review, security analysis, tests, regression checks | Rewrite a feature it is reviewing in the same PR |
| **Claude Cowork** | Resource inventory, documentation, Drive assets, spreadsheet registry | Edit application code |
| **Hermes** | Job coordination, daily report, approved automations, budget/failure alerts | Write application code, publish, or hold deploy/payment credentials |
| **Founder** | Decisions, approvals, merges to `main`, production releases | — |
| **Qualified reviewer** | Religious and editorial approval | — |

## 4. Branches, worktrees and locks

- One agent per branch. One branch per work package. Never two agents on the
  same file at the same time.
- Use an isolated worktree for every task:
  `git worktree add ../worktrees/<task-id> -b <type>/<task-id>-<slug> origin/main`
  Types: `feat/`, `fix/`, `design/`, `test/`, `docs/`, `review/`.
- Before editing, add a lock row in `Assets QP/_STATE.md` (paths + branch +
  agent). Release it when your PR is open.
- Branch from `origin/main`, not from another agent's branch, unless the
  backlog names that dependency.
- Do not reset, rebase or delete another agent's branch or worktree. Several
  local checkouts hold uncommitted work (see `docs/HANDOFF.md` §4, B-06).

## 5. Definition of done (all must be true, with output pasted in the PR)

- `npx tsc --noEmit` clean.
- `npm run test:unit && npm run test:cards && npm run test:journal && npm run test:ornament` pass.
- `npm run test:db` passes when anything under `supabase/` changed.
- `npm run build` succeeds.
- UI changes: desktop (1440) and mobile (390, real device emulation) screenshots
  in light, dark and `/ar` RTL, attached to the PR.
- No new hex outside `app/tokens.css`; no new font outside the contract.
- `docs/HANDOFF.md` updated: what changed, evidence, what is still unverified.
- Vault `_BUILD-LOG.md` has START and DONE entries; `_STATE.md` updated.

## 6. Reporting honestly

Say "not tested" when it was not tested. Say "founder-reported" when you only
read it in a plan. A screenshot, a command's output or a URL is evidence; a
plan document is not. Never mark a resource "verified" in the registry unless
you ran it and recorded what happened.
