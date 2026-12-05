import { NextResponse } from "next/server";
import { fetchAyahContent, sourceLineFor } from "@/lib/cards/content";
import { assertAyahRange, MAX_AYAH_RANGE } from "@/lib/quran";

/**
 * Read-only card *content* endpoint — not part of the export/capture path
 * (that stays fully client-side and server-round-trip-free, per Prompt G
 * §5). This exists so any future consumer (the admin Card Studio, a link
 * unfurler, this phase's own tests) can resolve the exact text a card
 * would carry — surah name and root count come from the caller, never
 * this endpoint, and the verse/translation always come from `lib/quran.ts`
 * by reference (protocol hard rule 1). No Supabase, no schema touched.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;

  const surah = Number(params.get("surah"));
  const from = Number(params.get("from"));
  const to = params.get("to") ? Number(params.get("to")) : from;
  const surahName = params.get("surahName");
  const root = params.get("root") ?? undefined;
  const rootOccurrences = params.get("occurrences")
    ? Number(params.get("occurrences"))
    : undefined;

  if (!surahName) {
    return NextResponse.json({ error: "surahName is required" }, { status: 400 });
  }
  // Reject anything outside the sūrah or longer than MAX_AYAH_RANGE before
  // a single upstream request is made (S-09: unbounded fan-out).
  try {
    assertAyahRange(surah, from, to);
  } catch (error) {
    return NextResponse.json(
      {
        error: `${error instanceof RangeError ? error.message : "invalid reference"}. Use surah 1–114, with from and to inside that sūrah and no more than ${MAX_AYAH_RANGE} āyāt apart.`,
      },
      { status: 400 },
    );
  }

  try {
    const ayah = await fetchAyahContent({ surah, surahName, from, to, root, rootOccurrences });
    return NextResponse.json({
      surah: ayah.surah,
      from: ayah.from,
      to: ayah.to,
      arabic: ayah.arabic,
      translation: ayah.translation,
      translationEdition: ayah.translationEdition,
      sourceLine: sourceLineFor(ayah),
    });
  } catch {
    return NextResponse.json(
      { error: "could not resolve that verse from the Quran API" },
      { status: 502 },
    );
  }
}
