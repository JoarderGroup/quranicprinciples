# Security and permissions — Quranic Principles

QP-0201A · 5 Dec 2026. Companion to the authorization matrix in
`SYSTEM_ARCHITECTURE.md` §4.1.

## 1. Current findings (verified this session)

| ID | Finding | Severity | Evidence | Owner |
|---|---|---|---|---|
| S-01 | `next@15.5.23` has a critical advisory (RCE / cache-poisoning class); `postcss`, `sharp`, `source-map-js` high | Critical | `npm audit --omit=dev` | **Fixed in draft PR #12** (5 Dec): next 15.5.29 and overrides; `npm audit` 0. Merge pending |
| S-02 | Production was deployed from a local CLI on an **unpushed** branch; live code is not reviewable from GitHub | High (integrity) | `vercel inspect` → `source: cli`; branch not on `origin` | Founder: push or retire `agent/journal-launch`; future deploys from Git only |
| S-03 | Supabase project paused; RLS on the remote cannot be confirmed; vault says remote migrations were never applied | Medium | `get_project` = INACTIVE | Founder decides when to resume; Codex verifies with `get_advisors` after |
| S-04 | Migration grants `select, insert, update, delete on all tables in schema public to authenticated`; safety relies entirely on RLS being enabled on every future `public` table | Medium | `20260814182049_initial_data_layer.sql:423` | Put new domains in non-exposed schemas (§3); CI check that every table has RLS |
| S-05 | All `private.*` security-definer helpers set `search_path` | OK | grep: 7/9 and 1/6 definer/search_path counts | — |
| S-06 | No storage buckets, no auth UI, no service-role use in app code | OK for now | grep | — |
| S-07 | `.env.example` holds names only; no secrets in the repo | OK | read | — |
| S-09 | `/api/card` accepts any verse range and fans out one upstream request per verse (twice with translation) | High (availability) | QP-0201B QP-B02: `app/api/card/route.ts:25–42`, `lib/quran.ts:100–122` | **PR #10:** cap of 10 and sūrah bounds, 400 with no upstream calls. **PR #11:** 5 s timeout, one retry, 4 concurrent, shared in-flight requests. No per-IP rate limit yet; see the QP-0201E release report §4 |
| S-10 | `/lab/*` prototype routes are public on production, protected only by noindex | Low | curl 200 on `/en/lab/foundation` | **PR #9 `f1b6efc`:** 404 on production unless `QP_LAB_PUBLIC=1` (F-11) |
| S-11 | Vercel refuses Git deploys from the private org repo on Hobby (since 2026-12-05T19:03Z). The risk is a pressure to deploy by CLI again (S-02) | High (integrity) | Vercel status on #8–#12 | Founder: F-12. Do not fall back to CLI deploys |
| S-12 | Quran text availability depends on jsDelivr, which returns 403 for some uncached files, and on AlQuran Cloud | Medium (availability) | 40-āyah sample, 5 Dec | **PR #11:** fallback within the same repository, typed errors, no substitute text |
| S-08 | Several local checkouts hold uncommitted work in a Google-Drive-synced folder (`Assets QP`) | Medium (data loss / sync conflict) | `git status` | Founder: commit/push or archive; keep repos out of synced folders |

## 2. Principles

1. **Least privilege per worker.** Each agent class gets its own Postgres role
   and its own Vercel/GitHub token scope. Nobody but the founder holds the
   service-role key; it lives only in Vercel env and the founder's vault.
2. **Public knowledge and private people never share a table, a role or a bucket.**
3. **Humans decide.** Approval, hiring, membership and moderation are rows
   written by a human-authenticated session, never by an agent role.
4. **Append-only history.** Editorial approvals, citation audits, application
   status changes and agent actions are inserted, never updated or deleted.
5. **Fail closed.** A missing source, translation, approval or permission hides
   content instead of guessing (the `<Ayah>` component already does this).

## 3. Controls by domain — proposed [P]

These are the target controls. Most are **not implemented yet**. QP-0201B
(Codex) confirmed the gaps in today's SQL: approval is not bound to a
reviewer principal and content hash; the journal citation audit can still be
updated by the owner role; the public journal view projects the `entries`
JSONB, whose database check only requires a non-empty array; and the
Arabic-script check covers minor-edit text only. See
`docs/reviews/QP-0201B-review.md` QP-B03 and QP-B12.

| Domain | Controls |
|---|---|
| Editorial / knowledge | RLS: anon reads approved only (via views). Approval row stores content hash; publish guard trigger rejects publish without a current approval. Arabic-script check on fields that must not hold scripture. |
| Careers | Applicant sees own application only; recruiter sees assigned applications only. Files in private bucket, server-issued signed URLs ≤ 10 min. Server-side validation (size, MIME sniff, PDF only for CV), rate limiting and bot protection on the form. Minimal fields; no protected-trait questions; no automated scoring. Withdraw and delete-my-data actions. Retention window set by founder. |
| Chat | Participant-scoped RLS; message edits/deletes by author; moderation role can hide, not read private threads without a report. No chat data in assistants' retrieval. |
| Commerce | Orders/entitlements written only by the Stripe webhook role after signature verification; download links signed and expiring; no card data stored. |
| Agents / Hermes | Per-agent role + scope table; every action through an audited function; budget table checked before paid calls; kill switch flag read before every job; no publish, deploy, DNS or payment credentials. |
| Assistants | Retrieval only from approved knowledge views; must cite IDs or decline; no fatwa/ruling; rate limits per IP/user; prompt-injection tests in the eval set; minimal, consented history. |

## 4. Credential handling

- Real keys only in Vercel env (Production/Preview/Development) and the
  founder's password manager. Never in `.env` files inside synced folders.
- Rotate the Supabase anon key and service key when the project is resumed if
  either was ever pasted into chat or a document.
- Agents read secrets from their runtime env; they never echo them into logs,
  reports, screenshots or PRs.

## 5. Before any production release

1. S-01 fixed and tests green.
2. Deploy from a merged `main` commit via Git integration (not CLI).
3. `get_advisors` (security + performance) clean on the resumed project.
4. `test:db` pgTAP role matrix passes against the migration being shipped.
5. Founder approval recorded in `_STATE.md`.
