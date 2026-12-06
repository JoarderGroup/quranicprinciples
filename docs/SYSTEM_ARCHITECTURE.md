# System architecture — Quranic Principles

QP-0201A · 5 Dec 2026 · Evidence labels: **[V]** verified this session by
command/API output · **[R]** read in repo/vault docs, not re-run · **[F]**
founder-reported in planning docs, unverified · **[P]** proposed.

## 1. Verified baseline

### 1.1 Infrastructure

| Thing | State | Evidence |
|---|---|---|
| GitHub `JoarderGroup/quranicprinciples` | `main` @ `335fc24` when this was written; PRs #1–#6 merged. Since then #7 (this work) merged as `76c40c1`; #8 (journal launch) open | [V] `gh pr list`, `git fetch` |
| Vercel `quranicprinciples` (production, domain) | Was deployed **16 Aug 2026 via CLI**, not from Git. Since 5 Dec 19:01 UTC it is a Git deploy of `main@76c40c1` | [V] `vercel inspect` → `source: cli`; GitHub deployments API |
| What production serves | Journal entry `the-hour-when-the-sky-descends` — exists only in the **unpushed** local branch `agent/journal-launch` | [V] `curl` of `/en/journal`; branch absent from `origin` |
| Vercel `quranicprinciples-src` (preview) | Ready, deployed 15 Aug 2026 from `main` | [V] aliases include `-git-main-` |
| Supabase `glxrdxvolumjfjrmldgm` | **INACTIVE (paused)**; database unreachable; no advisor lints | [V] `get_project`, `list_tables` error |
| Remote migrations applied? | Unknown — vault says not applied as of 15 Aug; cannot check while paused | [R] `_STATE.md` |
| Domain | `quranicprinciples.com` → 307 → `/en`, serving the CLI deployment | [V] `curl -I` |
| Dependencies | `next@15.5.23` has a **critical** advisory; `postcss`, `sharp`, `source-map-js` high | [V] `npm audit --omit=dev` |
| Resource Hub | 161 root items; 147 root ZIPs + 4 in sub-folders = 151 archives | [V] local Drive mount listing |

### 1.2 Local working copies (do not delete — several hold uncommitted work)

| Path | Branch | State |
|---|---|---|
| `QP/Quranic-Principles` | `feat/journal-foundation` (merged) | clean apart from untracked `Qp-tree-archive/` and notes |
| `QP/Assets QP/quranicprinciples` | `feat/formats` @ `6991474` | **13 modified files, uncommitted** (Antigravity) |
| `Assets QP/worktrees/journal-drafts-batch-1` | `content/journal-drafts-batch-1` @ `f316aff` | 1 unpushed commit + 11 uncommitted changes incl. an off-contract font (Cinzel) |
| `Assets QP/worktrees/journal-release` | `agent/journal-launch` @ `a20f73d` | **unpushed**; source of what production serves |
| `QP/worktrees/qp-0201a-visual-foundation` | `design/qp-0201a-visual-foundation` | this task |

The two vault worktrees are registered at a path that no longer exists
(`/Users/shariaranshajid/Assets QP/...`); the folder moved under `HQ/`. `git
worktree repair` is needed before anyone operates on them.

### 1.3 Application (on `main`)

- **Stack:** Next.js 15 App Router (RSC) · Tailwind 4 · next-intl (`en`, `ar`, `bn`; `/ar` flips the root to RTL) · Motion · Supabase JS/SSR clients · `html-to-image` for cards.
- **Routes:** `/[locale]` home · `/issue/[n]` · `/p/[slug]` (feature with Depth Dial) · `/index/soul` · `/graph` (COMING SOON — locked decision) · `/journal`, `/journal/[series]`, `/journal/[series]/[slug]` · `/api/card` · catch-all 404. New, lab-only: `/lab/foundation`, `/lab/directions`.
- **Data:** every public route renders **mock data** (`lib/mock/*`). Supabase is wired only in `lib/supabase/*` and `lib/soul/aggregate.ts`. There is **no auth UI** and no signed-in flow yet.
- **Quran text:** `lib/quran.ts` fetches by reference from `fawazahmed0/quran-api` (Unlicense). **Bug:** the English edition id `eng-saheeh` returns 404, so English translations never render; components fail closed (no wrong text, but no translation). `eng-ummmuhammad` returns 200.
- **Design system:** frozen `DESIGN-CONTRACT.md` + `app/tokens.css`; primitives (`Panel`, `PanelGrid`, `Rule`, `MonoLabel`, `SectionLabel`, `PullQuote`, `Chip`, `ArtFrame`), Arabic (`Ayah`, `Bidi`, `RootChip`), cards (`components/cards/*`, theme-invariant), `Reveal` motion.
- **Tests (baseline, re-run this session):** unit 2/2 · cards 33/33 · journal 18 + 2 · `tsc` clean · build OK. `test:db` (pgTAP, 61 per vault) not re-run — no DB change in this task.
- **Known defects:** header Subscribe chip forces 482 px width on a 390 px phone (horizontal scroll on every page), and both homepages separately overflow to 1,704 px (QP-B09); `content/journal/validate.mjs` CLI guard silently validates nothing on paths containing a space [R].

