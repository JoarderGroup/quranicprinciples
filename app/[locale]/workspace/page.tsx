import { setRequestLocale } from "next-intl/server";
import { citationsIn } from "@/lib/journal/citations";
import { lineDiff } from "@/lib/workspace/diff";
import { DbRefusal, rest, sessionToken, tokenSubject } from "@/lib/workspace/session";
import { recordDecision, requestCorrection, reviewRelation, signIn, signOut } from "./actions";

/*
 * Everything below is read with the signed-in person's own token: what they
 * can see and do is what the database's row-level security allows. The
 * eligibility shown here is advisory; the build's signed gate decides
 * publication, and nothing on this page can sign or publish.
 */

type Role = "author" | "research_agent" | "editor" | "religious_reviewer" | "publisher" | "administrator";
interface Actor { id: string; kind: "human" | "agent"; display_name: string }
interface Grant { actor_id: string; role: Role; revoked_at: string | null }
interface Status {
  revision_id: string; path: string; sha256: string; created_at: string; submitted_by: string;
  editorial_approved: boolean; religious_ok: boolean; changes_requested: boolean; withdrawal_requested: boolean; signed_records: number;
}
interface Revision { id: string; article_id: string; parent_id: string | null; sha256: string; body_md: string; submitted_by: string; created_at: string }
interface Article { id: string; path: string; title: string; cites_scripture: boolean }
interface Event { id: number; revision_id: string; revision_sha256: string; event: string; actor_id: string; acting_role: Role; note: string | null; created_at: string }
interface Correction { id: string; revision_id: string; requested_by: string; body: string; created_at: string }
interface Edge { id: string; from_id: string; to_id: string; relation: string; confidence: string; basis: string; claim_kind: string; provenance: string; review_state: string; created_by: string | null }
interface Note { id: string; node_id: string; body: string; claim_kind: string; provenance: string; review_state: string }
interface Task { id: string; title: string; status: string; assignee_id: string; validation: unknown; updated_at: string }
interface Key { key_id: string; actor_id: string; role: Role; public_key: string; revoked_at: string | null }

const DECISIONS: Record<Role, { value: string; label: string }[]> = {
  editor: [
    { value: "editorial_approved|editor", label: "Approve editorially" },
    { value: "editorial_changes_requested|editor", label: "Request editorial changes" },
    { value: "correction_requested|editor", label: "Request a correction" },
    { value: "withdrawal_requested|editor", label: "Request withdrawal" },
  ],
  religious_reviewer: [
    { value: "religious_approved|religious_reviewer", label: "Approve religious content" },
    { value: "religious_changes_requested|religious_reviewer", label: "Request religious changes" },
    { value: "withdrawal_requested|religious_reviewer", label: "Request withdrawal" },
  ],
  publisher: [
    { value: "correction_requested|publisher", label: "Request a correction" },
    { value: "withdrawal_requested|publisher", label: "Request withdrawal" },
  ],
  author: [{ value: "submitted|author", label: "Submit for review" }],
  research_agent: [{ value: "submitted|research_agent", label: "Submit for review" }],
  administrator: [],
};

const EVENT_LABEL: Record<string, string> = {
  submitted: "Submitted",
  editorial_approved: "Approved editorially",
  editorial_changes_requested: "Editorial changes requested",
  religious_approved: "Religious content approved",
  religious_changes_requested: "Religious changes requested",
  correction_requested: "Correction requested",
  withdrawal_requested: "Withdrawal requested",
};

const short = (sha: string) => sha.slice(0, 12);
const when = (iso: string) => new Date(iso).toISOString().slice(0, 16).replace("T", " ") + " UTC";
const ids = (xs: string[]) => `(${[...new Set(xs)].map((x) => `"${x}"`).join(",")})`;

export default async function WorkspacePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const token = await sessionToken();
  const uid = token ? tokenSubject(token) : null;

  if (!token || !uid) return <SignIn locale={locale} err={sp.err} msg={sp.msg} />;

  try {
    return await Workspace({ locale, token, uid, sp });
  } catch (e) {
    if (e instanceof DbRefusal) return <SignIn locale={locale} err={`The database refused the session: ${e.message}. Sign in again.`} />;
    throw e;
  }
}

function Banner({ msg, err }: { msg?: string; err?: string }) {
  if (err) return <p role="alert" className="ws-banner ws-banner-err">{err}</p>;
  if (msg) return <p role="status" className="ws-banner">{msg}</p>;
  return null;
}

