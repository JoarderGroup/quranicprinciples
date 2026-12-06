-- QP-0202 LOCAL DEMO ONLY, run after demo-seed.sql. Synthetic sign-in
-- passwords for the synthetic identities, and one synthetic draft article
-- with two revisions, so the editorial workspace has something to show.
-- The article text is placeholder prose with a reference marker only: no
-- Qur'anic text, no scholarship, no real people. Never run against a remote
-- project: the guard below refuses any non-private server address.
--
-- Local sign-in (local stack only, test values):
--   demo-admin@qp-demo.example.test      local-demo-admin
--   demo-editor@qp-demo.example.test     local-demo-editor
--   demo-reviewer@qp-demo.example.test   local-demo-reviewer
--   demo-agent@qp-demo.example.test      local-demo-agent
--   demo-publisher@qp-demo.example.test  local-demo-publisher
begin;

do $$ begin
  if inet_server_addr() is not null
     and not (inet_server_addr() << '127.0.0.0/8'::inet or inet_server_addr() << '172.16.0.0/12'::inet
              or inet_server_addr() << '10.0.0.0/8'::inet or inet_server_addr() << '192.168.0.0/16'::inet
              or inet_server_addr() = '::1'::inet) then
    raise exception 'demo seed is for the local stack only';
  end if;
end $$;

insert into auth.users (id, instance_id, aud, role, email) values
  ('d0000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'demo-publisher@qp-demo.example.test')
on conflict (id) do nothing;

-- GoTrue needs these columns non-null to sign in with a password.
update auth.users set
  encrypted_password = extensions.crypt('local-demo-' || split_part(split_part(email, '@', 1), '-', 2), extensions.gen_salt('bf')),
  email_confirmed_at = coalesce(email_confirmed_at, now()),
  confirmation_token = '', recovery_token = '', email_change_token_new = '', email_change = '',
  email_change_token_current = '', reauthentication_token = '', phone_change = '', phone_change_token = '',
  raw_app_meta_data = '{"provider":"email","providers":["email"]}', raw_user_meta_data = '{}',
  created_at = coalesce(created_at, now()), updated_at = now()
where id::text like 'd0000000-0000-0000-0000-00000000000_';

insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at, last_sign_in_at)
select gen_random_uuid(), u.id, u.id::text, 'email',
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), now(), now(), now()
from auth.users u
where u.id::text like 'd0000000-0000-0000-0000-00000000000_'
  and not exists (select 1 from auth.identities i where i.user_id = u.id and i.provider = 'email');

insert into public.actor (id, kind, display_name) values
  ('d0000000-0000-0000-0000-000000000005', 'human', 'Synthetic Publisher (demo)')
on conflict (id) do nothing;
insert into public.role_grant (actor_id, role, granted_by) values
  ('d0000000-0000-0000-0000-000000000005', 'publisher', 'd0000000-0000-0000-0000-000000000001')
on conflict do nothing;

-- Public key registrations (synthetic, unusable: no private key exists).
insert into public.reviewer_key (key_id, actor_id, role, public_key, root_endorsement, registered_by) values
  ('syn-demo-reviewer', 'd0000000-0000-0000-0000-000000000003', 'religious_reviewer',
   'SYNTHETIC-DEMO-PUBLIC-KEY-reviewer-not-a-real-ed25519-key-0001', 'synthetic-demo-endorsement', 'd0000000-0000-0000-0000-000000000001'),
  ('syn-demo-publisher', 'd0000000-0000-0000-0000-000000000005', 'publisher',
   'SYNTHETIC-DEMO-PUBLIC-KEY-publisher-not-a-real-ed25519-key-002', 'synthetic-demo-endorsement', 'd0000000-0000-0000-0000-000000000001')
on conflict do nothing;

set local role authenticated;

-- The synthetic research agent drafts an article and submits two revisions.
select set_config('request.jwt.claims', '{"sub":"d0000000-0000-0000-0000-000000000004","role":"authenticated"}', true);

