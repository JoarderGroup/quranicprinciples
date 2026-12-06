> **Superseded by QP-0202 (2026-12-06).** The project is `ACTIVE_HEALTHY`,
> not paused. The proposal below was replaced by the migration
> `supabase/migrations/20261206120000_knowledge_editorial.sql`, tested on a
> full local Supabase stack with real roles. See
> `docs/qp-0202/KNOWLEDGE-INFRASTRUCTURE.md`. Still nothing applied remotely.

# Supabase handoff: knowledge graph and editorial records (proposal)

**Nothing here has been applied to any remote project.** The project
`glxrdxvolumjfjrmldgm` is paused; resuming it or applying a migration is a
founder decision (cost and data). Proposed SQL:
`supabase-proposed/20261206_knowledge_and_editorial.sql`, deliberately
outside `supabase/migrations/` so `supabase db push` cannot pick it up.

## Checked locally

Applied twice (idempotent) to a throwaway Postgres 17 container after the two
existing migrations, with a stub `auth` schema. Inserts succeed; a `DELETE`
on `review_event` is refused. The container was removed. Local full
Supabase (`supabase start`) is feasible on this Mac (Docker and CLI present,
images cached) when someone needs RLS tested with real roles.

## Tables

| Table | Holds | Notes |
|---|---|---|
| `knowledge_node` | principles, words, roots, āyah ranges, hadith, entities, articles | `graph_id` keeps archive ids (`c:mizan`, `v:55:7-9`). **No verse text column** |
| `vocabulary_word` | Arabic, transliteration, root, meanings | `occurrences` must be null unless `occurrences_verified_by` is set |
| `knowledge_edge` | relations with confidence and basis | public only when `reviewed` |
| `source`, `node_source` | references | https only |
| `entity` | biography subjects | no image column |
| `reviewer_identity` | public keys and endorsements (mirror of `trusted-keys.json`) | private keys never stored |
| `editorial_content`, `content_revision` | files and their SHA-256 | |
| `review_event` | signed publish/correction/withdraw records | **append-only** (trigger): closes the repo's "deleted newest record" risk |
| `agent_permission` | what an agent identity may propose | no action means publish |

RLS is on for every table; the public may read reviewed nodes, edges and
words, and sources. Everything editorial is service-role only until the
reviewer workflow is designed with the founder.

## Order of work (each step needs the founder)

1. Decide whether to resume the paused project (and the plan's cost) or create a new free one.
2. Apply the two existing migrations, then this one, to a **branch or local** database; run the RLS tests.
3. Import the archive's node and edge ids only (not its model-written text or verse text), all `unreviewed`.
4. Point `lib/knowledge/*` at the database behind a flag; keep the file-backed records as fallback.
5. Move publication records to `review_event`; the build reads them and keeps verifying signatures.

No destructive change: nothing here drops, renames or rewrites an existing
table or column.
