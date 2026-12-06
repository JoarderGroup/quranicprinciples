-- QP-0202 LOCAL DEMO ONLY. Synthetic identities and synthetic records, so the
-- reviewed path of the database-backed pages can be seen next to Al-Mīzān's
-- unreviewed state. Nothing here is real scholarship or a real person.
--   psql "$(supabase status -o env | sed -n 's/^DB_URL=\"\(.*\)\"/\1/p')" -f scripts/knowledge/demo-seed.sql
-- Never run against a remote project.
begin;

do $$ begin
  -- The local stack's Postgres runs in Docker on a private address.
  if inet_server_addr() is not null
     and not (inet_server_addr() << '127.0.0.0/8'::inet or inet_server_addr() << '172.16.0.0/12'::inet
              or inet_server_addr() << '10.0.0.0/8'::inet or inet_server_addr() << '192.168.0.0/16'::inet
              or inet_server_addr() = '::1'::inet) then
    raise exception 'demo seed is for the local stack only';
  end if;
end $$;

insert into auth.users (id, instance_id, aud, role, email) values
  ('d0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'demo-admin@qp-demo.example.test'),
  ('d0000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'demo-editor@qp-demo.example.test'),
  ('d0000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'demo-reviewer@qp-demo.example.test'),
  ('d0000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'demo-agent@qp-demo.example.test')
on conflict (id) do nothing;

insert into public.actor (id, kind, display_name) values
  ('d0000000-0000-0000-0000-000000000001', 'human', 'Synthetic Administrator (demo)'),
  ('d0000000-0000-0000-0000-000000000002', 'human', 'Synthetic Editor (demo)'),
  ('d0000000-0000-0000-0000-000000000003', 'human', 'Synthetic Religious Reviewer (demo)'),
  ('d0000000-0000-0000-0000-000000000004', 'agent', 'Synthetic Research Agent (demo)')
on conflict (id) do nothing;

insert into public.role_grant (actor_id, role, granted_by) values
  ('d0000000-0000-0000-0000-000000000001', 'administrator', null),
  ('d0000000-0000-0000-0000-000000000002', 'editor', 'd0000000-0000-0000-0000-000000000001'),
  ('d0000000-0000-0000-0000-000000000003', 'religious_reviewer', 'd0000000-0000-0000-0000-000000000001'),
  ('d0000000-0000-0000-0000-000000000004', 'research_agent', 'd0000000-0000-0000-0000-000000000001')
on conflict do nothing;

-- As the synthetic editor: create synthetic records.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"d0000000-0000-0000-0000-000000000002","role":"authenticated"}', true);

insert into public.kn_node (graph_id, kind, slug, title_en, arabic_label, transliteration, provenance) values
  ('c:syn-demo-principle', 'principle', 'synthetic-demo', 'Synthetic demo principle (not real)', 'مثال', 'mithāl', 'human_authored'),
  ('c:syn-demo-concept', 'concept', null, 'Synthetic related concept (not real)', null, null, 'human_authored'),
  ('w:syn-demo-word', 'word', 'synthetic-word', 'Synthetic demo word (not real)', 'مِثَال', 'mithāl', 'human_authored'),
  ('r:syn-mthl', 'root', null, 'Synthetic root (demo)', 'م ث ل', 'm-th-l', 'human_authored'),
  ('p:syn-teacher', 'figure', null, 'Synthetic Teacher (not a real person)', null, null, 'human_authored'),
  ('p:syn-student', 'figure', null, 'Synthetic Student (not a real person)', null, null, 'human_authored')
on conflict (graph_id) do nothing;
insert into public.kn_root (graph_id, letters) values ('r:syn-mthl', 'م ث ل') on conflict do nothing;
insert into public.kn_word (graph_id, arabic, transliteration, root_id, gloss_en) values
  ('w:syn-demo-word', 'مِثَال', 'mithāl', 'r:syn-mthl', 'synthetic gloss (demo)') on conflict do nothing;
insert into public.kn_historical (graph_id, died_ah, dates_basis) values
  ('p:syn-teacher', 100, 'synthetic demo date'), ('p:syn-student', 150, 'synthetic demo date') on conflict do nothing;
insert into public.kn_edge (from_id, to_id, relation, confidence, basis, claim_kind, provenance) values
  ('c:syn-demo-principle', 'c:syn-demo-concept', 'connected_to', 'settled', 'Synthetic demo relation; no claim is made.', 'interpretation', 'human_authored'),
  ('p:syn-teacher', 'p:syn-student', 'teacher_of', 'settled', 'Synthetic demo relation; no claim is made.', 'verified_fact', 'human_authored'),
  ('c:syn-demo-principle', 'c:mizan', 'contrasts_with', 'contested', 'Synthetic demo: an edge to an unreviewed node, which must stay hidden.', 'interpretation', 'human_authored')
on conflict do nothing;

-- As the synthetic agent: a proposal that must stay out of public view.
select set_config('request.jwt.claims', '{"sub":"d0000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
insert into public.kn_node (graph_id, kind, title_en, provenance) values
  ('c:syn-agent-proposal', 'concept', 'Synthetic agent proposal (unreviewed)', 'ai_generated') on conflict do nothing;

-- As the synthetic reviewer (not the creator): review, bound to each hash.
select set_config('request.jwt.claims', '{"sub":"d0000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
select public.review_knowledge('kn_node', g, public.knowledge_hash('kn_node', g), 'reviewed', 'synthetic demo review')
from unnest(array['c:syn-demo-principle', 'c:syn-demo-concept', 'w:syn-demo-word', 'r:syn-mthl', 'p:syn-teacher', 'p:syn-student']) g
where exists (select 1 from public.kn_node n where n.graph_id = g and n.review_state <> 'reviewed');
select public.review_knowledge('kn_edge', e.id::text, public.knowledge_hash('kn_edge', e.id::text), 'reviewed', 'synthetic demo review')
from public.kn_edge e where e.basis like 'Synthetic demo%' and e.review_state <> 'reviewed';

commit;
