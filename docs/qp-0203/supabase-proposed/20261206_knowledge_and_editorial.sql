-- QP-0203 PROPOSED migration. NOT in supabase/migrations on purpose: nothing
-- here is applied to any remote project without the founder (see
-- docs/qp-0203/SUPABASE-HANDOFF.md). Additive only: no drop, no alter of
-- existing columns, no data. Checked locally against a throwaway Postgres 17
-- with the two existing migrations applied first.

-- Knowledge graph -----------------------------------------------------------

do $$ begin
  create type public.knowledge_kind as enum ('principle', 'word', 'root', 'ayah_range', 'hadith', 'entity', 'article');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.review_state as enum ('unreviewed', 'draft', 'in_review', 'reviewed', 'withdrawn');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.edge_confidence as enum ('settled', 'likely', 'contested');
exception when duplicate_object then null; end $$;

-- One row per node. graph_id keeps the archived typed-graph ids (c:mizan,
-- v:55:7-9) so the archive joins without renaming. No verse text column:
-- āyāt are stored by reference only.
create table if not exists public.knowledge_node (
  id uuid primary key default gen_random_uuid(),
  graph_id text not null unique check (graph_id ~ '^[a-z]+:[A-Za-z0-9:._+-]+$'),
  kind public.knowledge_kind not null,
  slug text unique,
  principle_id uuid references public.principle(id) on delete restrict,
  review public.review_state not null default 'unreviewed',
  created_at timestamptz not null default now()
);

create table if not exists public.vocabulary_word (
  node_id uuid primary key references public.knowledge_node(id) on delete restrict,
  arabic text not null,
  transliteration text not null,
  root_letters text not null,
  -- Occurrence counts stay null until a reviewer verifies them.
  occurrences integer check (occurrences is null or occurrences >= 0),
  occurrences_verified_by uuid,
  meaning_en text,
  meaning_bn text,
  check ((occurrences is null) = (occurrences_verified_by is null))
);

create table if not exists public.knowledge_edge (
  id uuid primary key default gen_random_uuid(),
  from_node uuid not null references public.knowledge_node(id) on delete restrict,
  to_node uuid not null references public.knowledge_node(id) on delete restrict,
  relation text not null check (relation in ('connected_to', 'contrasts_with', 'explains', 'mentions', 'derives_from', 'cites')),
  confidence public.edge_confidence not null default 'contested',
  basis text not null,
  review public.review_state not null default 'unreviewed',
  created_at timestamptz not null default now(),
  unique (from_node, to_node, relation),
  check (from_node <> to_node)
);

create table if not exists public.source (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  url text check (url is null or url ~ '^https://'),
  licence text,
  created_at timestamptz not null default now()
);

create table if not exists public.node_source (
  node_id uuid not null references public.knowledge_node(id) on delete restrict,
  source_id uuid not null references public.source(id) on delete restrict,
  note text,
  primary key (node_id, source_id)
);

-- Biography and other named entities. No image column (no depictions).
create table if not exists public.entity (
  node_id uuid primary key references public.knowledge_node(id) on delete restrict,
  category text not null check (category in ('prophet', 'companion', 'scholar', 'ruler', 'place', 'event')),
  name_en text not null,
  name_ar text,
  died_hijri integer,
  died_ce integer
);

-- Editorial ----------------------------------------------------------------

-- A reviewer is a person with a public signing key, endorsed by the root key.
-- Mirrors content/editorial/trusted-keys.json so the repository gate and the
-- database agree. The private key never enters the database.
create table if not exists public.reviewer_identity (
  id uuid primary key default gen_random_uuid(),
  key_id text not null unique,
  holder text not null,
  roles text[] not null check (roles <@ array['publisher', 'editor', 'religious_reviewer']::text[] and cardinality(roles) > 0),
  public_key text not null unique,
  endorsement_signature text not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.editorial_content (
  id uuid primary key default gen_random_uuid(),
  path text not null unique check (path ~ '^content/[a-z0-9/_-]+\.md$'),
  node_id uuid references public.knowledge_node(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.content_revision (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null references public.editorial_content(id) on delete restrict,
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  unique (content_id, sha256)
);

-- Append-only review log: the database refuses UPDATE and DELETE, which
-- closes the repository's residual risk (a deleted newest record).
create table if not exists public.review_event (
  id bigint generated always as identity primary key,
  revision_id uuid not null references public.content_revision(id) on delete restrict,
  kind text not null check (kind in ('publish', 'correction', 'withdraw')),
  record jsonb not null,
  record_digest text not null unique check (record_digest ~ '^[0-9a-f]{64}$'),
  previous_digest text references public.review_event(record_digest),
  signed_by text[] not null check (cardinality(signed_by) > 0),
  created_at timestamptz not null default now()
);

create or replace function private.review_event_append_only() returns trigger
language plpgsql as $$
begin
  raise exception 'review_event is append-only';
end $$;

drop trigger if exists review_event_no_change on public.review_event;
create trigger review_event_no_change before update or delete or truncate on public.review_event
  for each statement execute function private.review_event_append_only();

-- What an agent identity may do. Absent row = nothing. No column grants
-- publish: publishing is a signed review_event, which agents cannot sign.
create table if not exists public.agent_permission (
  agent text not null,
  action text not null check (action in ('draft_content', 'propose_edge', 'propose_word', 'read_unpublished')),
  granted_by uuid not null,
  granted_at timestamptz not null default now(),
  primary key (agent, action)
);

-- Row-level security: on everywhere; the public reads reviewed rows only.
alter table public.knowledge_node enable row level security;
alter table public.vocabulary_word enable row level security;
alter table public.knowledge_edge enable row level security;
alter table public.source enable row level security;
alter table public.node_source enable row level security;
alter table public.entity enable row level security;
alter table public.reviewer_identity enable row level security;
alter table public.editorial_content enable row level security;
alter table public.content_revision enable row level security;
alter table public.review_event enable row level security;
alter table public.agent_permission enable row level security;

drop policy if exists "reviewed nodes are public" on public.knowledge_node;
create policy "reviewed nodes are public" on public.knowledge_node for select using (review = 'reviewed');
drop policy if exists "reviewed edges are public" on public.knowledge_edge;
create policy "reviewed edges are public" on public.knowledge_edge for select using (review = 'reviewed');
drop policy if exists "words of reviewed nodes are public" on public.vocabulary_word;
create policy "words of reviewed nodes are public" on public.vocabulary_word for select
  using (exists (select 1 from public.knowledge_node n where n.id = node_id and n.review = 'reviewed'));
drop policy if exists "sources are public" on public.source;
create policy "sources are public" on public.source for select using (true);
-- reviewer_identity, editorial_content, content_revision, review_event and
-- agent_permission have no public policy: service role only until the
-- reviewer workflow is designed with the founder.
