import type { PrincipleRecord, ProposedConcept } from "@/lib/knowledge/principles";
import type { VocabularyRecord } from "@/lib/knowledge/vocabulary";

/**
 * QP-0202 database-backed read layer, behind QP_KNOWLEDGE_DB=on (off by
 * default). Reads use the public (anon) key only, so the database's RLS
 * decides what is visible: reviewed records, never drafts. The local records
 * in lib/knowledge stay the fallback: when the flag is off nothing here runs;
 * when the database fails or times out, pages render the local records and
 * say so. Graph ids and slugs are the same in both, so URLs do not change.
 *
 * Unreviewed archive relations are read only through proposed_links(), which
 * returns ids, relation, confidence and a title, and are always rendered as
 * "proposed, not reviewed". Model-written notes are never read here.
 */

export type DataSource = "local" | "database" | "local-fallback";

export interface KnowledgeView<T> {
  source: DataSource;
  value: T;
  /** Set when the database was asked and failed. */
  error?: string;
}

export function knowledgeDbEnabled(env: Record<string, string | undefined> = process.env) {
  return env.QP_KNOWLEDGE_DB === "on" && !!env.NEXT_PUBLIC_SUPABASE_URL && !!publicKey(env);
}

function publicKey(env: Record<string, string | undefined>) {
  return env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
}

