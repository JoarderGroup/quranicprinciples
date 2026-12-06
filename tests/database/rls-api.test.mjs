/**
 * QP-0202 §9: row-level security through the real Supabase API (GoTrue +
 * PostgREST) of a LOCAL stack, one signed-in identity per role. Every
 * unauthorized operation must fail at the database, not in a UI.
 *
 *   supabase start && npm run test:rls
 *
 * Refuses to run against anything but 127.0.0.1/localhost. All identities
 * and records are synthetic and carry a per-run suffix.
 */
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import test, { before } from "node:test";

const env = Object.fromEntries(
  execFileSync("supabase", ["status", "-o", "env"], { encoding: "utf8" })
    .split("\n").map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/)).filter(Boolean).map((m) => [m[1], m[2]]),
);
const URL_ = env.API_URL;
const ANON = env.ANON_KEY;
const SERVICE = env.SERVICE_ROLE_KEY;
if (!["127.0.0.1", "localhost"].includes(new URL(URL_).hostname)) throw new Error("RLS tests run only against a local stack");

const RUN = Date.now().toString(36);
const PASSWORD = randomBytes(18).toString("base64url");
const ROLES = ["admin", "editor", "reviewer", "reviewer2", "publisher", "author", "agent", "agent2", "stranger"];
const who = {}; // name -> { id, token }

