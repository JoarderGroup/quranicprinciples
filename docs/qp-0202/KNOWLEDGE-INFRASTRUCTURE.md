# QP-0202 knowledge infrastructure and editorial operations

Branch `feature/qp-0202-knowledge`, stacked on #16. **Local only.** No remote
database was restored, migrated or written; no production credential was
read or rotated; nothing was deployed or published.

## 1. Supabase: remote status and local development (§4)

Checked read-only on 2026-12-06 (Supabase MCP, project `glxrdxvolumjfjrmldgm`):

| Fact | Value |
|---|---|
| Status | **`ACTIVE_HEALTHY`**, not paused (the QP-0203 handoff said paused; that was wrong or it was resumed) |
| Plan | Free; Postgres 17.6 |
| Migrations applied | the repository's two (`20260815…_journal_content_type`, phase 2), matching `supabase/migrations/` |
| Data | every table has 0 rows |
| Backups | Free plan: **no dashboard backups or PITR**. Before any remote migration the founder runs `supabase db dump` (schema, then `--data-only`) to an offline location (checklist R5) |
| Restore | not needed (active). Restoring a paused Free project costs nothing; Pro (paid) only for backups/PITR, **not requested** |
| Vercel env | the Supabase integration put the service-role key, JWT secret and `POSTGRES_*` into Production; the site uses only the URL and the publishable/anon key (checklist V4) |

**Remote migration of this branch's schema is a founder decision** and has not
been done. Order when approved: dump → `supabase db push --dry-run` → review →
push → run `tests/database` against a branch or a copy, never production first.

### Local stack

Supabase CLI 2.109.1 and Docker on this Mac. `supabase start` brings up
Postgres 17, GoTrue, PostgREST and Studio on ports 54321–54324. Everything
below runs against that.

```sh
supabase start                 # once
supabase db reset --local      # applies every migration from zero
npm run knowledge:demo         # Al-Mīzān sample import + synthetic demo data
npm run test:db                # pgTAP (tests/database/*.sql)
npm run test:rls               # real users through the REST API
npm run knowledge:hermes       # Hermes contract examples and refusals
```

Synthetic data only: identities `demo-*@qp-demo.example.test` (passwords are
local test values in `scripts/knowledge/demo-editorial.sql`), records titled
"Synthetic … (not real)". Every seed script refuses a non-private database
address.

## 2. Schema (§5): `supabase/migrations/20261206120000_knowledge_editorial.sql`

Extends the existing schema (`journal_series`, `journal_entry` are reused by
`ed_article`); nothing is replaced. Archive ids are kept as primary keys
(`c:mizan`, `v:55:7-9`, `w:mizan`, `r:wzn`), so there is one graph.

| Area | Tables |
|---|---|
| People and roles | `actor` (human or agent, tied to `auth.users`), `role_grant` (author, research_agent, editor, religious_reviewer, publisher, administrator; revoke-only; agents only author/research_agent; no self-grant), `reviewer_key` (public keys only, humans only, revoke-only) |
| Knowledge | `kn_node` (principle, concept, word, root, verse_ref, hadith_ref, surah, figure, nation, period, event, work, place, law, practice), `kn_root`, `kn_word`, `kn_verse_ref` (surah/āyah numbers only, **no text column**), `kn_historical` (dates with a stated basis), `kn_edge` (typed relations incl. `teacher_of`, `authored`, `lived_in`, `occurred_in`, `during_period`, `has_root`), `kn_source`, `kn_node_source`, `kn_note` (research notes; `claim_kind` fact **or** interpretation), `kn_import_batch`, `kn_review_log` |
| Editorial | `ed_article`, `ed_revision` (body + SHA-256, checked), `ed_review_event` (bound to the revision hash), `ed_correction`, `ed_signed_record` (offline-signed publish/correction/withdraw records; one chain per file), view `ed_revision_status`, `agent_task` |

Rules the database enforces:

- Every insert starts `unreviewed`, with `created_by = auth.uid()`; an agent's
  rows must be `ai_generated`. A content change resets review.
- Review state changes only through `review_knowledge(table, key,
  expected_hash, decision)`: human, holds editor or religious_reviewer, not
  the creator, and the hash must match what the reviewer read. Verse/hadith
  nodes, edges touching them, Qur'an/hadith/tafsir sources and interpretive
  notes need a **religious reviewer**. Every decision is logged.
- The public (anon) sees reviewed records only; an edge only when it and both
  its ends are reviewed; nothing editorial at all.
- Approvals are bound to the exact revision hash; no self-approval; agents may
  only submit. Signed records need a human publisher, match the revision's
  file and hash, and form one chain per file (one genesis, one successor,
  same-path predecessor).
- History tables are append-only for every role, `service_role` included, and
  TRUNCATE is blocked. No role has DELETE on any knowledge or editorial table.
- **The database is not a second approval system.** `ed_revision_status` is
  advisory; publication still requires the build's Ed25519 gate over signed
  ledger records (`lib/editorial/publication.ts`).

## 3. Import pipeline (§6): `scripts/knowledge/import-archive.mjs`

Reads the archived graph (`Qp-tree-archive/data`), dry run by default.

