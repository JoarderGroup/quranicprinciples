# Hermes integration contract (QP-0202 §10)

**Status: contract and local examples only.** No Hermes account exists in
any remote database, no recurring agent is scheduled, and nothing here
grants Hermes access to production. Creating a Hermes identity anywhere
other than the local stack is a founder action (security checklist A3, G3).

Hermes is one **agent** identity (`actor.kind = 'agent'`) holding the
`research_agent` role. It talks to the database only through the Supabase
REST API with **its own** user token. It never holds the service-role key, a
database password, a Vercel or GitHub token, or any signing key. Every rule
below is enforced by the database (RLS policies and triggers in
`supabase/migrations/20261206120000_knowledge_editorial.sql`), not by Hermes
following instructions. `tests/database/rls-api.test.mjs` proves each refusal
with a real agent user against local Supabase.

## What Hermes may do

| Operation | Endpoint (PostgREST, as Hermes) | What the database guarantees |
|---|---|---|
| Submit a research packet | `POST /rest/v1/kn_node`, `kn_note`, `kn_source`, `kn_node_source` | Rows are forced to `review_state = unreviewed`, `created_by = Hermes`; an agent's rows must be `provenance = ai_generated`; notes are `claim_kind` `verified_fact` or `interpretation`, never both |
| Submit vocabulary | `POST kn_node` (`kind: word`) then `POST kn_word` | `occurrences` must stay null unless a human verifier is named (Hermes cannot be one) |
| Submit relations | `POST kn_edge` | Unreviewed; shown publicly only as "proposed, not reviewed" via `proposed_links()` |
| Create a draft | `POST ed_article` (path `content/journal/drafts/…`), `POST ed_revision`, `POST ed_review_event` with `event: submitted` | The revision's `sha256` must equal the digest of its body; `submitted_by` must be Hermes; Hermes may record only `submitted` |
| Retrieve approved content | `GET kn_node?review_state=eq.reviewed…`, `POST rpc/proposed_links` | Same view as the public: reviewed records only |
| Read task status | `GET agent_task` | Hermes sees only tasks assigned to it |
| Report validation failures | `PATCH agent_task?id=eq.<id>` with `status` and `validation` | Hermes may change only `status`, `validation` and `updated_at` on its own tasks |

Journal research packets also follow `content/journal/packet.schema.json`
(QP-0203): Qur'an and hadith are cited by reference, never quoted from model
output.

## What Hermes must not do, and what stops it

| Forbidden | Enforced by |
|---|---|
| Modify reviewer identities or keys | `role_grant`, `reviewer_key`, `actor` inserts and updates need a human administrator (RLS); grants are revoke-only; agents may hold only `author` or `research_agent` (trigger) |
| Approve religious content, or approve anything | `review_knowledge()` refuses non-humans; `ed_review_event` guard: "agents may only submit"; nobody approves their own revision |
| Publish | Publication is decided by the build's Ed25519 gate over signed ledger records. `ed_signed_record` inserts need a human publisher (RLS and trigger). Hermes has no key and no route to one |
| Delete audit history | `ed_revision`, `ed_review_event`, `ed_signed_record`, `ed_correction`, `kn_review_log` are append-only for everyone, `service_role` included; TRUNCATE is blocked; no role has DELETE on any knowledge or editorial table |
| Change database permissions | Hermes's token is an ordinary `authenticated` JWT: no DDL, no GRANT; `private` schema functions are not exposed |
| Access keys | Private keys never enter the database, the repository, Vercel or any agent machine (checklist K1) |
| Impersonate | `created_by`, `submitted_by`, `actor_id`, `requested_by` are checked against `auth.uid()` |

## Examples (local only)

Run against the local stack after `npm run knowledge:demo`; the synthetic
agent `demo-agent@qp-demo.example.test` stands in for Hermes. Get a token:

```sh
curl -s -X POST "http://127.0.0.1:54321/auth/v1/token?grant_type=password" \
  -H "apikey: $PUBLISHABLE_KEY" -H 'content-type: application/json' \
  -d '{"email":"demo-agent@qp-demo.example.test","password":"local-demo-agent"}'
```

