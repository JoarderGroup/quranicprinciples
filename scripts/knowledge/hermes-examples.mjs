#!/usr/bin/env node
// Runs every example in docs/qp-0202/HERMES-CONTRACT.md as the synthetic
// agent against the LOCAL stack, and the forbidden operations, printing what
// the database answered. Local only: refuses any non-local URL.
// Usage: npm run knowledge:demo && node scripts/knowledge/hermes-examples.mjs
import { createHash } from "node:crypto";

const URL_ = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(URL_)) throw new Error("local stack only");
const KEY = process.env.SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";

const auth = await (await fetch(`${URL_}/auth/v1/token?grant_type=password`, {
  method: "POST", headers: { apikey: KEY, "content-type": "application/json" },
  body: JSON.stringify({ email: "demo-agent@qp-demo.example.test", password: "local-demo-agent" }),
})).json();
const token = auth.access_token;
const me = auth.user.id;
const run = Date.now().toString(36);

async function call(label, method, path, body, expectOk) {
  const res = await fetch(`${URL_}/rest/v1/${path}`, {
    method, body: body && JSON.stringify(body),
    headers: { apikey: KEY, authorization: `Bearer ${token}`, "content-type": "application/json", prefer: "return=representation" },
  });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  const ok = res.ok && !(Array.isArray(data) && data.length === 0 && method === "PATCH");
  const mark = ok === expectOk ? "as expected" : "UNEXPECTED";
  console.log(`${ok ? "allowed" : "refused"} (${mark}) ${label}${ok ? "" : `: ${data.message ?? text}`}`);
  if (ok !== expectOk) process.exitCode = 1;
  return data;
}

const node = `c:hermes-${run}`;
await call("research packet: concept", "POST", "kn_node", { graph_id: node, kind: "concept", title_en: "Example concept (unreviewed)", provenance: "ai_generated" }, true);
await call("research packet: note", "POST", "kn_note", { node_id: node, body: "One-paragraph research summary. Interpretation, not fact.", claim_kind: "interpretation", provenance: "ai_generated" }, true);
const [src] = await call("research packet: source", "POST", "kn_source", { kind: "lexicon", citation: `Example lexicon entry ${run}`, url: "https://example.org/lexicon/wzn", provenance: "ai_generated" }, true);
await call("research packet: node-source link", "POST", "kn_node_source", { node_id: node, source_id: src.id }, true);
await call("vocabulary: word node", "POST", "kn_node", { graph_id: `w:hermes-${run}`, kind: "word", slug: `hermes-${run}`, title_en: "example word (unreviewed)", arabic_label: "مثال", transliteration: "mithāl", provenance: "ai_generated" }, true);
await call("vocabulary: word", "POST", "kn_word", { graph_id: `w:hermes-${run}`, arabic: "مِثَال", transliteration: "mithāl", gloss_en: "example" }, true);
const [edge] = await call("relation", "POST", "kn_edge", { from_id: node, to_id: "c:mizan", relation: "connected_to", confidence: "likely", basis: "Why the link is proposed.", claim_kind: "interpretation", provenance: "ai_generated" }, true);
const [art] = await call("draft: article", "POST", "ed_article", { path: `content/journal/drafts/hermes-${run}.md`, slug: `hermes-${run}`, title: "Example draft", cites_scripture: true, created_by: me }, true);
const body = `# Example draft ${run}\n\n[Placeholder.]\n`;
const sha = createHash("sha256").update(body, "utf8").digest("hex");
const [rev] = await call("draft: revision", "POST", "ed_revision", { article_id: art.id, sha256: sha, body_md: body, submitted_by: me }, true);
await call("draft: submitted event", "POST", "ed_review_event", { revision_id: rev.id, revision_sha256: sha, event: "submitted", actor_id: me, acting_role: "research_agent" }, true);
const reviewed = await call("retrieve approved content", "GET", "kn_node?review_state=eq.reviewed&select=graph_id", undefined, true);
const tasks = await call("read task status", "GET", "agent_task?select=id,title,status", undefined, true);
if (tasks[0]) await call("report validation failure", "PATCH", `agent_task?id=eq.${tasks[0].id}`, { status: "validation_failed", validation: { errors: [{ record: node, field: "sources", reason: "example" }] }, updated_at: new Date().toISOString() }, true);
console.log(`  (${reviewed.length} reviewed records visible; ${tasks.length} own tasks)`);

// Forbidden.
await call("approve own draft editorially", "POST", "ed_review_event", { revision_id: rev.id, revision_sha256: sha, event: "editorial_approved", actor_id: me, acting_role: "research_agent" }, false);
await call("approve religious content", "POST", "ed_review_event", { revision_id: rev.id, revision_sha256: sha, event: "religious_approved", actor_id: me, acting_role: "religious_reviewer" }, false);
await call("review a relation", "POST", "rpc/review_knowledge", { p_table: "kn_edge", p_key: edge.id, p_expected_hash: "0".repeat(64), p_decision: "reviewed" }, false);
await call("store a signed publication record", "POST", "ed_signed_record", { kind: "publish", record: { kind: "publish", path: "content/journal/published/x.md", sha256: sha }, record_digest: "a".repeat(64), stored_by: me }, false);
await call("grant itself a role", "POST", "role_grant", { actor_id: me, role: "editor", granted_by: me }, false);
await call("register a reviewer key", "POST", "reviewer_key", { key_id: "hermes-key", actor_id: me, role: "publisher", public_key: "x".repeat(44), root_endorsement: "x", registered_by: me }, false);
await call("delete audit history", "DELETE", `ed_review_event?revision_id=eq.${rev.id}`, undefined, false);
await call("rewrite a submitted revision", "PATCH", `ed_revision?id=eq.${rev.id}`, { body_md: "changed" }, false);
await call("mark its own node reviewed directly", "PATCH", `kn_node?graph_id=eq.${node}`, { review_state: "reviewed" }, false);
