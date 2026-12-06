-- QP-0202: knowledge library, editorial workflow, roles.
--
-- Extends the existing schema (20260814182049, 20260815100000). Nothing here
-- drops, renames or rewrites an existing table, column, policy or type.
-- journal_series is reused as the content-series table.
--
-- Rules the database enforces (not the UI):
--   * Nothing can be inserted as reviewed, by anyone, including service_role.
--     Review state changes only through public.review_knowledge(), which binds
--     the decision to a SHA-256 of the exact row content, refuses agents and
--     refuses the row's own creator. Any later content change resets the row
--     to unreviewed.
--   * No Quranic verse text is stored. kn_verse_ref holds surah/āyah numbers
--     only; text comes from the verified Quran content interface.
--   * Audit tables (review events, signed records, review log, role changes)
--     are append-only, including against service_role and TRUNCATE.
--   * The database never decides that an article is published. Signed
--     publication records are stored here, but the Ed25519 gate in
--     lib/editorial/publication.ts verifies them; a row in this database
--     confers nothing by itself.
--   * Agent identities can hold only the author and research_agent roles,
--     can submit drafts, and cannot review, approve, sign or grant.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.qp_role as enum
    ('author', 'research_agent', 'editor', 'religious_reviewer', 'publisher', 'administrator');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.actor_kind as enum ('human', 'agent');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.kn_kind as enum
    ('principle', 'word', 'root', 'verse_ref', 'hadith_ref', 'concept', 'surah',
     'figure', 'nation', 'period', 'event', 'work', 'place', 'law', 'practice');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.kn_review_state as enum ('unreviewed', 'in_review', 'reviewed', 'rejected');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.kn_provenance as enum ('human_authored', 'archive_import', 'ai_generated');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.kn_claim_kind as enum ('verified_fact', 'interpretation');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.kn_confidence as enum ('settled', 'likely', 'contested');
exception when duplicate_object then null; end $$;

-- The archive's edge types, plus the historical relations. Validation by enum.
do $$ begin
  create type public.kn_relation as enum
    ('mentions', 'commands', 'prohibits', 'explains', 'clarifies', 'fulfilled_by',
     'connected_to', 'example_of', 'contrasts_with', 'supports', 'references',
     'revealed_after', 'revealed_before', 'related_to', 'derived_from', 'contains',
     'has_root', 'teacher_of', 'authored', 'lived_in', 'occurred_in', 'during_period');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.kn_source_kind as enum ('quran', 'hadith', 'tafsir', 'lexicon', 'scholarship', 'historical');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.ed_event as enum
    ('submitted', 'editorial_approved', 'editorial_changes_requested',
     'religious_approved', 'religious_changes_requested',
     'correction_requested', 'withdrawal_requested');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.ed_record_kind as enum ('publish', 'correction', 'withdraw');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- People and roles
-- ---------------------------------------------------------------------------
create table if not exists public.actor (
  id uuid primary key references auth.users(id) on delete restrict,
  kind public.actor_kind not null,
  display_name text not null check (length(display_name) between 1 and 120),
  created_at timestamptz not null default now()
);

create table if not exists public.role_grant (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references public.actor(id) on delete restrict,
  role public.qp_role not null,
  granted_by uuid references public.actor(id) on delete restrict,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_by uuid references public.actor(id) on delete restrict,
  reason text,
  check (granted_by is null or granted_by <> actor_id),
  check ((revoked_at is null) = (revoked_by is null))
);
create unique index if not exists role_grant_one_active
  on public.role_grant(actor_id, role) where revoked_at is null;

-- Public verification keys only. Private keys never enter this database.
create table if not exists public.reviewer_key (
  key_id text primary key check (key_id ~ '^[a-z0-9][a-z0-9._-]{2,63}$'),
  actor_id uuid not null references public.actor(id) on delete restrict,
  role public.qp_role not null check (role in ('publisher', 'religious_reviewer')),
  public_key text not null unique
    check (public_key !~* 'private' and length(public_key) between 40 and 400),
  root_endorsement text not null,
  registered_by uuid not null references public.actor(id) on delete restrict,
  registered_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_by uuid references public.actor(id) on delete restrict,
  revocation_reason text,
  check (registered_by <> actor_id),
  check ((revoked_at is null) = (revoked_by is null))
);

-- ---------------------------------------------------------------------------
-- Role predicates (security definer, private schema, not exposed)
-- ---------------------------------------------------------------------------
create or replace function private.is_agent(uid uuid default auth.uid())
returns boolean language sql stable security definer
set search_path = public, pg_temp as $$
  select coalesce((select kind = 'agent' from public.actor where id = uid), false)
$$;

create or replace function private.is_human(uid uuid default auth.uid())
returns boolean language sql stable security definer
set search_path = public, pg_temp as $$
  select coalesce((select kind = 'human' from public.actor where id = uid), false)
$$;

create or replace function private.has_role(r public.qp_role, uid uuid default auth.uid())
returns boolean language sql stable security definer
set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.role_grant g
    where g.actor_id = uid and g.role = r and g.revoked_at is null
  )
$$;

create or replace function private.is_staff(uid uuid default auth.uid())
returns boolean language sql stable security definer
set search_path = public, pg_temp as $$
  select exists (select 1 from public.role_grant g where g.actor_id = uid and g.revoked_at is null)
$$;

create or replace function private.can_submit(uid uuid default auth.uid())
returns boolean language sql stable security definer
set search_path = public, pg_temp as $$
  select private.has_role('author', uid) or private.has_role('research_agent', uid)
      or private.has_role('editor', uid)
$$;