function SignIn({ locale, err, msg }: { locale: string; err?: string; msg?: string }) {
  return (
    <main id="main" className="wrap ws py-12">
      <h1 className="qp-title text-[34px]">Editorial workspace</h1>
      <p className="mt-3 max-w-[62ch] text-[16px] leading-[1.6]">
        A local prototype. Sign in with an identity from the local database. What you can see and do is decided by the
        database for that identity, not by this page.
      </p>
      <Banner msg={msg} err={err} />
      <form action={signIn} className="ws-card mt-6 grid max-w-[420px] gap-3">
        <input type="hidden" name="locale" value={locale} />
        <label className="grid gap-1">
          <span>Email</span>
          <input name="email" type="email" required autoComplete="username" className="ws-input" />
        </label>
        <label className="grid gap-1">
          <span>Password</span>
          <input name="password" type="password" required autoComplete="current-password" className="ws-input" />
        </label>
        <button type="submit" className="ws-button">Sign in</button>
      </form>
      <p className="mt-6 max-w-[62ch] text-[14px] leading-[1.6]">
        The synthetic demo identities and their local passwords are listed in <code>scripts/knowledge/demo-editorial.sql</code>.
        They exist only in the local stack.
      </p>
    </main>
  );
}

async function Workspace({ locale, token, uid, sp }: { locale: string; token: string; uid: string; sp: Record<string, string | undefined> }) {
  const [me] = await rest<Actor[]>(token, `actor?id=eq.${uid}&select=id,kind,display_name`);
  const grants = await rest<Grant[]>(token, `role_grant?actor_id=eq.${uid}&revoked_at=is.null&select=actor_id,role,revoked_at`).catch(() => [] as Grant[]);
  const roles = grants.map((g) => g.role);

  if (!me || roles.length === 0) {
    return (
      <main id="main" className="wrap ws py-12">
        <h1 className="qp-title text-[34px]">Editorial workspace</h1>
        <p className="ws-banner ws-banner-err" role="alert">
          This identity holds no active editorial role, so the database shows it nothing here.
        </p>
        <SignOutForm locale={locale} />
      </main>
    );
  }

  const [statuses, articles, actors, edges, tasks, keys] = await Promise.all([
    rest<Status[]>(token, "ed_revision_status?select=*&order=created_at.desc"),
    rest<Article[]>(token, "ed_article?select=id,path,title,cites_scripture"),
    rest<Actor[]>(token, "actor?select=id,kind,display_name"),
    rest<Edge[]>(token, "kn_edge?review_state=in.(unreviewed,in_review)&select=id,from_id,to_id,relation,confidence,basis,claim_kind,provenance,review_state,created_by&order=created_at&limit=12"),
    rest<Task[]>(token, "agent_task?select=id,title,status,assignee_id,validation,updated_at&order=updated_at.desc&limit=10"),
    rest<Key[]>(token, "reviewer_key?select=key_id,actor_id,role,public_key,revoked_at&order=key_id"),
  ]);
  const name = new Map(actors.map((a) => [a.id, `${a.display_name}${a.kind === "agent" ? " (agent)" : ""}`]));
  const who = (id: string | null) => (id ? name.get(id) ?? id.slice(0, 8) : "archive import");
  const titleOfPath = new Map(articles.map((a) => [a.path, a.title]));

  // Default to the newest revision of the first article: one no other revision replaces.
  const parents = new Set((await rest<{ parent_id: string | null }[]>(token, "ed_revision?select=parent_id&parent_id=not.is.null")).map((r) => r.parent_id));
  const selectedId = sp.rev ?? (statuses.find((s) => !parents.has(s.revision_id)) ?? statuses[0])?.revision_id;
  const selected = statuses.find((s) => s.revision_id === selectedId);
  let revision: Revision | undefined;
  let parent: Revision | undefined;
  let events: Event[] = [];
  let corrections: Correction[] = [];
  if (selected) {
    [revision] = await rest<Revision[]>(token, `ed_revision?id=eq.${selected.revision_id}&select=*`);
    if (revision?.parent_id) [parent] = await rest<Revision[]>(token, `ed_revision?id=eq.${revision.parent_id}&select=*`);
    [events, corrections] = await Promise.all([
      rest<Event[]>(token, `ed_review_event?revision_id=eq.${selected.revision_id}&select=*&order=created_at`),
      rest<Correction[]>(token, `ed_correction?revision_id=eq.${selected.revision_id}&select=*&order=created_at`),
    ]);
  }

  // Titles for the relations under review, and the current hash of each, so a
  // decision is bound to exactly what the reviewer saw.
  const nodeIds = edges.flatMap((e) => [e.from_id, e.to_id]);
  const [nodes, notes, hashes] = await Promise.all([
    nodeIds.length ? rest<{ graph_id: string; title_en: string; kind: string; review_state: string }[]>(token, `kn_node?graph_id=in.${ids(nodeIds)}&select=graph_id,title_en,kind,review_state`) : [],
    nodeIds.length ? rest<Note[]>(token, `kn_note?node_id=in.${ids(nodeIds)}&select=id,node_id,body,claim_kind,provenance,review_state&limit=8`) : [],
    Promise.all(edges.map((e) => rest<string>(token, "rpc/knowledge_hash", { method: "POST", body: { p_table: "kn_edge", p_key: e.id } }).catch(() => ""))),
  ]);
  const node = new Map(nodes.map((n) => [n.graph_id, n]));
  const citations = revision ? citationsIn(revision.body_md) : [];
  const decisions = roles.flatMap((r) => DECISIONS[r] ?? []);
  const isAgent = me.kind === "agent";
  const canReview = !isAgent && (roles.includes("editor") || roles.includes("religious_reviewer"));

  return (
    <main id="main" className="wrap ws py-10">
      <header className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <h1 className="qp-title text-[34px]">Editorial workspace</h1>
          <p className="mt-1 text-[15px]">
            Signed in as <strong>{me.display_name}</strong> ({me.kind}) · roles: {roles.join(", ").replaceAll("_", " ")}
          </p>
        </div>
        <SignOutForm locale={locale} />
      </header>
      <p className="ws-note mt-4 max-w-[80ch]">
        Local prototype. Approvals recorded here are workflow records bound to one revision hash. They do not publish:
        a page is published only when the build verifies Ed25519 signatures that the publisher and a religious reviewer
        make offline with their own keys. {isAgent && "Agents may draft and submit; the database refuses any approval from an agent."}
      </p>
      <Banner msg={sp.msg} err={sp.err} />

      <div className="ws-grid mt-8">
        <nav aria-labelledby="queue-h" className="ws-card">
          <h2 id="queue-h" className="ws-h2">Revisions</h2>
          {statuses.length === 0 ? (
            <p className="mt-3">No revisions are visible to this identity.</p>
          ) : (
            <ul className="mt-3 grid gap-2">
              {statuses.map((s) => (
                <li key={s.revision_id}>
                  <a
                    href={`/${locale}/workspace?rev=${s.revision_id}`}
                    aria-current={s.revision_id === selectedId ? "true" : undefined}
                    className="ws-queue-item"
                  >
                    <span className="block font-semibold">{titleOfPath.get(s.path) ?? s.path}</span>
                    <span className="block font-mono text-[13px]">{short(s.sha256)} · {when(s.created_at)}</span>
                    <span className="block text-[13px]">
                      {parents.has(s.revision_id) ? "Superseded by a later revision · " : ""}
                      {s.withdrawal_requested ? "Withdrawal requested" : s.changes_requested ? "Changes requested" : s.editorial_approved && s.religious_ok ? "Both approvals recorded" : s.editorial_approved ? "Awaiting religious review" : "Awaiting editorial review"}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </nav>

        {selected && revision ? (
          <article aria-labelledby="rev-h" className="grid gap-6">
            <section className="ws-card">
              <h2 id="rev-h" className="ws-h2">{titleOfPath.get(selected.path) ?? selected.path}</h2>
              <dl className="ws-dl mt-3">
                <dt>File</dt><dd><code>{selected.path}</code></dd>
                <dt>Revision hash</dt><dd><code className="break-all">{revision.sha256}</code></dd>
                <dt>Submitted by</dt><dd>{who(revision.submitted_by)}, {when(revision.created_at)}</dd>
                <dt>Previous revision</dt><dd>{parent ? <a href={`/${locale}/workspace?rev=${parent.id}`}><code>{short(parent.sha256)}</code></a> : "None (first revision)"}</dd>
              </dl>
            </section>

            <section aria-labelledby="elig-h" className="ws-card">
              <h2 id="elig-h" className="ws-h2">Publication eligibility (advisory)</h2>
              <ul className="ws-checks mt-3">
                <Check ok={selected.editorial_approved} label="Editorial approval recorded for this exact hash" />
                <Check ok={selected.religious_ok} label="Religious approval recorded for this exact hash (required: the text cites scripture)" />
                <Check ok={!selected.changes_requested} label="No open request for changes or correction" />
                <Check ok={!selected.withdrawal_requested} label="No withdrawal requested" />
                <Check ok={selected.signed_records > 0} label={`Signed publication record stored (${selected.signed_records})`} />
              </ul>
              <p className="mt-3 text-[14px] leading-[1.6]">
                The build's signed gate is the authority. A recorded approval with no valid signatures publishes nothing, and
                signatures made over a different hash do not count.
              </p>
            </section>

            <section aria-labelledby="diff-h" className="ws-card">
              <h2 id="diff-h" className="ws-h2">{parent ? `Changes since ${short(parent.sha256)}` : "Text of this revision"}</h2>
              <pre className="ws-diff mt-3" aria-describedby="diff-key">
                {(parent ? lineDiff(parent.body_md, revision.body_md) : revision.body_md.split("\n").map((text) => ({ op: "same" as const, text }))).map((l, i) =>
                  l.op === "add" ? <ins key={i}>+ {l.text}{"\n"}</ins> : l.op === "del" ? <del key={i}>− {l.text}{"\n"}</del> : <span key={i}>  {l.text}{"\n"}</span>,
                )}
              </pre>
              {parent && <p id="diff-key" className="mt-2 text-[13px]">Lines marked + were added and − were removed.</p>}
            </section>

            <section aria-labelledby="refs-h" className="ws-card">
              <h2 id="refs-h" className="ws-h2">Qur'an and hadith references</h2>
              {citations.length === 0 ? (
                <p className="mt-3">This revision marks no references.</p>
              ) : (
                <ul className="mt-3 grid gap-2">
                  {citations.map((c, i) => (
                    <li key={i}>
                      {c.kind === "quran" ? "Qur'an" : "Hadith"}: <strong>{c.label}</strong>{" "}
                      {c.url ? <a href={c.url} rel="noreferrer" target="_blank">check the source text</a> : <span>no source link listed; the author must add one</span>}
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-3 text-[14px] leading-[1.6]">
                References only. The workspace never shows or generates scripture text; reviewers read it at the verified source.
              </p>
            </section>

            <section aria-labelledby="events-h" className="ws-card">
              <h2 id="events-h" className="ws-h2">Decisions and requests</h2>
              {events.length === 0 && corrections.length === 0 ? (
                <p className="mt-3">Nothing recorded for this revision yet.</p>
              ) : (
                <ol className="ws-timeline mt-3">
                  {events.map((e) => (
                    <li key={`e${e.id}`}>
                      <strong>{EVENT_LABEL[e.event] ?? e.event}</strong> by {who(e.actor_id)} as {e.acting_role.replaceAll("_", " ")}, {when(e.created_at)}
                      {e.note && <span className="block">“{e.note}”</span>}
                      <span className="block font-mono text-[12px]">bound to {short(e.revision_sha256)}</span>
                    </li>
                  ))}
                  {corrections.map((c) => (
                    <li key={`c${c.id}`}>
                      <strong>Correction requested</strong> by {who(c.requested_by)}, {when(c.created_at)}
                      <span className="block">“{c.body}”</span>
                    </li>
                  ))}
                </ol>
              )}

              {decisions.length > 0 && (
                <form action={recordDecision} className="mt-5 grid max-w-[560px] gap-3">
                  <input type="hidden" name="locale" value={locale} />
                  <input type="hidden" name="revision_id" value={revision.id} />
                  <input type="hidden" name="sha256" value={revision.sha256} />
                  <label className="grid gap-1">
                    <span>Record a decision on revision <code>{short(revision.sha256)}</code></span>
                    <select name="decision" required className="ws-input">
                      {decisions.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
                    </select>
                  </label>
                  <label className="grid gap-1">
                    <span>Note (optional)</span>
                    <textarea name="note" rows={2} className="ws-input" />
                  </label>
                  <button type="submit" className="ws-button">Record decision</button>
                </form>
              )}

              {!isAgent && (roles.includes("editor") || roles.includes("religious_reviewer") || roles.includes("publisher")) && (
                <form action={requestCorrection} className="mt-5 grid max-w-[560px] gap-3">
                  <input type="hidden" name="locale" value={locale} />
                  <input type="hidden" name="revision_id" value={revision.id} />
                  <label className="grid gap-1">
                    <span>Request a correction</span>
                    <textarea name="body" rows={2} required className="ws-input" />
                  </label>
                  <button type="submit" className="ws-button ws-button-quiet">Send correction request</button>
                </form>
              )}
            </section>
          </article>
        ) : (
          <p className="ws-card">Select a revision.</p>
        )}
      </div>

      <section aria-labelledby="rel-h" className="ws-card mt-8">
        <h2 id="rel-h" className="ws-h2">Relationships awaiting review</h2>
        <p className="mt-2 max-w-[80ch] text-[14px] leading-[1.6]">
          Proposed links from the archive and from agents. Until a human reviews one, the public site shows it only as
          “proposed, not reviewed”. A relation touching a verse needs a religious reviewer; nobody reviews their own record.
        </p>
        {edges.length === 0 ? (
          <p className="mt-3">Nothing is waiting.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="ws-table">
              <thead>
                <tr><th scope="col">Relation</th><th scope="col">Basis</th><th scope="col">Origin</th><th scope="col">Decision</th></tr>
              </thead>
              <tbody>
                {edges.map((e, i) => (
                  <tr key={e.id}>
                    <td>
                      {node.get(e.from_id)?.title_en ?? e.from_id} <em>{e.relation.replaceAll("_", " ")}</em> {node.get(e.to_id)?.title_en ?? e.to_id}
                      <span className="block font-mono text-[12px]">{e.from_id} → {e.to_id} · {e.confidence}</span>
                    </td>
                    <td className="max-w-[40ch]">{e.basis}<span className="block text-[12px]">{e.claim_kind === "verified_fact" ? "Stated as fact" : "Interpretation"}</span></td>
                    <td>{e.provenance === "ai_generated" ? "AI-generated, unreviewed" : e.provenance === "archive_import" ? "Archive import" : "Human-authored"}<span className="block text-[12px]">{who(e.created_by)}</span></td>
                    <td>
                      {canReview && hashes[i] ? (
                        <form action={reviewRelation} className="flex flex-wrap gap-2">
                          <input type="hidden" name="locale" value={locale} />
                          <input type="hidden" name="rev" value={selectedId ?? ""} />
                          <input type="hidden" name="table" value="kn_edge" />
                          <input type="hidden" name="key" value={e.id} />
                          <input type="hidden" name="hash" value={hashes[i]} />
                          <button name="decision" value="reviewed" className="ws-button ws-button-small">Mark reviewed</button>
                          <button name="decision" value="rejected" className="ws-button ws-button-small ws-button-quiet">Reject</button>
                        </form>
                      ) : (
                        <span className="text-[13px]">{isAgent ? "Agents cannot review" : "Needs an editor or religious reviewer"}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {notes.length > 0 && (
          <>
            <h3 className="ws-h3 mt-6">Research notes on these records</h3>
            <ul className="mt-2 grid gap-3">
              {notes.map((n) => (
                <li key={n.id} className="max-w-[80ch] text-[14px] leading-[1.6]">
                  <strong>{node.get(n.node_id)?.title_en ?? n.node_id}</strong>, {n.claim_kind === "interpretation" ? "interpretation" : "fact"},{" "}
                  {n.provenance === "ai_generated" ? "AI-generated and unreviewed" : n.provenance.replaceAll("_", " ")}:
                  <span className="block">{n.body}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <div className="ws-grid-2 mt-8">
        <section aria-labelledby="tasks-h" className="ws-card">
          <h2 id="tasks-h" className="ws-h2">Agent tasks</h2>
          {tasks.length === 0 ? <p className="mt-3">No tasks visible to this identity.</p> : (
            <ul className="mt-3 grid gap-2">
              {tasks.map((t) => (
                <li key={t.id}><strong>{t.title}</strong> · {t.status.replaceAll("_", " ")} · {who(t.assignee_id)}</li>
              ))}
            </ul>
          )}
        </section>
        <section aria-labelledby="keys-h" className="ws-card">
          <h2 id="keys-h" className="ws-h2">Registered signing keys (public only)</h2>
          {keys.length === 0 ? <p className="mt-3">No keys registered.</p> : (
            <ul className="mt-3 grid gap-2">
              {keys.map((k) => (
                <li key={k.key_id}>
                  <strong>{k.key_id}</strong> · {who(k.actor_id)} · {k.role.replaceAll("_", " ")} · {k.revoked_at ? "revoked" : "active"}
                  <span className="block break-all font-mono text-[12px]">{k.public_key}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-[14px] leading-[1.6]">Private keys never enter this database, this site or any agent's machine.</p>
        </section>
      </div>
    </main>
  );
}

function Check({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li data-ok={ok}>
      <span aria-hidden="true" className="ws-mark">{ok ? "✓" : "○"}</span>
      <span className="sr-only">{ok ? "Done: " : "Not yet: "}</span>
      {label}
    </li>
  );
}

function SignOutForm({ locale }: { locale: string }) {
  return (
    <form action={signOut}>
      <input type="hidden" name="locale" value={locale} />
      <button type="submit" className="ws-button ws-button-quiet">Sign out</button>
    </form>
  );
}