async function query<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const key = publicKey(process.env)!;
  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/${path}`, {
    method: init?.method ?? "GET",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(3000),
    next: { revalidate: 60 },
  });
  if (!res.ok) throw new Error(`knowledge db ${res.status}`);
  return (await res.json()) as T;
}

/** Run a database read; on any failure fall back to the local value. */
async function withFallback<T>(local: T, read: () => Promise<T>): Promise<KnowledgeView<T>> {
  if (!knowledgeDbEnabled()) return { source: "local", value: local };
  try {
    return { source: "database", value: await read() };
  } catch (e) {
    console.warn(`[knowledge] database read failed, using local records: ${(e as Error).message}`);
    return { source: "local-fallback", value: local, error: (e as Error).message };
  }
}

interface NodeRow {
  graph_id: string;
  kind: string;
  slug: string | null;
  title_en: string;
  arabic_label: string | null;
  transliteration: string | null;
  review_state: string;
}
interface EdgeRow { from_id: string; to_id: string; relation: string; confidence: ProposedConcept["confidence"]; basis: string }
interface ProposedRow { from_id: string; to_id: string; relation: string; confidence: ProposedConcept["confidence"]; other_title: string }
interface SourceRow { kn_source: { citation: string; url: string | null } | null }

const asRelation = (r: string): ProposedConcept["relation"] => (r === "contrasts_with" ? "contrasts_with" : "connected_to");

/** Reviewed (public) node by slug or graph id. RLS returns nothing for drafts. */
async function reviewedNode(filter: string) {
  const rows = await query<NodeRow[]>(`kn_node?${filter}&review_state=eq.reviewed&select=graph_id,kind,slug,title_en,arabic_label,transliteration,review_state`);
  return rows[0] ?? null;
}

export interface PrincipleOverlay {
  record: PrincipleRecord | undefined;
  /** Relations a human reviewed, both ends reviewed. */
  reviewedConcepts: (ProposedConcept & { basis: string })[];
}

/**
 * The principle as the reviewed library holds it. A reviewed database record
 * takes precedence; a local draft record stays as it is (labelled draft) and
 * gains the database's reviewed links and its list of proposed links.
 */
export async function principleFromLibrary(slug: string, local: PrincipleRecord | undefined): Promise<KnowledgeView<PrincipleOverlay>> {
  return withFallback<PrincipleOverlay>({ record: local, reviewedConcepts: [] }, async () => {
    const node = await reviewedNode(`slug=eq.${encodeURIComponent(slug)}&kind=eq.principle`);
    const graphId = node?.graph_id ?? local?.graphId;
    if (!graphId) return { record: undefined, reviewedConcepts: [] };
    const [edges, proposed, sources] = await Promise.all([
      query<EdgeRow[]>(`kn_edge?or=(from_id.eq.${graphId},to_id.eq.${graphId})&select=from_id,to_id,relation,confidence,basis`),
      query<ProposedRow[]>("rpc/proposed_links", { method: "POST", body: { p_graph_id: graphId } }),
      query<SourceRow[]>(`kn_node_source?node_id=eq.${graphId}&select=kn_source(citation,url)`),
    ]);
    const otherIds = [...new Set(edges.map((e) => (e.from_id === graphId ? e.to_id : e.from_id)))];
    const others = otherIds.length
      ? await query<NodeRow[]>(`kn_node?graph_id=in.(${otherIds.map((i) => `"${i}"`).join(",")})&select=graph_id,title_en,kind`)
      : [];
    const title = new Map(others.map((o) => [o.graph_id, o.title_en]));
    // RLS returns only reviewed edges whose two ends are reviewed.
    const reviewedConcepts = edges
      .map((e) => {
        const other = e.from_id === graphId ? e.to_id : e.from_id;
        return { graphId: other, title: title.get(other) ?? other, relation: asRelation(e.relation), confidence: e.confidence, basis: e.basis };
      });
    const proposedConcepts: ProposedConcept[] = proposed
      .filter((p) => !p.to_id.startsWith("v:") && !p.from_id.startsWith("v:"))
      .map((p) => ({ graphId: p.from_id === graphId ? p.to_id : p.from_id, title: p.other_title, relation: asRelation(p.relation), confidence: p.confidence }));
    const reviewedSources = sources
      .map((s) => s.kn_source)
      .filter((s): s is { citation: string; url: string } => !!s && !!s.url)
      .map((s) => ({ label: s.citation, url: s.url }));

    if (node) {
      // A reviewed database principle: only reviewed fields; the rest is empty and says so.
      const record: PrincipleRecord = {
        slug: node.slug ?? slug,
        graphId: node.graph_id,
        arabic: node.arabic_label ?? "",
        transliteration: node.transliteration ?? "",
        names: { en: { value: node.title_en, review: "reviewed" }, bn: local?.names.bn ?? null },
        root: local?.root ?? "",
        quranRefs: local?.quranRefs ?? [],
        vocabulary: local?.vocabulary ?? [],
        proposedConcepts,
        linguistic: null,
        interpretations: [],
        applications: [],
        review: "reviewed",
        reviewer: null,
        sources: reviewedSources,
        revisions: local?.revisions ?? [],
        furtherLearning: local?.furtherLearning ?? [],
        samplePreview: local?.samplePreview ?? false,
      };
      return { record, reviewedConcepts };
    }
    if (!local) return { record: undefined, reviewedConcepts: [] };
    return {
      record: { ...local, proposedConcepts: proposedConcepts.length ? proposedConcepts : local.proposedConcepts },
      reviewedConcepts,
    };
  });
}

/** Reviewed principles the database holds that have no local record yet. */
export async function libraryPrinciples(localSlugs: string[]): Promise<KnowledgeView<NodeRow[]>> {
  return withFallback<NodeRow[]>([], async () => {
    const rows = await query<NodeRow[]>("kn_node?kind=eq.principle&review_state=eq.reviewed&slug=not.is.null&select=graph_id,kind,slug,title_en,arabic_label,transliteration,review_state&order=title_en");
    return rows.filter((r) => r.slug && !localSlugs.includes(r.slug));
  });
}

interface WordRow { graph_id: string; arabic: string; transliteration: string; gloss_en: string | null; kn_root: { letters: string } | null }

function wordRecord(node: NodeRow, w: WordRow | undefined): VocabularyRecord {
  return {
    id: node.graph_id,
    slug: node.slug ?? node.graph_id,
    graphId: node.graph_id,
    arabic: w?.arabic ?? node.arabic_label ?? "",
    transliteration: w?.transliteration ?? node.transliteration ?? "",
    root: w?.kn_root?.letters ?? "",
    meaning: { en: w?.gloss_en ?? node.title_en, bn: null },
    references: [],
    occurrences: null,
    linguisticNote: null,
    contextualNote: null,
    relatedPrinciples: [],
    attribution: ["Reviewed record in the QP knowledge library."],
    review: "approved",
  };
}

/** Vocabulary: reviewed database words first, then local records not yet in it. */
export async function libraryWords(local: VocabularyRecord[]): Promise<KnowledgeView<VocabularyRecord[]>> {
  return withFallback(local, async () => {
    const nodes = await query<NodeRow[]>("kn_node?kind=eq.word&review_state=eq.reviewed&slug=not.is.null&select=graph_id,kind,slug,title_en,arabic_label,transliteration,review_state");
    const words = nodes.length
      ? await query<WordRow[]>(`kn_word?graph_id=in.(${nodes.map((n) => `"${n.graph_id}"`).join(",")})&select=graph_id,arabic,transliteration,gloss_en,kn_root(letters)`)
      : [];
    const fromDb = nodes.map((n) => wordRecord(n, words.find((w) => w.graph_id === n.graph_id)));
    const dbSlugs = new Set(fromDb.map((w) => w.slug));
    return [...fromDb, ...local.filter((w) => !dbSlugs.has(w.slug))];
  });
}

export async function libraryWord(slug: string, local: VocabularyRecord | undefined): Promise<KnowledgeView<VocabularyRecord | undefined>> {
  return withFallback(local, async () => {
    const node = await reviewedNode(`slug=eq.${encodeURIComponent(slug)}&kind=eq.word`);
    if (!node) return local;
    const [w] = await query<WordRow[]>(`kn_word?graph_id=eq.${node.graph_id}&select=graph_id,arabic,transliteration,gloss_en,kn_root(letters)`);
    const fromDb = wordRecord(node, w);
    // Keep local references and notes only if the local record is the same word.
    return local ? { ...fromDb, references: local.references, relatedPrinciples: local.relatedPrinciples } : fromDb;
  });
}

export interface LibraryFigure {
  graphId: string;
  name: string;
  arabic: string | null;
  bornAh: number | null;
  diedAh: number | null;
  datesBasis: string | null;
  teachers: string[];
  students: string[];
}

/** Reviewed historical figures, with reviewed teacher–student relations. */
export async function libraryFigures(): Promise<KnowledgeView<LibraryFigure[]>> {
  return withFallback<LibraryFigure[]>([], async () => {
    const nodes = await query<NodeRow[]>("kn_node?kind=eq.figure&review_state=eq.reviewed&select=graph_id,kind,slug,title_en,arabic_label,transliteration,review_state&order=title_en");
    if (!nodes.length) return [];
    const ids = nodes.map((n) => `"${n.graph_id}"`).join(",");
    const [hist, taught] = await Promise.all([
      query<{ graph_id: string; born_ah: number | null; died_ah: number | null; dates_basis: string | null }[]>(`kn_historical?graph_id=in.(${ids})&select=graph_id,born_ah,died_ah,dates_basis`),
      query<EdgeRow[]>(`kn_edge?relation=eq.teacher_of&select=from_id,to_id,relation,confidence,basis`),
    ]);
    const name = new Map(nodes.map((n) => [n.graph_id, n.title_en]));
    return nodes.map((n) => {
      const h = hist.find((x) => x.graph_id === n.graph_id);
      return {
        graphId: n.graph_id,
        name: n.title_en,
        arabic: n.arabic_label,
        bornAh: h?.born_ah ?? null,
        diedAh: h?.died_ah ?? null,
        datesBasis: h?.dates_basis ?? null,
        teachers: taught.filter((e) => e.to_id === n.graph_id).map((e) => name.get(e.from_id) ?? e.from_id),
        students: taught.filter((e) => e.from_id === n.graph_id).map((e) => name.get(e.to_id) ?? e.to_id),
      };
    });
  });
}
