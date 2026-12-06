# Public repository safety review (6 Dec 2026)

`JoarderGroup/quranicprinciples` was made public on 5 Dec 2026 at 20:46Z.
On 6 Dec, Claude Code reviewed every branch and the full history. That
covers 16 branches, 173 file paths and 291 file versions, not only `main`.

## Results

| Concern | Finding | Risk | Action |
|---|---|---|---|
| Credentials, private keys | Two Supabase **anon** JWTs are hard-coded in old history (`app/page.js`, Jul 2026; commits `066ef52` and `0bebb8f`; still at the tip of `archive/pre-reset-site` and `vercel/react-server-components-cve-…`). Both projects no longer exist: neither `euynzedvxrumsghushon.supabase.co` nor `uufenjhsjzgcrljtxomv.supabase.co` resolves. No service-role keys, API tokens or private keys anywhere. `supabase/config.toml` only names `env(...)` variables. | None (dead public keys) | None needed |
| Infrastructure identifiers | The Supabase project ref `glxrdxvolumjfjrmldgm` appears in docs and `.env.example`. It is already public in the site's browser bundle. The Vercel team slug appears in docs. | Low | None |
| Personal information | One home-folder path was in `docs/SYSTEM_ARCHITECTURE.md`: **fixed in this PR**. Emails are `subscribe@quranicprinciples.com` (public), fixture `*@fixture.test` and placeholder `admin@email.com`. No phone numbers. | Low | Fixed |
| Applicant or subscriber data | None in any file or branch | — | — |
| Internal documents | The QP Resources sheet ID is in `docs/RESOURCE_MAP.md`. The sheet is shared with its owner only (checked with the Drive API), so the ID exposes nothing. `docs/SECURITY_AND_PERMISSIONS.md` and the Codex review publicly list security gaps. The ones still open in production are: unbounded `/api/card` ranges (fixed in #10, not yet merged), the lab being public (fixed in #9) and B03 (database, not deployed). Founder decisions and agent workflow docs are visible. | **Medium** | Merge #10 and #9 soon. Decide whether `docs/` stays public (below). |
| Quranic text (hard rule 1) | Hand-typed Arabic āyāt were committed in two card tests and one journal fixture on `main`. Older history has `qp-seed.sql` with several hand-typed āyāt (on `archive/pre-reset-site` and `vercel/react-server-components-cve-…`). | **Medium**: unverified sacred text published as if source | Tests and fixture **fixed in this PR** with non-Quranic placeholder Arabic. Old branches need a founder decision. |
| Translation datasets | No translation text is stored. Verse text and translations are fetched by reference. | — | — |
| Fonts | All 11 font files are SIL OFL 1.1, verified from each file's embedded metadata. Only Cinzel and EB Garamond had the licence beside them, and OFL requires it with redistribution. | Low | **Fixed in this PR:** `app/fonts/OFL-FONTS.txt` |
| Images and media | Only 8 PNG screenshots of QP's own pages. No third-party images, audio or video. | — | — |
| Licence | There was no LICENSE file, which by default means all rights reserved. It was not explicit. | Low | **Added `NOTICE.md`**, separating code, editorial content, brand, fonts, dependencies and Quran text. Choosing an open-source licence for the code is a founder decision. |

## Founder decisions

1. **Old branches.** `archive/pre-reset-site` (kept on purpose, D8) and
   `vercel/react-server-components-cve-…` hold hand-typed āyāt and the dead
   keys. Choose one:
   - delete them from GitHub and keep a local or private archive;
   - accept them as historical.

   Deleting rewrites nothing, but it does remove public refs.
2. **Internal docs.** Keep `docs/` public (transparent, low sensitivity), or
   move operational docs to the private vault.
3. **Code licence.** Choose an open-source licence for the code (for
   example MIT), or none. Content and brand stay reserved either way.