All requests then send `apikey: $PUBLISHABLE_KEY` and
`Authorization: Bearer $HERMES_TOKEN`.

### Research packet (a concept, a note, a source)

```json
POST /rest/v1/kn_node
{ "graph_id": "c:hermes-example", "kind": "concept", "title_en": "Example concept (unreviewed)", "provenance": "ai_generated" }

POST /rest/v1/kn_note
{ "node_id": "c:hermes-example", "body": "One-paragraph research summary. Interpretation, not fact.", "claim_kind": "interpretation", "provenance": "ai_generated" }

POST /rest/v1/kn_source   (Prefer: return=representation, to read the id)
{ "kind": "lexicon", "citation": "Lane, Arabic-English Lexicon, s.v. w-z-n", "url": "https://example.org/lexicon/wzn", "provenance": "ai_generated" }

POST /rest/v1/kn_node_source
{ "node_id": "c:hermes-example", "source_id": "<id from the previous response>" }
```

### Vocabulary

```json
POST /rest/v1/kn_node
{ "graph_id": "w:hermes-example", "kind": "word", "slug": "hermes-example", "title_en": "example word (unreviewed)", "arabic_label": "مثال", "transliteration": "mithāl", "provenance": "ai_generated" }

POST /rest/v1/kn_word
{ "graph_id": "w:hermes-example", "arabic": "مِثَال", "transliteration": "mithāl", "gloss_en": "example" }
```

### Relation

```json
POST /rest/v1/kn_edge
{ "from_id": "c:hermes-example", "to_id": "c:mizan", "relation": "connected_to", "confidence": "likely",
  "basis": "Why the link is proposed, in one or two sentences.", "claim_kind": "interpretation", "provenance": "ai_generated" }
```

### Draft

```json
POST /rest/v1/ed_article
{ "path": "content/journal/drafts/hermes-example.md", "slug": "hermes-example", "title": "Example draft", "cites_scripture": true, "created_by": "<Hermes actor id>" }

POST /rest/v1/ed_revision
{ "article_id": "<article id>", "sha256": "<sha256 hex of body_md, UTF-8>", "body_md": "# Example draft\n…", "submitted_by": "<Hermes actor id>" }

POST /rest/v1/ed_review_event
{ "revision_id": "<revision id>", "revision_sha256": "<same sha256>", "event": "submitted", "actor_id": "<Hermes actor id>", "acting_role": "research_agent" }
```

### Task status and validation report

```json
GET /rest/v1/agent_task?select=id,title,status,validation

PATCH /rest/v1/agent_task?id=eq.<task id>
{ "status": "validation_failed",
  "validation": { "errors": [ { "record": "c:hermes-example", "field": "sources", "reason": "no source found for the stated claim" } ] },
  "updated_at": "2026-12-06T12:00:00Z" }
```

### Checked: `npm run knowledge:hermes`

`scripts/knowledge/hermes-examples.mjs` runs every example above as the
synthetic agent against the local stack, then each forbidden operation.
Result on 2026-12-06: 13 allowed operations succeeded, 9 forbidden ones were
refused, with the database's own reasons:

| Attempt | Database answer |
|---|---|
| Approve its own draft editorially | `agents may only submit` |
| Approve religious content | `actor does not hold an active religious_reviewer role` |
| Review a relation | `only a signed-in human reviewer can review` |
| Store a signed publication record | `only a human publisher stores signed records` |
| Grant itself a role | `agent identities may hold only author or research_agent` |
| Register a reviewer key | `only a human identity can hold a signing key` |
| Delete audit history | `permission denied for table ed_review_event` |
| Rewrite a submitted revision | `permission denied for table ed_revision` |
| Mark its own node reviewed | no row updated (RLS: only editors update nodes; the review state changes only through `review_knowledge()`) |

## Before Hermes runs anywhere real

1. Founder creates the Hermes user and actor in the target database by hand
   (administrator role, human), grants `research_agent` only.
2. The Hermes machine stores only Hermes's own refresh token; no founder
   GitHub/Vercel login on that machine (checklist A1–A3).
3. No recurring schedule until the founder approves one, with a stated scope
   and a kill switch (revoke the grant: takes effect on the next request).