### 1.4 The knowledge graph

There are two different things called "the knowledge graph":

1. **On `main`:** `/graph` is a COMING SOON page with an ASCII diagram. Locked.
2. **Archived:** `Qp-tree-archive/` (the pre-reset site) is a working typed graph
   — concepts, people, places, events, practices, surahs; edges each citing the
   verse they rest on (`data/*.ts`, ~352 KB). **Its `verses-part-*.ts` stores
   ~6,600 Arabic characters of verse text and a model-written "working English
   rendering"** — both forbidden by current rule 1. Reuse the node/edge model
   and IDs; re-source every verse by reference; discard stored text.

## 2. Retain · improve · missing

| Retain as is | Improve | Missing |
|---|---|---|
| Design contract, tokens, OFL fonts, Bidi discipline | English translation edition (bug) | Auth and accounts |
| `lib/quran.ts` by-reference model | Header mobile overflow | Storage buckets, signed URLs |
| Journal schema: claims, citation audit, publish guard, append-only audit | Signal/gold text contrast | Source/claim registry shared by all modules |
| RLS model with `private.*` security-definer helpers (all set `search_path`) | Next.js security upgrade | Agent job queue + audit log |
| Card engine (browser-side, theme-invariant) | Production deploy from Git, not CLI | Knowledge entities (words, roots, people) |
| Archived graph's node/edge model | Validator CLI guard | Commerce, careers, community, chat |

## 3. Module map — one ecosystem, bounded modules

```
                 ┌──────────────── QP Knowledge (source of truth) ────────────────┐
                 │ sources · claims · words/roots · entities · relations · ayah refs │
                 └───────▲───────────────▲───────────────▲───────────────▲────────┘
                         │ cites         │ cites         │ cites         │ grounds
   QP Magazine ──────────┘   QP History ─┘   QP Studio ──┘  QP Assistants┘
   (essay, journal,          (people, places,  (briefs, scripts,  (retrieval over
    series, renderings)       events, works)    assets, schedule)  APPROVED rows only)
                         \        |         /
                          editorial review & approvals (versioned, human)
                                     │
   QP Community · QP Careers · QP Commerce  — separate schemas, no access to drafts,
                                               no access to each other's personal data
   Ops (Hermes): jobs · runs · budgets · audit log — scoped service roles per worker
```

Rules: knowledge never depends on downstream modules; personal data
(community, careers, chat, commerce) never shares a table or a role with
editorial content; assistants read only `approved` knowledge.

## 4. Proposed Supabase architecture [P] — no migration in this task

Keep project `glxrdxvolumjfjrmldgm`. Keep existing `public` tables. Add
domains as **separate Postgres schemas** so PostgREST exposure is opt-in per
schema (only `public` and a read-only `knowledge_public` view schema exposed
to `anon`).

| Schema | Tables (provisional) | Exposed to API |
|---|---|---|
| `public` (existing) | profile, department, principle, essay, rendering, ayah_ref, soul_tag, card, issue, journal_* | yes (RLS) |
| `knowledge` | source, claim, claim_source, word, root, word_occurrence, entity, entity_relation | no — via `knowledge_public` views of approved rows |
| `history` | person, person_name, place, era, event, work, person_relation, date_assertion (with uncertainty) | via views |
| `media` | asset, asset_rights, asset_derivative | staff only |
| `editorial` | review, approval (versioned, content hash), correction, review_assignment | staff only |
| `ops` | agent, agent_scope, job, job_run, budget, audit_log (append-only) | no — service roles only |
| `community` | member_profile, creator_profile, membership, report, block | yes (own rows) |
| `careers` | opening, application, application_event, application_file, interview_slot, reviewer_assignment | yes (own rows) |
| `chat` | conversation, participant, message | yes (participant rows) |
| `commerce` | product, price, order, entitlement, download_grant | own rows; writes by Stripe webhook role only |
| `analytics` | daily_metric, content_metric (aggregates, no personal data) | staff only |

```mermaid
erDiagram
  SOURCE ||--o{ CLAIM_SOURCE : supports
  CLAIM ||--o{ CLAIM_SOURCE : "rests on"
  WORD }o--|| ROOT : "derives from"
  WORD ||--o{ WORD_OCCURRENCE : "occurs at (surah, ayah)"
  ENTITY ||--o{ ENTITY_RELATION : from
  ENTITY_RELATION }o--|| CLAIM : "justified by"
  PERSON ||--o{ PERSON_RELATION : "teacher/student"
  PERSON ||--o{ DATE_ASSERTION : "dated by (with uncertainty)"
  DATE_ASSERTION }o--|| SOURCE : cites
  ESSAY ||--o{ CLAIM : asserts
  JOURNAL_ENTRY ||--o{ JOURNAL_CLAIM : asserts
  APPROVAL }o--|| REVIEW : records
  APPROVAL }o..|| ESSAY : "approves version (hash)"
  JOB ||--o{ JOB_RUN : attempts
  JOB_RUN ||--o{ AUDIT_LOG : writes
  OPENING ||--o{ APPLICATION : receives
  APPLICATION ||--o{ APPLICATION_EVENT : "status history"
  APPLICATION ||--o{ APPLICATION_FILE : "private storage object"
  PRODUCT ||--o{ ENTITLEMENT : grants
  ORDER ||--o{ ENTITLEMENT : creates
```

