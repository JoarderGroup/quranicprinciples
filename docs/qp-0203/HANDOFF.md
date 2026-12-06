# QP-0203 handoff: website implementation

Updated 6 Dec 2026 after M3b–M8. Supersedes the earlier version of this
file, which told agents to start from `integration/qp-0201e` (main + #8 +
#11). **That instruction is withdrawn:** do not merge, rebase onto or
cherry-pick from PR #8 (`agent/journal-launch`) or PR #11 (English
translation). Neither is in `main`, and neither is in this work.

## Start here

```bash
cd ~/HQ/20_Businesses/QP/Quranic-Principles
git fetch origin
gh pr list --state open          # the founder merges PRs between sessions: re-check
git log --oneline -1 origin/main # e9ffe37 at the time of writing
```

| Branch | PR | Base | Contents |
|---|---|---|---|
| `feature/qp-0203-m2m3` | #15 (draft) | `main` | M2 navigation, M3 reading, knowledge links, **editorial publication gate** |
| `feature/qp-0203-m3b-m8` | stacked draft | `feature/qp-0203-m2m3` | M3b principle template, M4 headings and ornaments, M5 vocabulary search, M7 biography preview, M8 ar/bn strings |

Worktrees: `~/HQ/20_Businesses/QP/worktrees/qp-0203-m2` and `…/qp-0203-m3`.
Start new work from the tip of the newest branch above, not from `main`,
until #15 merges. Rebase the stack onto `main` after each merge.

Read first: `AGENTS.md`, `DESIGN-CONTRACT.md` (frozen),
`docs/qp-0203/EDITORIAL-ENFORCEMENT.md`, `docs/qp-0203/M3B-M8.md`.

## Release state

- Production: `main@e9ffe37` (Hāshiya M1). Rollback targets: production
  deployments `eg07dvcub` and `gp5xnizp5`.
- `main` has no branch protection. Agents run `gh` as the founder (F-EDIT-2).
- **Merging #15 takes the Tahajjud essay off the site** until an editor and a
  religious reviewer sign it (F-EDIT-1). A software release is not religious
  approval of any content.
- Supabase project `glxrdxvolumjfjrmldgm` is paused; no remote migration has
  been applied. Proposal: `SUPABASE-HANDOFF.md`.
- qp-mail repository is empty; the newsletter form says "not connected".
  Needs: `QP-MAIL-NEEDS.md`.

## Founder decisions open

| Id | Decision |
|---|---|
| F-EDIT-1 | Tahajjud essay: sign before merging #15, or let it come down |
| F-EDIT-2 | Branch protection on `main` + a separate agent GitHub identity |
| F-EDIT-3 | Create the root key; set `QP_EDITORIAL_ROOT_KEYS` in Vercel **Production only** |
| F-EDIT-4 | Key custody: keys off any machine where agents run |
| F-03 | English Qur'an translation and its licence (none shown until then) |
| B-05 | Signal red `#e0451f` on paper is 3.68:1 at small sizes (frozen token) |
| Licence | **The website's MIT claim is unresolved.** `README.md` still says "code MIT"; `NOTICE.md` says it grants no licence and governs until the founder decides. Agents must not grant a licence or change ownership |
| i18n | Native review of 258 ar and 258 bn interface strings (`messages/review-status.json`) |

## Rules that still apply

- Āyah text only through `<Ayah>` / `lib/quran.ts`. Never typed, generated or pasted.
- Hex only in `app/tokens.css`. Arabic inside Latin text through `<Bidi>`. Gold never for text in new code (legacy `issue`/`graph` pages still use `text-gold`: B-06).
- No depictions of prophets, angels or companions. No generated Arabic calligraphy.
- No agent publishes: only signed records count (see `EDITORIAL-ENFORCEMENT.md`).
- No chatbot, careers or commerce. No new subscriber list. No paid services.
- Log START and DONE in the vault `_BUILD-LOG.md`.

## Done means

`tsc`, `test:unit`, `test:cards`, `test:journal`, `test:ornament`,
`build:test` and `npx playwright test` pass; no new axe violation beyond
B-05; screenshots at 320–1440 px in `docs/qp-0203/screenshots/` (selection)
and the vault (`Assets QP/qp-0203-screens`, full matrix). Draft PRs only. No
merge or deploy without the founder.