-- Agents may hold only author/research_agent; a grant is never self-made;
-- grants are revoked, never deleted or rewritten.
create or replace function private.role_grant_guard()
returns trigger language plpgsql security definer
set search_path = public, pg_temp as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'role grants are revoked, never deleted';
  end if;
  if tg_op = 'INSERT' then
    if private.is_agent(new.actor_id) and new.role not in ('author', 'research_agent') then
      raise exception 'agent identities may hold only author or research_agent';
    end if;
    if new.revoked_at is not null then
      raise exception 'a grant cannot be created revoked';
    end if;
    return new;
  end if;
  -- UPDATE: only revocation, once.
  if old.revoked_at is not null then
    raise exception 'a revoked grant is final; create a new grant instead';
  end if;
  if (to_jsonb(new) - array['revoked_at', 'revoked_by', 'reason'])
     is distinct from (to_jsonb(old) - array['revoked_at', 'revoked_by', 'reason']) then
    raise exception 'only revocation may change a role grant';
  end if;
  return new;
end $$;

drop trigger if exists role_grant_guard on public.role_grant;
create trigger role_grant_guard before insert or update or delete on public.role_grant
  for each row execute function private.role_grant_guard();

create or replace function private.reviewer_key_guard()
returns trigger language plpgsql security definer
set search_path = public, pg_temp as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'reviewer keys are revoked, never deleted';
  end if;
  if tg_op = 'INSERT' then
    if not private.is_human(new.actor_id) then
      raise exception 'only a human identity can hold a signing key';
    end if;
    if new.revoked_at is not null then
      raise exception 'a key cannot be registered revoked';
    end if;
    return new;
  end if;
  if old.revoked_at is not null then
    raise exception 'a revoked key stays revoked';
  end if;
  if (to_jsonb(new) - array['revoked_at', 'revoked_by', 'revocation_reason'])
     is distinct from (to_jsonb(old) - array['revoked_at', 'revoked_by', 'revocation_reason']) then
    raise exception 'only revocation may change a reviewer key';
  end if;
  return new;
end $$;

drop trigger if exists reviewer_key_guard on public.reviewer_key;
create trigger reviewer_key_guard before insert or update or delete on public.reviewer_key
  for each row execute function private.reviewer_key_guard();

-- ---------------------------------------------------------------------------
-- Knowledge library
-- ---------------------------------------------------------------------------
create table if not exists public.kn_import_batch (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  source_revision text not null,
  report jsonb not null,
  created_by uuid references public.actor(id) on delete restrict,
  created_at timestamptz not null default now(),
  rolled_back_at timestamptz
);

-- One graph. graph_id is the archive id (c:mizan, v:55:7-9) and never changes.
create table if not exists public.kn_node (
  graph_id text primary key check (graph_id ~ '^[a-z]{1,4}:[A-Za-z0-9._:-]{1,80}$'),
  kind public.kn_kind not null,
  slug text unique check (slug is null or slug ~ '^[a-z0-9-]{1,80}$'),
  title_en text not null check (length(title_en) between 1 and 200),
  -- A short Arabic label (a word or name), never a passage.
  arabic_label text check (arabic_label is null or length(arabic_label) <= 40),
  transliteration text check (transliteration is null or length(transliteration) <= 80),
  summary text,
  provenance public.kn_provenance not null,
  import_batch uuid references public.kn_import_batch(id) on delete restrict,
  created_by uuid references public.actor(id) on delete restrict,
  review_state public.kn_review_state not null default 'unreviewed',
  reviewed_by uuid references public.actor(id) on delete restrict,
  reviewed_at timestamptz,
  reviewed_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (kind <> 'verse_ref' or (arabic_label is null and summary is null))
);

create table if not exists public.kn_root (
  graph_id text primary key references public.kn_node(graph_id) on delete restrict,
  letters text not null unique check (length(letters) between 2 and 12)
);

create table if not exists public.kn_word (
  graph_id text primary key references public.kn_node(graph_id) on delete restrict,
  arabic text not null check (length(arabic) <= 40),
  transliteration text not null,
  root_id text references public.kn_root(graph_id) on delete restrict,
  gloss_en text,
  occurrences integer check (occurrences is null or occurrences >= 0),
  occurrences_verified_by text,
  check (occurrences is null or occurrences_verified_by is not null)
);

-- Numbers only. There is deliberately no text column.
create table if not exists public.kn_verse_ref (
  graph_id text primary key references public.kn_node(graph_id) on delete restrict,
  surah smallint not null check (surah between 1 and 114),
  ayah_from smallint not null check (ayah_from between 1 and 286),
  ayah_to smallint not null check (ayah_to between 1 and 286),
  check (ayah_to >= ayah_from),
  check (graph_id = 'v:' || surah || ':' || ayah_from
         || case when ayah_to > ayah_from then '-' || ayah_to else '' end)
);

create table if not exists public.kn_historical (
  graph_id text primary key references public.kn_node(graph_id) on delete restrict,
  born_ah smallint, died_ah smallint,
  start_ce smallint, end_ce smallint,
  place_id text references public.kn_node(graph_id) on delete restrict,
  dates_basis text,
  check ((born_ah is null and died_ah is null and start_ce is null and end_ce is null)
         or dates_basis is not null)
);

create table if not exists public.kn_edge (
  id uuid primary key default gen_random_uuid(),
  archive_edge_id text unique,
  from_id text not null references public.kn_node(graph_id) on delete restrict,
  to_id text not null references public.kn_node(graph_id) on delete restrict,
  relation public.kn_relation not null,
  confidence public.kn_confidence not null,
  basis text not null check (length(basis) between 3 and 2000),
  claim_kind public.kn_claim_kind not null default 'interpretation',
  provenance public.kn_provenance not null,
  import_batch uuid references public.kn_import_batch(id) on delete restrict,
  created_by uuid references public.actor(id) on delete restrict,
  review_state public.kn_review_state not null default 'unreviewed',
  reviewed_by uuid references public.actor(id) on delete restrict,
  reviewed_at timestamptz,
  reviewed_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (from_id <> to_id),
  unique (from_id, to_id, relation)
);