- Stable ids (archive ids kept; edge key `source->target:type`), duplicate
  detection against the archive and the database, relation validation (both
  ends must exist), provenance (`archive_import`, batch id, archive data hash).
- Not imported: verse Arabic, translations and transliterations (āyah text only
  by reference), revelation-period labels (unsourced). Archive summaries
  become `ai_generated` + `interpretation` notes, never node facts.
- Everything lands `unreviewed`. `--rollback <batch>` removes a batch, and is
  refused once anything in it was reviewed.

Al-Mīzān sample (reports in `docs/qp-0202/import/`):

| Report | Result |
|---|---|
| `dry-run-mizan.json` | 11 nodes (1 word, 1 root, 3 verse refs, 1 historical), 10 edges, 10 sources, 13 node–source links, 9 notes; 0 duplicates, 0 invalid; **4 missing-source items** (`w:mizan`, `r:wzn` and their two edges, which are site records with no archive reference); 12 fields not imported; 9 AI-labelled |
| `apply-mizan.json` | the same, written to the local database |
| `rerun-mizan.json` | every record detected as a duplicate; no empty batch created |
| `rollback-demo.json` | batch removed: 10 edges, 11 nodes, 10 sources |

## 4. Database read layer (§7): `lib/knowledge/db.ts`

Off unless `QP_KNOWLEDGE_DB=on` **and** a Supabase URL and publishable key are
set. Reads use the public key, so RLS decides what is visible; 3 s timeout;
any failure renders the local records with a note ("database unavailable,
showing local records"). With the flag off nothing changes (tested).

| Page | With the flag on |
|---|---|
| `/principles` | local principles plus reviewed database principles |
| `/p/[slug]` | a reviewed database record takes precedence; a local draft stays a draft and gains reviewed relations (listed first) and the proposed list from `proposed_links()`. Indexed **only** when the database says reviewed; interpretations and reviewer bylines are dropped unless reviewed in the library |
| `/words`, `/words/[slug]` | reviewed database words first, then local; empty-reference guard |
| `/lab/biography` | reviewed figures with reviewed teacher–student links |

URLs and ids are unchanged. Al-Mīzān stays exactly as before (draft, proposed
links only), because nothing about it is reviewed.

## 5. Editorial workspace prototype (§8): `/[locale]/workspace`

404 unless `QP_WORKSPACE=on`, never on Vercel, and only with a local Supabase
URL (`lib/workspace/gate.ts`). Sign-in is the person's own GoTrue session in
an httpOnly cookie; every read and write goes to PostgREST with that token.
The page holds no privileged key and contains no approval logic: it shows the
database's refusal when an action is not allowed.

It shows: the revision queue (superseded revisions marked), the revision's
file and full hash, advisory eligibility, a line diff against the previous
revision, Qur'an and hadith references as links to the source (no scripture
text), the decision and correction history, a decision form bound to the
shown hash (options by role), a correction form, relationships awaiting review
with their basis, origin and a hash-bound review button, research notes
(labelled AI-generated and unreviewed), agent tasks, and registered public
keys. **There is no publish button**: signing happens offline.

Screenshots (desktop 1440 and mobile 390, light): vault
`Assets QP/qp-0202-knowledge-screens/` (23 captures, 0 axe WCAG 2.1 AA
violations, 0 horizontal overflow; `tests/visual/qp0202-demo.mjs`).

## 6. RLS results (§9)

`npm run test:rls` (13 tests, all pass) signs in nine separate users
(admin, editor, reviewer, reviewer2, publisher, author, agent, agent2,
stranger) and attempts each case through the REST API. Every refused
operation and the database's reason is in `docs/qp-0202/rls-evidence.json`.

| Case | Test |
|---|---|
| Anonymous read: reviewed only, nothing editorial | `anonymous public reading…` |
| Archive import private until reviewed | `archive import stays private…` |
| Draft isolation (signed in, no role) | `draft content isolation…` |
| Agent submission: allowed, forced ai_generated, own identity | `agent submission permissions…` |
| Unauthorized approval | `unauthorized approval attempts fail` |
| Religious content needs a religious reviewer | `religious content needs a religious reviewer` |
| Reviewer impersonation | `reviewer impersonation fails` |
| Cross-user access | `cross-user access fails` |
| Modifying approved revisions / reviewed records | `approved revisions and reviewed records cannot be silently modified` |
| Deleting or rewriting audit events | `audit events cannot be deleted or rewritten, by anyone` |
| Revoked reviewer | `revoked reviewer permissions stop working…` |
| Unauthorized publication; one chain per file | `unauthorized publication fails…` |
| Direct API access without a role | `direct database API access without a role fails` |

The pgTAP suites (`npm run test:db`) still pass. Codex's independent pass:
see §8.

## 7. Hermes contract (§10)

`docs/qp-0202/HERMES-CONTRACT.md`. Examples verified locally with
`npm run knowledge:hermes`.

## 8. Independent verification

See the "Codex verification" section appended below once the pass is done.

## 9. Mailflare (§11)

Untouched. `docs/qp-0203/QP-MAIL-NEEDS.md` read: the site keeps no
subscriber list; the newsletter adapter stays disconnected until
`QP_MAIL_SUBSCRIBE_URL` is set by the founder. Nothing in this branch adds
mail, subscriber or campaign tables.
