import { principle, ayahRefs } from "@/lib/mock/principle";
import { notesFor } from "@/lib/journal/citations";
import type { JournalEntry } from "@/lib/journal/content";
import { vocabulary } from "./vocabulary";
import type { EntityRef, EntitySummary, Relation } from "./types";
import { refKey } from "./types";

/* Relations derived from existing records. See types.ts for the rules. */

function ayahRange(surah: number, from: number, to?: number): EntityRef {
  return { kind: "ayah", id: `${surah}:${from}${to ? `-${to}` : ""}` };
}

export function principleRelations(): Relation[] {
  const p: EntityRef = { kind: "principle", id: principle.slug };
  const out: Relation[] = ayahRefs.map((a) => ({
    from: p,
    to: ayahRange(a.surah, a.ayah),
    kind: "cites",
    basis: `principle ${principle.id} ayah_ref ${a.id}`,
  }));
  for (const w of vocabulary.filter((w) => w.relatedPrinciples.includes(principle.slug))) {
    out.push({ from: p, to: { kind: "word", id: w.slug }, kind: "names", basis: `principle.name_ar = word ${w.id}` });
  }
  return out;
}

export function wordRelations(): Relation[] {
  return vocabulary.flatMap((w) => [
    ...w.references.map((r) => ({
      from: { kind: "word", id: w.slug } as EntityRef,
      to: ayahRange(r.surah, r.ayah),
      kind: "anchored-in" as const,
      basis: `vocabulary ${w.id} references`,
    })),
    ...w.relatedPrinciples.map((slug) => ({
      from: { kind: "word", id: w.slug } as EntityRef,
      to: { kind: "principle", id: slug } as EntityRef,
      kind: "named-by" as const,
      basis: `vocabulary ${w.id} relatedPrinciples`,
    })),
  ]);
}

export function articleRef(e: Pick<JournalEntry, "locale" | "series" | "slug">): EntityRef {
  return { kind: "article", id: `${e.locale}/${e.series}/${e.slug}` };
}

/** Every Qur'an and hadith citation the author marked, deduplicated. */
export function articleRelations(entry: JournalEntry): Relation[] {
  const from = articleRef(entry);
  const seen = new Set<string>();
  const out: Relation[] = [];
  for (const section of entry.sections) {
    for (const { citation: c } of notesFor(section.body, entry.references)) {
      const to: EntityRef =
        c.kind === "quran"
          ? ayahRange(c.surah, c.from, c.to)
          : { kind: "hadith", id: c.refs.map((r) => `${r.collection}:${r.number}${r.suffix ?? ""}`).join("+") };
      if (seen.has(refKey(to))) continue;
      seen.add(refKey(to));
      out.push({ from, to, kind: "cites", basis: `${entry.slug}.md citation "${c.label}"` });
    }
  }
  return out;
}

/** All relations whose source is `ref`. */
export function relationsFrom(ref: EntityRef, entries: JournalEntry[] = []): Relation[] {
  const all = [...principleRelations(), ...wordRelations(), ...entries.flatMap(articleRelations)];
  return all.filter((r) => refKey(r.from) === refKey(ref));
}

/** Relations that point at `ref`, e.g. which articles cite an āyah. */
export function relationsTo(ref: EntityRef, entries: JournalEntry[] = []): Relation[] {
  const all = [...principleRelations(), ...wordRelations(), ...entries.flatMap(articleRelations)];
  return all.filter((r) => refKey(r.to) === refKey(ref));
}

/** A display summary for an entity, or null when there is no record for it. */
export function summarize(ref: EntityRef, entries: JournalEntry[] = []): EntitySummary | null {
  switch (ref.kind) {
    case "principle":
      return ref.id === principle.slug
        ? { ref, title: principle.name_translit, arabic: principle.name_ar, subtitle: principle.name_en, href: `/p/${principle.slug}`, review: "sample" }
        : null;
    case "word": {
      const w = vocabulary.find((v) => v.slug === ref.id);
      return w ? { ref, title: w.transliteration, arabic: w.arabic, subtitle: w.meaning.en, href: `/words/${w.slug}`, review: w.review === "approved" ? "reviewed" : "draft" } : null;
    }
    case "ayah": {
      const [surah, range] = ref.id.split(":");
      const [from, to] = range.split("-");
      return {
        ref,
        title: `Qur'an ${surah}:${from}${to ? `–${to}` : ""}`,
        subtitle: "Arabic by reference",
        href: `https://quran.com/${surah}/${from}${to ? `-${to}` : ""}`,
        external: true,
        review: "by-reference",
      };
    }
    case "article": {
      const e = entries.find((x) => refKey(articleRef(x)) === refKey(ref));
      return e ? { ref, title: e.title, subtitle: `${e.seriesTitle}, episode ${e.episode}`, href: `/journal/${e.series}/${e.slug}`, review: "author-cited" } : null;
    }
    default:
      return null;
  }
}
