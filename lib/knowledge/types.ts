/**
 * Relationship interface for the QP knowledge graph.
 *
 * This is a read model, not a second graph. Every relation is derived from a
 * record that already exists (the principle record and its ayah_ref rows,
 * the journal Markdown and its citations, the vocabulary record built from the
 * principle) and carries `basis`: the record it was read from. Nothing here is
 * stored, and nothing is added by hand to fill a page.
 *
 * Entity ids follow the existing identifiers: principle and word slugs, the
 * journal route (`locale/series/slug`), and `surah:ayah` for an āyah.
 */

export type EntityKind =
  | "principle"
  | "word"
  | "ayah"
  | "article"
  | "hadith"
  | "history"
  | "revelation"
  | "concept"
  | "source";

export interface EntityRef {
  kind: EntityKind;
  id: string;
}

/** How far a record has been checked. Shown on every card. */
export type ReviewState = "reviewed" | "author-cited" | "by-reference" | "sample" | "draft";

export type RelationKind =
  | "cites" // article or principle → āyah / hadith
  | "anchored-in" // word → āyah
  | "names" // principle → the word that names it
  | "named-by" // word → principle
  | "further-reading"; // anything → external source

export interface Relation {
  from: EntityRef;
  to: EntityRef;
  kind: RelationKind;
  /** The record this edge was read from, e.g. "lib/mock/principle.ts ayahRefs a01". */
  basis: string;
}

export interface EntitySummary {
  ref: EntityRef;
  title: string;
  /** Arabic display form, rendered through <Bidi>, never translated text. */
  arabic?: string;
  subtitle?: string;
  href?: string;
  external?: boolean;
  review: ReviewState;
}

export const refKey = (r: EntityRef) => `${r.kind}:${r.id}`;

/**
 * The id the same entity has in the archived typed graph
 * (Qp-tree-archive/lib/graph/types.ts: "v:55:7-9", "c:mizan", "s:55").
 * Used when that graph is imported (QP-0202D) so ids are joined, not
 * duplicated. Returns null where the archive has no equivalent node type.
 */
export function archiveGraphId(r: EntityRef, graphIds: Record<string, string | null> = {}): string | null {
  if (r.kind === "ayah") return `v:${r.id}`;
  if (r.kind === "word" || r.kind === "principle" || r.kind === "concept") return graphIds[refKey(r)] ?? null;
  return null;
}