async function call(token, method, path, body, headers = {}) {
  const res = await fetch(`${URL_}${path}`, {
    method,
    headers: { apikey: ANON, Authorization: `Bearer ${token}`, "Content-Type": "application/json", Prefer: "return=representation", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = text; }
  return { status: res.status, json };
}
const rest = (t, m, p, b, h) => call(t, m, `/rest/v1/${p}`, b, h);
const svc = (m, p, b, h) => fetch(`${URL_}${p}`, {
  method: m, headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json", Prefer: "return=representation", ...h },
  body: b === undefined ? undefined : JSON.stringify(b),
}).then(async (r) => ({ status: r.status, json: await r.json().catch(() => null) }));
const ok = (r, msg) => assert.ok(r.status >= 200 && r.status < 300, `${msg}: expected success, got ${r.status} ${JSON.stringify(r.json)}`);
export const refusals = [];
const denied = (r, msg) => {
  assert.ok(r.status >= 400 || (Array.isArray(r.json) && r.json.length === 0), `${msg}: expected refusal, got ${r.status} ${JSON.stringify(r.json)}`);
  refusals.push({ attempt: msg, status: r.status, reason: r.status >= 400 ? (r.json?.message ?? r.json?.msg ?? JSON.stringify(r.json)) : "no rows visible or affected (RLS)" });
};
process.on("exit", () => { if (process.env.RLS_EVIDENCE) require_write(process.env.RLS_EVIDENCE); });
function require_write(file) {
  // Evidence file: every refused operation and the database's reason.
  const fs = process.getBuiltinModule("node:fs");
  fs.writeFileSync(file, JSON.stringify({ run: RUN, refusals }, null, 2) + "\n");
}
const sha = (s) => createHash("sha256").update(s, "utf8").digest("hex");

before(async () => {
  for (const name of ROLES) {
    const email = `${name}.${RUN}@qp-rls.example.test`;
    const u = await svc("POST", "/auth/v1/admin/users", { email, password: PASSWORD, email_confirm: true });
    assert.ok(u.json?.id, `create ${name}: ${JSON.stringify(u.json)}`);
    const s = await fetch(`${URL_}/auth/v1/token?grant_type=password`, {
      method: "POST", headers: { apikey: ANON, "Content-Type": "application/json" }, body: JSON.stringify({ email, password: PASSWORD }),
    }).then((r) => r.json());
    assert.ok(s.access_token, `sign in ${name}`);
    who[name] = { id: u.json.id, token: s.access_token };
  }
  // Bootstrap by the operator: actors, and the first administrator only.
  const actors = ROLES.filter((n) => n !== "stranger").map((n) => ({
    id: who[n].id, kind: n.startsWith("agent") ? "agent" : "human", display_name: `Synthetic ${n} ${RUN}`,
  }));
  ok(await svc("POST", "/rest/v1/actor", actors), "bootstrap actors");
  ok(await svc("POST", "/rest/v1/role_grant", { actor_id: who.admin.id, role: "administrator" }), "bootstrap admin");
  // Everything else is granted by the administrator through RLS.
  const grants = [
    ["editor", "editor"], ["reviewer", "religious_reviewer"], ["reviewer2", "religious_reviewer"],
    ["publisher", "publisher"], ["author", "author"], ["agent", "research_agent"], ["agent", "author"], ["agent2", "author"],
  ];
  for (const [n, role] of grants) {
    ok(await rest(who.admin.token, "POST", "role_grant", { actor_id: who[n].id, role, granted_by: who.admin.id }), `grant ${n} ${role}`);
  }
});

// ---------------------------------------------------------------------------
test("anonymous public reading: only reviewed knowledge, nothing editorial", async () => {
  const id = `c:syn-anon-${RUN}`;
  ok(await rest(who.author.token, "POST", "kn_node", { graph_id: id, kind: "concept", title_en: "Synthetic concept", provenance: "human_authored" }), "author submits");
  let r = await rest(ANON, "GET", `kn_node?graph_id=eq.${id}`);
  assert.deepEqual(r.json, [], "anon cannot see an unreviewed node");
  const h = await rest(who.editor.token, "POST", "rpc/knowledge_hash", { p_table: "kn_node", p_key: id });
  ok(await rest(who.editor.token, "POST", "rpc/review_knowledge", { p_table: "kn_node", p_key: id, p_expected_hash: h.json, p_decision: "reviewed" }), "editor reviews");
  r = await rest(ANON, "GET", `kn_node?graph_id=eq.${id}&select=graph_id,review_state`);
  assert.deepEqual(r.json, [{ graph_id: id, review_state: "reviewed" }]);
  for (const t of ["ed_article", "ed_revision", "ed_review_event", "ed_signed_record", "role_grant", "reviewer_key", "actor", "kn_review_log", "agent_task"]) {
    denied(await rest(ANON, "GET", t), `anon reads ${t}`);
  }
});

test("archive import stays private until reviewed (Al-Mīzān sample)", async () => {
  const r = await rest(ANON, "GET", "kn_node?graph_id=in.(c:mizan,v:55:7-9,w:mizan)");
  assert.deepEqual(r.json, [], "imported, unreviewed records are not public");
  const links = await rest(ANON, "POST", "rpc/proposed_links", { p_graph_id: "c:mizan" });
  ok(links, "proposed links are readable as proposals");
  for (const l of links.json) assert.notEqual(l.review_state, "reviewed");
  const notes = await rest(ANON, "GET", "kn_note?node_id=eq.c:mizan");
  assert.deepEqual(notes.json, [], "model-written notes are never public while unreviewed");
});

test("draft content isolation: a signed-in user without a role sees nothing editorial", async () => {
  const path = `content/journal/published/syn-draft-${RUN}.md`;
  ok(await rest(who.author.token, "POST", "ed_article", { path, slug: `syn-draft-${RUN}`, title: "Synthetic draft", created_by: who.author.id }), "author creates article");
  for (const t of ["ed_article", "ed_revision", "kn_node?review_state=eq.unreviewed"]) {
    denied(await rest(who.stranger.token, "GET", t), `stranger reads ${t}`);
  }
  const mine = await rest(who.author.token, "GET", `ed_article?path=eq.${path}`);
  assert.equal(mine.json.length, 1);
});

test("agent submission permissions: drafts yes, as ai_generated, under its own identity", async () => {
  ok(await rest(who.agent.token, "POST", "kn_node", { graph_id: `c:syn-agent-${RUN}`, kind: "concept", title_en: "Agent proposal", provenance: "ai_generated" }), "agent proposes a node");
  denied(await rest(who.agent.token, "POST", "kn_node", { graph_id: `c:syn-agent2-${RUN}`, kind: "concept", title_en: "Disguised", provenance: "human_authored" }), "agent claims human authorship");
  const spoof = await rest(who.agent.token, "POST", "kn_note", { node_id: `c:syn-agent-${RUN}`, body: "x", claim_kind: "interpretation", provenance: "ai_generated", created_by: who.editor.id });
  ok(spoof, "note insert");
  assert.equal(spoof.json[0].created_by, who.agent.id, "creator is forced to the caller");
  const path = `content/journal/published/syn-agent-${RUN}.md`;
  const art = await rest(who.agent.token, "POST", "ed_article", { path, slug: `syn-agent-${RUN}`, title: "Agent draft", created_by: who.agent.id });
  ok(art, "agent creates article");
  const body = "Synthetic agent draft.";
  const rev = await rest(who.agent.token, "POST", "ed_revision", { article_id: art.json[0].id, sha256: sha(body), body_md: body, submitted_by: who.agent.id });
  ok(rev, "agent submits revision");
  ok(await rest(who.agent.token, "POST", "ed_review_event", { revision_id: rev.json[0].id, revision_sha256: sha(body), event: "submitted", actor_id: who.agent.id, acting_role: "research_agent" }), "agent records submission");
  denied(await rest(who.agent.token, "POST", "ed_revision", { article_id: art.json[0].id, sha256: sha("y"), body_md: "y", submitted_by: who.author.id }), "agent submits as someone else");
  denied(await rest(who.agent.token, "POST", "ed_revision", { article_id: art.json[0].id, sha256: sha("other"), body_md: "z", submitted_by: who.agent.id }), "hash that does not match the body");
});

async function revisionBy(name, body) {
  const path = `content/journal/published/syn-${name}-${RUN}-${sha(body).slice(0, 6)}.md`;
  const a = await rest(who[name].token, "POST", "ed_article", { path, slug: `s-${sha(body).slice(0, 10)}`, title: "Synthetic", created_by: who[name].id });
  ok(a, `${name} article`);
  const r = await rest(who[name].token, "POST", "ed_revision", { article_id: a.json[0].id, sha256: sha(body), body_md: body, submitted_by: who[name].id });
  ok(r, `${name} revision`);
  return { path, id: r.json[0].id, sha: sha(body) };
}

test("unauthorized approval attempts fail", async () => {
  const rev = await revisionBy("agent", `agent approval ${RUN}`);
  denied(await rest(who.agent.token, "POST", "ed_review_event", { revision_id: rev.id, revision_sha256: rev.sha, event: "editorial_approved", actor_id: who.agent.id, acting_role: "editor" }), "agent approves");
  denied(await rest(who.author.token, "POST", "ed_review_event", { revision_id: rev.id, revision_sha256: rev.sha, event: "editorial_approved", actor_id: who.author.id, acting_role: "author" }), "author approves");
  denied(await rest(who.editor.token, "POST", "ed_review_event", { revision_id: rev.id, revision_sha256: "0".repeat(64), event: "editorial_approved", actor_id: who.editor.id, acting_role: "editor" }), "approval bound to another hash");
  ok(await rest(who.editor.token, "POST", "ed_review_event", { revision_id: rev.id, revision_sha256: rev.sha, event: "editorial_approved", actor_id: who.editor.id, acting_role: "editor" }), "editor approves the exact revision");
  denied(await rest(who.editor.token, "POST", "ed_review_event", { revision_id: rev.id, revision_sha256: rev.sha, event: "religious_approved", actor_id: who.editor.id, acting_role: "editor" }), "editor gives religious approval");
  const own = await revisionBy("editor", `editor own ${RUN}`);
  denied(await rest(who.editor.token, "POST", "ed_review_event", { revision_id: own.id, revision_sha256: own.sha, event: "editorial_approved", actor_id: who.editor.id, acting_role: "editor" }), "editor approves own revision");
  // Knowledge review: agents and non-reviewers cannot, nobody reviews their own record.
  const id = `c:syn-review-${RUN}`;
  ok(await rest(who.editor.token, "POST", "kn_node", { graph_id: id, kind: "concept", title_en: "Editor's own", provenance: "human_authored" }), "editor creates");
  const h = (await rest(who.editor.token, "POST", "rpc/knowledge_hash", { p_table: "kn_node", p_key: id })).json;
  denied(await rest(who.editor.token, "POST", "rpc/review_knowledge", { p_table: "kn_node", p_key: id, p_expected_hash: h, p_decision: "reviewed" }), "self-review");
  denied(await rest(who.agent.token, "POST", "rpc/review_knowledge", { p_table: "kn_node", p_key: id, p_expected_hash: h, p_decision: "reviewed" }), "agent reviews");
  denied(await rest(who.author.token, "POST", "rpc/review_knowledge", { p_table: "kn_node", p_key: id, p_expected_hash: h, p_decision: "reviewed" }), "author reviews");
});

test("religious content needs a religious reviewer", async () => {
  const v = `v:2:${200 + Math.floor(Math.random() * 80)}`;
  const exists = await svc("GET", `/rest/v1/kn_node?graph_id=eq.${v}`);
  if (!exists.json.length) {
    ok(await rest(who.author.token, "POST", "kn_node", { graph_id: v, kind: "verse_ref", title_en: v.slice(2), provenance: "human_authored" }), "verse node");
    const [s, a] = v.slice(2).split(":").map(Number);
    ok(await rest(who.author.token, "POST", "kn_verse_ref", { graph_id: v, surah: s, ayah_from: a, ayah_to: a }), "verse ref");
  }
  denied(await rest(who.author.token, "POST", "kn_node", { graph_id: `v:2:9${RUN.length}x`, kind: "verse_ref", title_en: "bad", provenance: "human_authored", arabic_label: "نص" }), "verse node carrying text or a malformed id");
  const h = (await rest(who.editor.token, "POST", "rpc/knowledge_hash", { p_table: "kn_node", p_key: v })).json;
  denied(await rest(who.editor.token, "POST", "rpc/review_knowledge", { p_table: "kn_node", p_key: v, p_expected_hash: h, p_decision: "reviewed" }), "editor reviews a verse reference");
  ok(await rest(who.reviewer.token, "POST", "rpc/review_knowledge", { p_table: "kn_node", p_key: v, p_expected_hash: h, p_decision: "reviewed" }), "religious reviewer reviews it");
});

test("reviewer impersonation fails", async () => {
  const rev = await revisionBy("author", `impersonation ${RUN}`);
  denied(await rest(who.editor.token, "POST", "ed_review_event", { revision_id: rev.id, revision_sha256: rev.sha, event: "religious_approved", actor_id: who.reviewer.id, acting_role: "religious_reviewer" }), "editor records an approval as the reviewer");
  denied(await rest(who.agent.token, "POST", "role_grant", { actor_id: who.agent.id, role: "religious_reviewer", granted_by: who.admin.id }), "agent grants itself a role, naming the admin");
  denied(await rest(who.editor.token, "POST", "role_grant", { actor_id: who.editor.id, role: "administrator", granted_by: who.editor.id }), "self-grant");
  denied(await rest(who.admin.token, "POST", "role_grant", { actor_id: who.agent.id, role: "editor", granted_by: who.admin.id }), "admin gives an agent a reviewing role");
  denied(await rest(who.admin.token, "POST", "role_grant", { actor_id: who.admin.id, role: "publisher", granted_by: who.admin.id }), "admin grants themself");
  denied(await rest(who.editor.token, "POST", "actor", { id: who.stranger.id, kind: "human", display_name: "Fake reviewer" }), "non-admin creates an identity");
  denied(await rest(who.admin.token, "POST", "reviewer_key", { key_id: `k-agent-${RUN}`, actor_id: who.agent.id, role: "publisher", public_key: "MCowBQYDK2VwAyEA" + "A".repeat(43) + "=", root_endorsement: "x", registered_by: who.admin.id }), "signing key for an agent");
  denied(await rest(who.admin.token, "POST", "reviewer_key", { key_id: `k-priv-${RUN}`, actor_id: who.publisher.id, role: "publisher", public_key: "-----BEGIN PRIVATE KEY-----" + "A".repeat(40), root_endorsement: "x", registered_by: who.admin.id }), "private key material");
});

test("cross-user access fails", async () => {
  const task = await rest(who.editor.token, "POST", "agent_task", { assignee_id: who.agent2.id, title: "Synthetic task", created_by: who.editor.id });
  ok(task, "editor assigns agent2");
  const seen = await rest(who.agent.token, "GET", `agent_task?id=eq.${task.json[0].id}`);
  assert.deepEqual(seen.json, [], "agent cannot read agent2's task");
  denied(await rest(who.agent.token, "PATCH", `agent_task?id=eq.${task.json[0].id}`, { status: "done" }), "agent edits agent2's task");
  denied(await rest(who.agent2.token, "PATCH", `agent_task?id=eq.${task.json[0].id}`, { status: "done" }), "agent marks its own task done");
  ok(await rest(who.agent2.token, "PATCH", `agent_task?id=eq.${task.json[0].id}`, { status: "validation_failed", validation: { errors: ["synthetic"] } }), "agent reports a validation failure");
  denied(await rest(who.agent2.token, "PATCH", `agent_task?id=eq.${task.json[0].id}`, { assignee_id: who.agent.id }), "agent reassigns its task");
});

test("approved revisions and reviewed records cannot be silently modified", async () => {
  const rev = await revisionBy("author", `immutable ${RUN}`);
  denied(await rest(who.editor.token, "PATCH", `ed_revision?id=eq.${rev.id}`, { body_md: "changed" }), "editor edits a revision");
  denied(await svc("PATCH", `/rest/v1/ed_revision?id=eq.${rev.id}`, { body_md: "changed" }), "service role edits a revision");
  const id = `c:syn-mod-${RUN}`;
  ok(await rest(who.author.token, "POST", "kn_node", { graph_id: id, kind: "concept", title_en: "Before", provenance: "human_authored" }), "create");
  const h = (await rest(who.editor.token, "POST", "rpc/knowledge_hash", { p_table: "kn_node", p_key: id })).json;
  ok(await rest(who.editor.token, "POST", "rpc/review_knowledge", { p_table: "kn_node", p_key: id, p_expected_hash: h, p_decision: "reviewed" }), "review");
  denied(await rest(who.editor.token, "PATCH", `kn_node?graph_id=eq.${id}`, { review_state: "reviewed", reviewed_by: who.reviewer.id }), "direct review-state write");
  ok(await rest(who.editor.token, "PATCH", `kn_node?graph_id=eq.${id}`, { title_en: "After" }), "content edit");
  const now = await svc("GET", `/rest/v1/kn_node?graph_id=eq.${id}&select=review_state,reviewed_by`);
  assert.deepEqual(now.json, [{ review_state: "unreviewed", reviewed_by: null }], "an edit after review resets it");
  denied(await rest(who.reviewer.token, "POST", "rpc/review_knowledge", { p_table: "kn_node", p_key: id, p_expected_hash: h, p_decision: "reviewed" }), "review with a stale hash");
  const forced = await svc("POST", "/rest/v1/kn_node", { graph_id: `c:syn-forced-${RUN}`, kind: "concept", title_en: "Forced", provenance: "archive_import", review_state: "reviewed" });
  ok(forced, "service insert");
  assert.equal(forced.json[0].review_state, "unreviewed", "not even the service role inserts a reviewed record");
});

test("audit events cannot be deleted or rewritten, by anyone", async () => {
  const rev = await revisionBy("author", `audit ${RUN}`);
  const ev = await rest(who.author.token, "POST", "ed_review_event", { revision_id: rev.id, revision_sha256: rev.sha, event: "submitted", actor_id: who.author.id, acting_role: "author" });
  ok(ev, "event");
  const eid = ev.json[0].id;
  denied(await rest(who.editor.token, "DELETE", `ed_review_event?id=eq.${eid}`), "editor deletes event");
  denied(await rest(who.admin.token, "DELETE", `ed_review_event?id=eq.${eid}`), "admin deletes event");
  denied(await svc("DELETE", `/rest/v1/ed_review_event?id=eq.${eid}`), "service role deletes event");
  denied(await svc("PATCH", `/rest/v1/ed_review_event?id=eq.${eid}`, { note: "rewritten" }), "service role rewrites event");
  denied(await svc("DELETE", "/rest/v1/kn_review_log?id=gt.0"), "service role deletes the review log");
  denied(await svc("DELETE", `/rest/v1/role_grant?actor_id=eq.${who.editor.id}`), "service role deletes a grant");
  const still = await svc("GET", `/rest/v1/ed_review_event?id=eq.${eid}&select=id`);
  assert.equal(still.json.length, 1);
});

test("revoked reviewer permissions stop working and cannot be restored by the reviewer", async () => {
  const g = await rest(who.admin.token, "GET", `role_grant?actor_id=eq.${who.reviewer2.id}&role=eq.religious_reviewer&revoked_at=is.null`);
  ok(await rest(who.admin.token, "PATCH", `role_grant?id=eq.${g.json[0].id}`, { revoked_at: new Date().toISOString(), revoked_by: who.admin.id, reason: "synthetic revocation" }), "admin revokes");
  const rev = await revisionBy("author", `revoked ${RUN}`);
  denied(await rest(who.reviewer2.token, "POST", "ed_review_event", { revision_id: rev.id, revision_sha256: rev.sha, event: "religious_approved", actor_id: who.reviewer2.id, acting_role: "religious_reviewer" }), "revoked reviewer approves");
  denied(await rest(who.reviewer2.token, "PATCH", `role_grant?id=eq.${g.json[0].id}`, { revoked_at: null, revoked_by: null }), "reviewer un-revokes");
  denied(await rest(who.admin.token, "PATCH", `role_grant?id=eq.${g.json[0].id}`, { revoked_at: null, revoked_by: null }), "even the admin cannot un-revoke (a new grant is needed)");
  denied(await rest(who.reviewer2.token, "POST", "rpc/review_knowledge", { p_table: "kn_node", p_key: "c:mizan", p_expected_hash: "x", p_decision: "reviewed" }), "revoked reviewer reviews knowledge");
});

test("unauthorized publication fails; signed records form one chain per file", async () => {
  const rev = await revisionBy("author", `publish ${RUN}`);
  const record = (prev, kind = "publish") => ({
    kind, path: rev.path, sha256: rev.sha, date: "2026-12-06", summary: "synthetic", editorialReview: { by: "Synthetic Editor", date: "2026-12-06" },
    religiousReview: { by: "Synthetic Reviewer", date: "2026-12-06" }, previous: prev, signatures: [],
  });
  const row = (prev, digest, kind = "publish") => ({ revision_id: rev.id, kind, record: record(prev, kind), record_digest: digest, stored_by: undefined });
  const d1 = sha(`genesis ${RUN}`);
  denied(await rest(who.agent.token, "POST", "ed_signed_record", { ...row(null, d1), stored_by: who.agent.id }), "agent stores a signed record");
  denied(await rest(who.editor.token, "POST", "ed_signed_record", { ...row(null, d1), stored_by: who.editor.id }), "editor (not publisher) stores one");
  ok(await rest(who.publisher.token, "POST", "ed_signed_record", { ...row(null, d1), stored_by: who.publisher.id }), "publisher stores genesis");
  denied(await rest(who.publisher.token, "POST", "ed_signed_record", { ...row(null, sha(`second genesis ${RUN}`)), stored_by: who.publisher.id }), "second genesis (fork)");
  ok(await rest(who.publisher.token, "POST", "ed_signed_record", { ...row(d1, sha(`child ${RUN}`), "withdraw"), stored_by: who.publisher.id }), "successor");
  denied(await rest(who.publisher.token, "POST", "ed_signed_record", { ...row(d1, sha(`twin ${RUN}`), "withdraw"), stored_by: who.publisher.id }), "two successors (fork)");
  denied(await rest(who.publisher.token, "POST", "ed_signed_record", { ...row(sha("nowhere"), sha(`orphan ${RUN}`)), stored_by: who.publisher.id }), "predecessor that does not exist");
  // The existing journal table's own publish flag is closed to agents too.
  denied(await rest(who.agent.token, "PATCH", "journal_entry?slug=neq.x", { publication_status: "published" }), "agent publishes a journal entry");
});

test("direct database API access without a role fails", async () => {
  denied(await rest(ANON, "POST", "kn_node", { graph_id: `c:anon-${RUN}`, kind: "concept", title_en: "x", provenance: "ai_generated" }), "anon inserts");
  denied(await rest(ANON, "PATCH", "kn_node?graph_id=eq.c:mizan", { title_en: "x" }), "anon updates");
  denied(await rest(ANON, "DELETE", "kn_node?graph_id=eq.c:mizan"), "anon deletes");
  denied(await rest(ANON, "POST", "rpc/review_knowledge", { p_table: "kn_node", p_key: "c:mizan", p_expected_hash: "x", p_decision: "reviewed" }), "anon calls review");
  denied(await rest(ANON, "POST", "rpc/rollback_import", { p_batch: "00000000-0000-0000-0000-000000000000" }), "anon calls rollback");
  denied(await rest(who.stranger.token, "POST", "kn_node", { graph_id: `c:str-${RUN}`, kind: "concept", title_en: "x", provenance: "ai_generated" }), "role-less user inserts");
  denied(await rest(who.editor.token, "DELETE", "kn_node?graph_id=eq.c:mizan"), "editor deletes knowledge");
  denied(await rest(who.agent.token, "POST", "rpc/rollback_import", { p_batch: "00000000-0000-0000-0000-000000000000" }), "agent rolls back an import");
  const graph = await call(ANON, "POST", "/graphql/v1", { query: "{ ed_revisionCollection { edges { node { body_md } } } }" });
  assert.ok(!JSON.stringify(graph.json).includes("Synthetic"), "GraphQL exposes no editorial rows to anon");
});