create table if not exists public.kn_source (
  id uuid primary key default gen_random_uuid(),
  kind public.kn_source_kind not null,
  citation text not null check (length(citation) between 3 and 400),
  url text check (url is null or url ~ '^https://'),
  provenance public.kn_provenance not null,
  import_batch uuid references public.kn_import_batch(id) on delete restrict,
  created_by uuid references public.actor(id) on delete restrict,
  review_state public.kn_review_state not null default 'unreviewed',
  reviewed_by uuid references public.actor(id) on delete restrict,
  reviewed_at timestamptz,
  reviewed_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (kind, citation)
);

create table if not exists public.kn_node_source (
  node_id text not null references public.kn_node(graph_id) on delete restrict,
  source_id uuid not null references public.kn_source(id) on delete restrict,
  locator text,
  primary key (node_id, source_id)
);

-- Research notes. Interpretation is kept apart from verified fact.
create table if not exists public.kn_note (
  id uuid primary key default gen_random_uuid(),
  node_id text not null references public.kn_node(graph_id) on delete restrict,
  body text not null check (length(body) between 1 and 20000),
  claim_kind public.kn_claim_kind not null,
  provenance public.kn_provenance not null,
  created_by uuid references public.actor(id) on delete restrict,
  review_state public.kn_review_state not null default 'unreviewed',
  reviewed_by uuid references public.actor(id) on delete restrict,
  reviewed_at timestamptz,
  reviewed_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists kn_edge_from_idx on public.kn_edge(from_id);
create index if not exists kn_edge_to_idx on public.kn_edge(to_id);
create index if not exists kn_word_root_idx on public.kn_word(root_id);
create index if not exists kn_note_node_idx on public.kn_note(node_id);
create index if not exists kn_node_source_source_idx on public.kn_node_source(source_id);

create table if not exists public.kn_review_log (
  id bigint generated always as identity primary key,
  target_table text not null,
  target_key text not null,
  content_hash text not null,
  decision public.kn_review_state not null,
  reviewer_id uuid not null references public.actor(id) on delete restrict,
  reviewer_role public.qp_role not null,
  note text,
  created_at timestamptz not null default now()
);

-- Content hash: everything except review bookkeeping and timestamps.
create or replace function private.kn_hash(j jsonb)
returns text language sql immutable
set search_path = public, extensions, pg_temp as $$
  select encode(extensions.digest(convert_to(
    (j - array['review_state', 'reviewed_by', 'reviewed_at', 'reviewed_hash',
               'created_at', 'updated_at'])::text, 'UTF8'), 'sha256'), 'hex')
$$;

-- Insert: always unreviewed, creator recorded. Update: content change resets
-- review; review columns move only inside review_knowledge().
create or replace function private.kn_review_guard()
returns trigger language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  in_review_ctx boolean := coalesce(current_setting('qp.review_ctx', true), '') = 'on';
begin
  if tg_op = 'DELETE' then
    if coalesce(current_setting('qp.rollback_ctx', true), '') = 'on' then
      return old;
    end if;
    raise exception 'knowledge records are not deleted; reject or roll back the import batch';
  end if;
  if tg_op = 'INSERT' then
    new.review_state := 'unreviewed';
    new.reviewed_by := null; new.reviewed_at := null; new.reviewed_hash := null;
    if auth.uid() is not null then
      new.created_by := auth.uid();
    end if;
    if private.is_agent(auth.uid()) and new.provenance <> 'ai_generated' then
      raise exception 'agent submissions are recorded as ai_generated';
    end if;
    return new;
  end if;
  new.updated_at := now();
  if in_review_ctx then
    return new;
  end if;
  if new.created_by is distinct from old.created_by or new.provenance is distinct from old.provenance then
    raise exception 'creator and provenance are fixed';
  end if;
  if (new.review_state, new.reviewed_by, new.reviewed_at, new.reviewed_hash)
     is distinct from (old.review_state, old.reviewed_by, old.reviewed_at, old.reviewed_hash) then
    raise exception 'review state changes only through review_knowledge()';
  end if;
  if private.kn_hash(to_jsonb(new)) <> private.kn_hash(to_jsonb(old)) then
    new.review_state := 'unreviewed';
    new.reviewed_by := null; new.reviewed_at := null; new.reviewed_hash := null;
  end if;
  return new;
end $$;

do $$ declare t text; begin
  foreach t in array array['kn_node', 'kn_edge', 'kn_source', 'kn_note'] loop
    execute format('drop trigger if exists %1$s_review_guard on public.%1$s', t);
    execute format('create trigger %1$s_review_guard before insert or update or delete on public.%1$s
                    for each row execute function private.kn_review_guard()', t);
  end loop;
end $$;

-- Detail tables follow their node: editing them resets the node's review.
create or replace function private.kn_detail_guard()
returns trigger language plpgsql security definer
set search_path = public, pg_temp as $$
declare gid text := coalesce(new.graph_id, old.graph_id);
begin
  if tg_op = 'DELETE' and coalesce(current_setting('qp.rollback_ctx', true), '') <> 'on' then
    raise exception 'knowledge records are not deleted';
  end if;
  if tg_op <> 'INSERT' then
    perform set_config('qp.review_ctx', 'on', true);
    update public.kn_node set review_state = 'unreviewed', reviewed_by = null,
      reviewed_at = null, reviewed_hash = null
      where graph_id = gid and review_state <> 'unreviewed';
    perform set_config('qp.review_ctx', '', true);
  end if;
  return coalesce(new, old);
end $$;

do $$ declare t text; begin
  foreach t in array array['kn_root', 'kn_word', 'kn_verse_ref', 'kn_historical'] loop
    execute format('drop trigger if exists %1$s_detail_guard on public.%1$s', t);
    execute format('create trigger %1$s_detail_guard before insert or update or delete on public.%1$s
                    for each row execute function private.kn_detail_guard()', t);
  end loop;
end $$;

-- The node hash includes its detail row, so a review covers both.
create or replace function private.kn_node_hash(gid text)
returns text language sql stable security definer
set search_path = public, pg_temp as $$
  select private.kn_hash(
    to_jsonb(n)
    || jsonb_build_object('detail', coalesce(
         (select to_jsonb(r) from public.kn_root r where r.graph_id = gid),
         (select to_jsonb(w) from public.kn_word w where w.graph_id = gid),
         (select to_jsonb(v) from public.kn_verse_ref v where v.graph_id = gid),
         (select to_jsonb(h) from public.kn_historical h where h.graph_id = gid))))
  from public.kn_node n where n.graph_id = gid
$$;

create or replace function public.knowledge_hash(p_table text, p_key text)
returns text language plpgsql stable security definer
set search_path = public, pg_temp as $$
declare h text;
begin
  if not private.is_staff() then
    raise exception 'staff only';
  end if;
  case p_table
    when 'kn_node' then h := private.kn_node_hash(p_key);
    when 'kn_edge' then select private.kn_hash(to_jsonb(e)) into h from public.kn_edge e where e.id = p_key::uuid;
    when 'kn_source' then select private.kn_hash(to_jsonb(s)) into h from public.kn_source s where s.id = p_key::uuid;
    when 'kn_note' then select private.kn_hash(to_jsonb(x)) into h from public.kn_note x where x.id = p_key::uuid;
    else raise exception 'unknown table %', p_table;
  end case;
  return h;
end $$;

-- The only way to change review state. Human, role-bearing, not the creator,
-- bound to the hash the reviewer saw. Religious content needs a religious
-- reviewer: verse/hadith nodes, edges touching them, interpretive notes.
create or replace function public.review_knowledge(
  p_table text, p_key text, p_expected_hash text, p_decision public.kn_review_state, p_note text default null)
returns text language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  current_hash text;
  creator uuid;
  religious boolean := false;
  acting_role public.qp_role;
begin
  if uid is null or not private.is_human(uid) then
    raise exception 'only a signed-in human reviewer can review';
  end if;
  if p_decision not in ('in_review', 'reviewed', 'rejected') then
    raise exception 'decision must be in_review, reviewed or rejected';
  end if;
  current_hash := public.knowledge_hash(p_table, p_key);
  if current_hash is null then
    raise exception 'no such record';
  end if;
  if current_hash <> p_expected_hash then
    raise exception 'record changed since it was read (hash mismatch); re-read and review again';
  end if;

  case p_table
    when 'kn_node' then
      select created_by, kind in ('verse_ref', 'hadith_ref') into creator, religious
        from public.kn_node where graph_id = p_key;
    when 'kn_edge' then
      select e.created_by,
             exists (select 1 from public.kn_node n where n.graph_id in (e.from_id, e.to_id)
                     and n.kind in ('verse_ref', 'hadith_ref'))
        into creator, religious from public.kn_edge e where e.id = p_key::uuid;
    when 'kn_source' then
      select created_by, kind in ('quran', 'hadith', 'tafsir') into creator, religious
        from public.kn_source where id = p_key::uuid;
    when 'kn_note' then
      select created_by, claim_kind = 'interpretation' into creator, religious
        from public.kn_note where id = p_key::uuid;
  end case;

  if creator is not null and creator = uid then
    raise exception 'a reviewer cannot review their own record';
  end if;
  if religious then
    if not private.has_role('religious_reviewer', uid) then
      raise exception 'this record needs a religious reviewer';
    end if;
    acting_role := 'religious_reviewer';
  elsif private.has_role('editor', uid) then
    acting_role := 'editor';
  elsif private.has_role('religious_reviewer', uid) then
    acting_role := 'religious_reviewer';
  else
    raise exception 'reviewing needs the editor or religious_reviewer role';
  end if;

  perform set_config('qp.review_ctx', 'on', true);
  execute format(
    'update public.%I set review_state = $1, reviewed_by = $2, reviewed_at = now(), reviewed_hash = $3 where %s',
    p_table, case when p_table = 'kn_node' then 'graph_id = $4' else 'id = $4::uuid' end)
    using p_decision, case when p_decision = 'in_review' then null else uid end,
          case when p_decision = 'in_review' then null else current_hash end, p_key;
  perform set_config('qp.review_ctx', '', true);

  insert into public.kn_review_log(target_table, target_key, content_hash, decision, reviewer_id, reviewer_role, note)
  values (p_table, p_key, current_hash, p_decision, uid, acting_role, p_note);
  return current_hash;
end $$;

-- Public view of the proposed (unreviewed) archive links for a node: ids,
-- relation, confidence and the target's title only. Labelled by the caller.
create or replace function public.proposed_links(p_graph_id text)
returns table (from_id text, to_id text, relation public.kn_relation,
               confidence public.kn_confidence, other_title text, review_state public.kn_review_state)
language sql stable security definer
set search_path = public, pg_temp as $$
  select e.from_id, e.to_id, e.relation, e.confidence, o.title_en, e.review_state
  from public.kn_edge e
  join public.kn_node o on o.graph_id = case when e.from_id = p_graph_id then e.to_id else e.from_id end
  where (e.from_id = p_graph_id or e.to_id = p_graph_id)
    and e.review_state in ('unreviewed', 'in_review')
    and e.provenance = 'archive_import'
  order by e.relation, o.title_en
$$;

-- Roll back an import batch: only rows still unreviewed and never touched by
-- a review. Administrator only.
create or replace function public.rollback_import(p_batch uuid)
returns jsonb language plpgsql security definer
set search_path = public, pg_temp as $$
declare n_edges int; n_nodes int; n_sources int;
begin
  if not ((private.is_human() and private.has_role('administrator')) or auth.role() = 'service_role') then
    raise exception 'administrator or the operator (service role) only';
  end if;
  if exists (select 1 from public.kn_node where import_batch = p_batch and review_state <> 'unreviewed')
     or exists (select 1 from public.kn_edge where import_batch = p_batch and review_state <> 'unreviewed')
     or exists (select 1 from public.kn_review_log l join public.kn_node n on l.target_key = n.graph_id
                where n.import_batch = p_batch)
     or exists (select 1 from public.kn_note x join public.kn_node n on n.graph_id = x.node_id
                where n.import_batch = p_batch and (x.review_state <> 'unreviewed' or x.provenance <> 'ai_generated' and x.created_by is not null)) then
    raise exception 'batch has reviewed records; reject them individually instead';
  end if;
  perform set_config('qp.rollback_ctx', 'on', true);
  delete from public.kn_edge where import_batch = p_batch;
  get diagnostics n_edges = row_count;
  delete from public.kn_note where node_id in (select graph_id from public.kn_node where import_batch = p_batch);
  delete from public.kn_node_source where node_id in (select graph_id from public.kn_node where import_batch = p_batch);
  delete from public.kn_word where graph_id in (select graph_id from public.kn_node where import_batch = p_batch);
  delete from public.kn_root where graph_id in (select graph_id from public.kn_node where import_batch = p_batch);
  delete from public.kn_verse_ref where graph_id in (select graph_id from public.kn_node where import_batch = p_batch);
  delete from public.kn_historical where graph_id in (select graph_id from public.kn_node where import_batch = p_batch);
  delete from public.kn_node where import_batch = p_batch;
  get diagnostics n_nodes = row_count;
  delete from public.kn_source where import_batch = p_batch
    and not exists (select 1 from public.kn_node_source ns where ns.source_id = kn_source.id);
  get diagnostics n_sources = row_count;
  perform set_config('qp.rollback_ctx', '', true);
  update public.kn_import_batch set rolled_back_at = now() where id = p_batch;
  return jsonb_build_object('edges', n_edges, 'nodes', n_nodes, 'sources', n_sources);
end $$;

-- ---------------------------------------------------------------------------
-- Editorial workflow (journal_series is the content-series table)
-- ---------------------------------------------------------------------------
create table if not exists public.ed_article (
  id uuid primary key default gen_random_uuid(),
  path text not null unique check (path ~ '^content/journal/(published|drafts)/[a-z0-9-]+\.md$'),
  slug text not null check (slug ~ '^[a-z0-9-]{1,120}$'),
  series_id uuid references public.journal_series(id) on delete restrict,
  journal_entry_id uuid references public.journal_entry(id) on delete restrict,
  title text not null,
  cites_scripture boolean not null default true,
  created_by uuid references public.actor(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.ed_revision (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references public.ed_article(id) on delete restrict,
  parent_id uuid references public.ed_revision(id) on delete restrict,
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  body_md text not null,
  submitted_by uuid not null references public.actor(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (article_id, sha256),
  check (sha256 = encode(extensions.digest(convert_to(body_md, 'UTF8'), 'sha256'), 'hex'))
);

create table if not exists public.ed_review_event (
  id bigint generated always as identity primary key,
  revision_id uuid not null references public.ed_revision(id) on delete restrict,
  revision_sha256 text not null,
  event public.ed_event not null,
  actor_id uuid not null references public.actor(id) on delete restrict,
  acting_role public.qp_role not null,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.ed_correction (
  id uuid primary key default gen_random_uuid(),
  revision_id uuid not null references public.ed_revision(id) on delete restrict,
  requested_by uuid not null references public.actor(id) on delete restrict,
  body text not null,
  created_at timestamptz not null default now()
);

-- Signed publication/correction/withdrawal records, produced offline by the
-- key holders and stored here. Storage confers nothing: the build verifies.
create table if not exists public.ed_signed_record (
  id bigint generated always as identity primary key,
  revision_id uuid references public.ed_revision(id) on delete restrict,
  kind public.ed_record_kind not null,
  record jsonb not null,
  record_digest text not null unique,
  -- Chain fields, read from the signed record itself so they cannot disagree.
  path text generated always as (record->>'path') stored,
  previous text generated always as (record->>'previous') stored,
  stored_by uuid not null references public.actor(id) on delete restrict,
  created_at timestamptz not null default now(),
  check (record->>'kind' = kind::text),
  check (path ~ '^content/journal/published/[a-z0-9-]+\.md$'),
  check (previous is null or previous ~ '^[0-9a-f]{64}$')
);
-- One genesis per file, and one successor per record: no forks.
create unique index if not exists ed_signed_record_one_genesis on public.ed_signed_record(path) where previous is null;
create unique index if not exists ed_signed_record_one_successor on public.ed_signed_record(previous) where previous is not null;

create index if not exists ed_revision_article_idx on public.ed_revision(article_id);
create index if not exists ed_review_event_revision_idx on public.ed_review_event(revision_id);

-- Review events: bound to the revision's exact hash, role checked, no
-- self-approval, agents may only submit.
create or replace function private.ed_review_event_guard()
returns trigger language plpgsql security definer
set search_path = public, pg_temp as $$
declare rev public.ed_revision;
begin
  select * into rev from public.ed_revision where id = new.revision_id;
  if rev.id is null then raise exception 'no such revision'; end if;
  if new.revision_sha256 <> rev.sha256 then
    raise exception 'event is bound to a different revision (sha256 mismatch)';
  end if;
  if auth.uid() is not null and new.actor_id <> auth.uid() then
    raise exception 'events are recorded under the caller''s own identity';
  end if;
  if not private.has_role(new.acting_role, new.actor_id) then
    raise exception 'actor does not hold an active % role', new.acting_role;
  end if;
  if private.is_agent(new.actor_id) and new.event <> 'submitted' then
    raise exception 'agents may only submit';
  end if;
  case new.event
    when 'submitted' then
      if new.actor_id <> rev.submitted_by then raise exception 'only the submitter submits'; end if;
    when 'editorial_approved', 'editorial_changes_requested' then
      if new.acting_role <> 'editor' then raise exception 'editorial decisions need the editor role'; end if;
    when 'religious_approved', 'religious_changes_requested' then
      if new.acting_role <> 'religious_reviewer' then raise exception 'religious decisions need the religious_reviewer role'; end if;
    when 'withdrawal_requested' then
      if new.acting_role not in ('editor', 'publisher', 'religious_reviewer') then
        raise exception 'withdrawal needs an editor, publisher or religious reviewer';
      end if;
    else null;
  end case;
  if new.event in ('editorial_approved', 'religious_approved') and new.actor_id = rev.submitted_by then
    raise exception 'nobody approves their own revision';
  end if;
  return new;
end $$;

drop trigger if exists ed_review_event_guard on public.ed_review_event;
create trigger ed_review_event_guard before insert on public.ed_review_event
  for each row execute function private.ed_review_event_guard();

create or replace function private.ed_revision_guard()
returns trigger language plpgsql security definer
set search_path = public, pg_temp as $$
begin
  if auth.uid() is not null and new.submitted_by <> auth.uid() then
    raise exception 'a revision is submitted under the caller''s own identity';
  end if;
  return new;
end $$;

drop trigger if exists ed_revision_guard on public.ed_revision;
create trigger ed_revision_guard before insert on public.ed_revision
  for each row execute function private.ed_revision_guard();

create or replace function private.ed_signed_record_guard()
returns trigger language plpgsql security definer
set search_path = public, pg_temp as $$
begin
  if not (private.is_human(new.stored_by) and private.has_role('publisher', new.stored_by)) then
    raise exception 'only a human publisher stores signed records';
  end if;
  if auth.uid() is not null and new.stored_by <> auth.uid() then
    raise exception 'stored under the caller''s own identity';
  end if;
  if new.record_digest !~ '^[0-9a-f]{64}$' then
    raise exception 'record_digest must be a sha256 hex digest';
  end if;
  -- The predecessor must be a stored record for the same file.
  if new.record->>'previous' is not null and not exists (
       select 1 from public.ed_signed_record p
       where p.record_digest = new.record->>'previous' and p.path = new.record->>'path') then
    raise exception 'previous record is not a stored record for the same file';
  end if;
  -- Bound to the revision it signs, when one is given.
  if new.revision_id is not null and not exists (
       select 1 from public.ed_revision r join public.ed_article a on a.id = r.article_id
       where r.id = new.revision_id and r.sha256 = new.record->>'sha256' and a.path = new.record->>'path') then
    raise exception 'signed record does not match the revision''s file and hash';
  end if;
  return new;
end $$;

drop trigger if exists ed_signed_record_guard on public.ed_signed_record;
create trigger ed_signed_record_guard before insert on public.ed_signed_record
  for each row execute function private.ed_signed_record_guard();

-- Append-only, for everyone (service_role included), and no TRUNCATE.
create or replace function private.append_only()
returns trigger language plpgsql as $$
begin
  raise exception '% is append-only', tg_table_name;
end $$;

do $$ declare t text; begin
  foreach t in array array['ed_revision', 'ed_review_event', 'ed_signed_record', 'ed_correction', 'kn_review_log'] loop
    execute format('drop trigger if exists %1$s_append_only on public.%1$s', t);
    execute format('create trigger %1$s_append_only before update or delete on public.%1$s
                    for each row execute function private.append_only()', t);
    execute format('drop trigger if exists %1$s_no_truncate on public.%1$s', t);
    execute format('create trigger %1$s_no_truncate before truncate on public.%1$s
                    for each statement execute function private.append_only()', t);
  end loop;
  foreach t in array array['role_grant', 'reviewer_key', 'actor'] loop
    execute format('drop trigger if exists %1$s_no_truncate on public.%1$s', t);
    execute format('create trigger %1$s_no_truncate before truncate on public.%1$s
                    for each statement execute function private.append_only()', t);
  end loop;
end $$;

-- Advisory eligibility. The signed gate in the build is authoritative; this
-- view only shows what the workflow has recorded for each revision.
create or replace view public.ed_revision_status with (security_invoker = true) as
select r.id as revision_id, a.path, r.sha256, r.created_at, r.submitted_by,
  exists (select 1 from public.ed_review_event e where e.revision_id = r.id and e.event = 'editorial_approved') as editorial_approved,
  (not a.cites_scripture) or exists (select 1 from public.ed_review_event e where e.revision_id = r.id and e.event = 'religious_approved') as religious_ok,
  exists (select 1 from public.ed_review_event e where e.revision_id = r.id
          and e.event in ('editorial_changes_requested', 'religious_changes_requested', 'correction_requested')) as changes_requested,
  exists (select 1 from public.ed_review_event e where e.revision_id = r.id and e.event = 'withdrawal_requested') as withdrawal_requested,
  (select count(*) from public.ed_signed_record s where s.revision_id = r.id and s.kind = 'publish') as signed_records
from public.ed_revision r join public.ed_article a on a.id = r.article_id;

-- ---------------------------------------------------------------------------
-- Agent task status (Hermes and others): read own tasks, report validation.
-- ---------------------------------------------------------------------------
create table if not exists public.agent_task (
  id uuid primary key default gen_random_uuid(),
  assignee_id uuid not null references public.actor(id) on delete restrict,
  title text not null,
  status text not null default 'assigned'
    check (status in ('assigned', 'in_progress', 'submitted', 'validation_failed', 'done', 'cancelled')),
  validation jsonb,
  created_by uuid not null references public.actor(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function private.agent_task_guard()
returns trigger language plpgsql security definer
set search_path = public, pg_temp as $$
begin
  if tg_op = 'DELETE' then raise exception 'tasks are cancelled, not deleted'; end if;
  if private.is_agent(auth.uid()) then
    if (to_jsonb(new) - array['status', 'validation', 'updated_at'])
       is distinct from (to_jsonb(old) - array['status', 'validation', 'updated_at']) then
      raise exception 'an agent may change only status and validation';
    end if;
    if new.status not in ('in_progress', 'submitted', 'validation_failed') then
      raise exception 'an agent cannot mark a task %', new.status;
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists agent_task_guard on public.agent_task;
create trigger agent_task_guard before update or delete on public.agent_task
  for each row execute function private.agent_task_guard();

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------
do $$ declare t text; begin
  foreach t in array array['actor', 'role_grant', 'reviewer_key', 'kn_import_batch', 'kn_node', 'kn_root',
    'kn_word', 'kn_verse_ref', 'kn_historical', 'kn_edge', 'kn_source', 'kn_node_source', 'kn_note',
    'kn_review_log', 'ed_article', 'ed_revision', 'ed_review_event', 'ed_correction',
    'ed_signed_record', 'agent_task'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke truncate, references, trigger on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- Privileges are granted explicitly, as in the earlier migrations. No role
-- gets DELETE or TRUNCATE on any of these tables; RLS narrows the rest.
grant select on public.kn_node, public.kn_root, public.kn_word, public.kn_verse_ref,
  public.kn_historical, public.kn_edge, public.kn_source, public.kn_node_source, public.kn_note to anon;
grant select on public.actor, public.role_grant, public.reviewer_key, public.kn_import_batch,
  public.kn_node, public.kn_root, public.kn_word, public.kn_verse_ref, public.kn_historical,
  public.kn_edge, public.kn_source, public.kn_node_source, public.kn_note, public.kn_review_log,
  public.ed_article, public.ed_revision, public.ed_review_event, public.ed_correction,
  public.ed_signed_record, public.agent_task, public.ed_revision_status to authenticated;
grant insert on public.actor, public.role_grant, public.reviewer_key,
  public.kn_node, public.kn_root, public.kn_word, public.kn_verse_ref, public.kn_historical,
  public.kn_edge, public.kn_source, public.kn_node_source, public.kn_note,
  public.ed_article, public.ed_revision, public.ed_review_event, public.ed_correction,
  public.ed_signed_record, public.agent_task to authenticated;
grant update on public.role_grant, public.reviewer_key, public.kn_node, public.kn_root, public.kn_word,
  public.kn_verse_ref, public.kn_historical, public.kn_edge, public.kn_source, public.kn_note,
  public.agent_task to authenticated;
-- The operator (service role) runs imports: read, insert, update; never delete.
grant select, insert, update on public.actor, public.role_grant, public.reviewer_key, public.kn_import_batch,
  public.kn_node, public.kn_root, public.kn_word, public.kn_verse_ref, public.kn_historical,
  public.kn_edge, public.kn_source, public.kn_node_source, public.kn_note, public.kn_review_log,
  public.ed_article, public.ed_revision, public.ed_review_event, public.ed_correction,
  public.ed_signed_record, public.agent_task to service_role;
grant select on public.ed_revision_status to service_role;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;
revoke all on all functions in schema private from public;
grant execute on all functions in schema private to anon, authenticated, service_role;

-- People and roles: staff read; administrators (human) manage; no self-grant.
create policy "staff read actors" on public.actor for select to authenticated using (private.is_staff() or id = auth.uid());
create policy "admin adds actors" on public.actor for insert to authenticated
  with check (private.is_human() and private.has_role('administrator'));
create policy "staff read grants" on public.role_grant for select to authenticated using (private.is_staff());
create policy "admin grants roles" on public.role_grant for insert to authenticated
  with check (private.is_human() and private.has_role('administrator') and granted_by = auth.uid() and actor_id <> auth.uid());
create policy "admin revokes roles" on public.role_grant for update to authenticated
  using (private.is_human() and private.has_role('administrator'))
  with check (revoked_by = auth.uid());
create policy "staff read keys" on public.reviewer_key for select to authenticated using (private.is_staff());
create policy "admin registers keys" on public.reviewer_key for insert to authenticated
  with check (private.is_human() and private.has_role('administrator') and registered_by = auth.uid());
create policy "admin revokes keys" on public.reviewer_key for update to authenticated
  using (private.is_human() and private.has_role('administrator'))
  with check (revoked_by = auth.uid());

-- Knowledge: the public reads reviewed records only; staff read everything.
create policy "public reads reviewed nodes" on public.kn_node for select to anon, authenticated
  using (review_state = 'reviewed' or private.is_staff());
create policy "submitters add nodes" on public.kn_node for insert to authenticated with check (private.can_submit());
create policy "editors edit nodes" on public.kn_node for update to authenticated
  using (private.has_role('editor')) with check (private.has_role('editor'));

do $$ declare t text; begin
  foreach t in array array['kn_root', 'kn_word', 'kn_verse_ref', 'kn_historical'] loop
    execute format($p$create policy "public reads reviewed %1$s" on public.%1$s for select to anon, authenticated
      using (private.is_staff() or exists (select 1 from public.kn_node n where n.graph_id = %1$s.graph_id and n.review_state = 'reviewed'))$p$, t);
    execute format($p$create policy "submitters add %1$s" on public.%1$s for insert to authenticated with check (private.can_submit())$p$, t);
    execute format($p$create policy "editors edit %1$s" on public.%1$s for update to authenticated
      using (private.has_role('editor')) with check (private.has_role('editor'))$p$, t);
  end loop;
end $$;

create policy "public reads reviewed edges" on public.kn_edge for select to anon, authenticated
  using (private.is_staff() or (review_state = 'reviewed'
    and exists (select 1 from public.kn_node a where a.graph_id = from_id and a.review_state = 'reviewed')
    and exists (select 1 from public.kn_node b where b.graph_id = to_id and b.review_state = 'reviewed')));
create policy "submitters add edges" on public.kn_edge for insert to authenticated with check (private.can_submit());
create policy "editors edit edges" on public.kn_edge for update to authenticated
  using (private.has_role('editor')) with check (private.has_role('editor'));

create policy "public reads reviewed sources" on public.kn_source for select to anon, authenticated
  using (review_state = 'reviewed' or private.is_staff());
create policy "submitters add sources" on public.kn_source for insert to authenticated with check (private.can_submit());
create policy "editors edit sources" on public.kn_source for update to authenticated
  using (private.has_role('editor')) with check (private.has_role('editor'));

create policy "public reads reviewed node sources" on public.kn_node_source for select to anon, authenticated
  using (private.is_staff() or (
    exists (select 1 from public.kn_node n where n.graph_id = node_id and n.review_state = 'reviewed')
    and exists (select 1 from public.kn_source s where s.id = source_id and s.review_state = 'reviewed')));
create policy "submitters link sources" on public.kn_node_source for insert to authenticated with check (private.can_submit());

create policy "public reads reviewed notes" on public.kn_note for select to anon, authenticated
  using (private.is_staff() or (review_state = 'reviewed'
    and exists (select 1 from public.kn_node n where n.graph_id = node_id and n.review_state = 'reviewed')));
create policy "submitters add notes" on public.kn_note for insert to authenticated with check (private.can_submit());
create policy "editors edit notes" on public.kn_note for update to authenticated
  using (private.has_role('editor')) with check (private.has_role('editor'));

create policy "staff read review log" on public.kn_review_log for select to authenticated using (private.is_staff());
create policy "staff read import batches" on public.kn_import_batch for select to authenticated using (private.is_staff());

-- Editorial: staff only. Nothing editorial is public through the database.
create policy "staff read articles" on public.ed_article for select to authenticated using (private.is_staff());
create policy "submitters add articles" on public.ed_article for insert to authenticated
  with check (private.can_submit() and created_by = auth.uid());
create policy "staff read revisions" on public.ed_revision for select to authenticated using (private.is_staff());
create policy "submitters add revisions" on public.ed_revision for insert to authenticated
  with check (private.can_submit() and submitted_by = auth.uid());
create policy "staff read review events" on public.ed_review_event for select to authenticated using (private.is_staff());
create policy "staff record review events" on public.ed_review_event for insert to authenticated
  with check (private.is_staff() and actor_id = auth.uid());
create policy "staff read corrections" on public.ed_correction for select to authenticated using (private.is_staff());
create policy "staff request corrections" on public.ed_correction for insert to authenticated
  with check (private.is_human() and (private.has_role('editor') or private.has_role('religious_reviewer')
    or private.has_role('publisher')) and requested_by = auth.uid());
create policy "staff read signed records" on public.ed_signed_record for select to authenticated using (private.is_staff());
create policy "publishers store signed records" on public.ed_signed_record for insert to authenticated
  with check (private.is_human() and private.has_role('publisher') and stored_by = auth.uid());

create policy "agents read own tasks" on public.agent_task for select to authenticated
  using (assignee_id = auth.uid() or (private.is_human() and private.is_staff()));
create policy "editors assign tasks" on public.agent_task for insert to authenticated
  with check (private.is_human() and private.has_role('editor') and created_by = auth.uid());
create policy "assignee or editor updates task" on public.agent_task for update to authenticated
  using (assignee_id = auth.uid() or (private.is_human() and private.has_role('editor')))
  with check (assignee_id = auth.uid() or (private.is_human() and private.has_role('editor')));

-- RPC surface: anon may call only proposed_links.
revoke execute on function public.review_knowledge(text, text, text, public.kn_review_state, text) from public, anon;
revoke execute on function public.knowledge_hash(text, text) from public, anon;
revoke execute on function public.rollback_import(uuid) from public, anon;
grant execute on function public.review_knowledge(text, text, text, public.kn_review_state, text) to authenticated;
grant execute on function public.knowledge_hash(text, text) to authenticated;
grant execute on function public.rollback_import(uuid) to authenticated, service_role;
grant execute on function public.proposed_links(text) to anon, authenticated;