Design commitments:

- **Verses are references** `(surah, ayah, edition)` everywhere; a database
  check rejects Arabic script in free-text fields that must not hold scripture
  (pattern already used by `private.rejects_arabic_script`).
- **Approvals are versioned [P]:** an approval stores the content hash it
  approved and the reviewer who gave it; any substantive edit invalidates it.
  **Not true today:** the current `journal_entry_publish_guard` checks
  references and claims only, and editors can write approval fields
  (QP-0201B, QP-B03). This must be built before real publishing.
- **Audit log is append-only [P]:** no `update`/`delete` grant to any role
  (today's journal citation audit still has an owner update policy and grant); agents
  insert only through a security-definer function that stamps `agent_id`.
- **Applicant files** live in a private bucket `careers-applications` with
  path `<application_id>/<file>`; access only via short-lived signed URLs
  issued server-side to the applicant or an assigned reviewer.
- **Retention:** applications deleted or anonymised N days after closure
  (founder sets N); chat messages user-deletable; analytics aggregate only.
- **Agents:** one Postgres role per worker class (e.g. `qp_agent_research`,
  `qp_agent_render`, `qp_hermes`) with grants to exactly the tables its jobs
  touch — never the service-role key.

### 4.1 Authorization matrix [P]

R = read · W = write · own = only rows tied to `auth.uid()` · appr = approved/published rows only · — = no access

| Domain | anon | member | creator | applicant | contributor (rawi) | editor | religious reviewer | recruiter | owner | Hermes | worker agents | Stripe webhook |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Knowledge (approved) | R appr | R appr | R appr | R appr | R appr | R/W drafts | R + approve | — | all | R | R appr | — |
| Knowledge drafts | — | — | — | — | own submissions | R/W | R + approve | — | all | R status | W own job outputs | — |
| Magazine / journal | R appr | R appr | R appr | R appr | own drafts | R/W | approve | — | all | R status | W drafts | — |
| History | R appr | R appr | R appr | R appr | — | R/W | approve | — | all | R | W drafts | — |
| Media assets | R published | R published | own uploads | — | — | R/W | R | — | all | R | W derivatives | — |
| Editorial reviews / approvals | — | — | — | — | own items' status | R | **W (only role)** | — | R | R | — | — |
| Ops jobs / runs | — | — | — | — | — | R | — | — | R/W | R/W | W own runs | — |
| Audit log | — | — | — | — | — | R | R | R careers | R | insert | insert | insert |
| Community | — | own + public profiles | own | — | — | moderate | — | — | all | aggregate | — | — |
| Careers openings | R open | R open | R open | R open | — | — | — | R/W | all | aggregate | — | — |
| Careers applications + files | — | — | — | **own only** | — | — | — | assigned only | all | counts only | — | — |
| Chat | — | participant | participant | own thread with staff | — | — | — | own threads | moderation | — | — | — |
| Commerce orders / entitlements | — | own | own | — | — | — | — | — | R | aggregate | — | W |
| Analytics | — | — | — | — | — | R | — | — | R | W aggregates | — | — |

No role in this matrix decides a hire, a membership or a religious ruling;
those are human actions recorded in `application_event` / `editorial.approval`.

## 5. Assistants (Stage 8) — smallest viable architecture

Recommended: **Vercel AI SDK inside the existing Next.js app** (patterns from
CHAT-11 `vercel/chatbot`, Apache-2.0), retrieval over `knowledge_public` views
with pgvector, answers must cite `source`/`claim` IDs or return "not enough
approved evidence". Support/FAQ assistant uses the same stack with a separate
corpus; careers assistant reads only openings and the applicant's own status.
Hermes reporting assistant is private and reads `ops` only. CopilotKit/AG-UI
are not needed until there is an in-app agent UI; Chatwoot only if a human
support inbox is staffed.

## 6. Production stack decisions

| Need | Primary | Fallback | Why |
|---|---|---|---|
| Web | Existing Next.js + Vercel | — | already built and tested |
| Data/auth/storage | Existing Supabase project | — | retain; resume when needed |
| Video | **HyperFrames** (HTML→MP4, Apache-2.0; used for Ep 2) | Remotion (company licence needed above small-team threshold) | one render engine; free |
| Paper-collage explainers | papercut-explainer (MIT) *as reference* | vox-director (needs paid Atlas Cloud API) | avoid paid APIs by default |
| Clipping own long videos | ReelForge (MIT, local whisper+ffmpeg) | PeakCut (MIT) | local, no credits |
| Careers | Native QP tables + Supabase Auth/Storage | OpenATS (AGPL — reference only) | small, private, no new platform |
| Notifications | Supabase + Mailflare/Resend (decision D-03) | Novu (only if multi-channel inbox needed) | avoid extra platform |