insert into public.ed_article (id, path, slug, title, cites_scripture, created_by) values
  ('e0000000-0000-0000-0000-000000000001', 'content/journal/drafts/synthetic-demo-essay.md', 'synthetic-demo-essay',
   'Synthetic demo essay (placeholder, not for publication)', true, 'd0000000-0000-0000-0000-000000000004')
on conflict do nothing;

insert into public.ed_revision (id, article_id, parent_id, sha256, body_md, submitted_by)
select 'e1000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', null,
       encode(extensions.digest(convert_to(b, 'UTF8'), 'sha256'), 'hex'), b, 'd0000000-0000-0000-0000-000000000004'
from (values (E'# Synthetic demo essay\n\n[Placeholder paragraph one. No claim is made.]\n\nThe draft cites **(Qur''an 55:7–9)** by reference only.\n\n[Placeholder paragraph two, which the editor will ask to cut.]\n')) v(b)
where not exists (select 1 from public.ed_revision where id = 'e1000000-0000-0000-0000-000000000001');
insert into public.ed_review_event (revision_id, revision_sha256, event, actor_id, acting_role, note)
select id, sha256, 'submitted', 'd0000000-0000-0000-0000-000000000004', 'research_agent', 'Synthetic first draft.'
from public.ed_revision where id = 'e1000000-0000-0000-0000-000000000001'
  and not exists (select 1 from public.ed_review_event where revision_id = 'e1000000-0000-0000-0000-000000000001');

-- The synthetic editor asks for changes on revision 1.
select set_config('request.jwt.claims', '{"sub":"d0000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
insert into public.ed_review_event (revision_id, revision_sha256, event, actor_id, acting_role, note)
select id, sha256, 'editorial_changes_requested', 'd0000000-0000-0000-0000-000000000002', 'editor', 'Cut the second placeholder paragraph.'
from public.ed_revision where id = 'e1000000-0000-0000-0000-000000000001'
  and not exists (select 1 from public.ed_review_event where revision_id = 'e1000000-0000-0000-0000-000000000001' and event = 'editorial_changes_requested');
insert into public.agent_task (assignee_id, title, created_by)
select 'd0000000-0000-0000-0000-000000000004', 'Revise the synthetic demo essay as requested', 'd0000000-0000-0000-0000-000000000002'
where not exists (select 1 from public.agent_task where title = 'Revise the synthetic demo essay as requested');

-- The agent submits revision 2.
select set_config('request.jwt.claims', '{"sub":"d0000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
insert into public.ed_revision (id, article_id, parent_id, sha256, body_md, submitted_by)
select 'e1000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000001',
       encode(extensions.digest(convert_to(b, 'UTF8'), 'sha256'), 'hex'), b, 'd0000000-0000-0000-0000-000000000004'
from (values (E'# Synthetic demo essay\n\n[Placeholder paragraph one. No claim is made.]\n\nThe draft cites **(Qur''an 55:7–9)** by reference only.\n')) v(b)
where not exists (select 1 from public.ed_revision where id = 'e1000000-0000-0000-0000-000000000002');
insert into public.ed_review_event (revision_id, revision_sha256, event, actor_id, acting_role, note)
select id, sha256, 'submitted', 'd0000000-0000-0000-0000-000000000004', 'research_agent', 'Second paragraph cut.'
from public.ed_revision where id = 'e1000000-0000-0000-0000-000000000002'
  and not exists (select 1 from public.ed_review_event where revision_id = 'e1000000-0000-0000-0000-000000000002');
update public.agent_task set status = 'submitted', updated_at = now()
where title = 'Revise the synthetic demo essay as requested' and status = 'assigned';

-- The editor approves revision 2 editorially. Religious review stays open,
-- for the reviewer to decide in the workspace.
select set_config('request.jwt.claims', '{"sub":"d0000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
insert into public.ed_review_event (revision_id, revision_sha256, event, actor_id, acting_role, note)
select id, sha256, 'editorial_approved', 'd0000000-0000-0000-0000-000000000002', 'editor', 'Editorially fine (synthetic).'
from public.ed_revision where id = 'e1000000-0000-0000-0000-000000000002'
  and not exists (select 1 from public.ed_review_event where revision_id = 'e1000000-0000-0000-0000-000000000002' and event = 'editorial_approved');

commit;
