/**
 * Test double for the two Quran sources. Text values are placeholders like
 * "ar 55:7", never verse text (protocol hard rule 1).
 */
export type SourceBehaviour = (url: string) => Response | Promise<Response> | "throw-timeout" | "throw-network" | undefined;

export interface MockStats {
  calls: string[];
  maxInFlight: number;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/** Default answers: every reference resolves to a placeholder. */
export function placeholderAnswer(url: string): Response {
  const qa = url.match(/editions\/([^/]+)\/(\d+)\/(\d+)(?:\.min)?\.json$/);
  if (qa) {
    return json({ chapter: Number(qa[2]), verse: Number(qa[3]), text: `${qa[1]} ${qa[2]}:${qa[3]}` });
  }
  const ac = url.match(/surah\/(\d+)\/([^?]+)\?offset=(\d+)&limit=(\d+)$/);
  if (ac) {
    const [surah, edition, offset, limit] = [Number(ac[1]), ac[2], Number(ac[3]), Number(ac[4])];
    return json({
      code: 200,
      status: "OK",
      data: {
        number: surah,
        edition: { identifier: edition },
        ayahs: Array.from({ length: limit }, (_, i) => ({
          numberInSurah: offset + i + 1,
          text: `${edition} ${surah}:${offset + i + 1}`,
        })),
      },
    });
  }
  return new Response("not found", { status: 404 });
}

/**
 * Replaces global fetch for the duration of `run`. `behaviour` may return a
 * Response, a failure mode, or undefined to fall through to placeholders.
 */
export async function withMockSources<T>(
  run: (stats: MockStats) => Promise<T>,
  behaviour: SourceBehaviour = () => undefined,
  delayMs = 0,
): Promise<T> {
  const original = globalThis.fetch;
  const stats: MockStats = { calls: [], maxInFlight: 0 };
  let inFlight = 0;
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input);
    stats.calls.push(url);
    inFlight++;
    stats.maxInFlight = Math.max(stats.maxInFlight, inFlight);
    try {
      if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
      const b = await behaviour(url);
      if (b === "throw-timeout") throw new DOMException("timed out", "TimeoutError");
      if (b === "throw-network") throw new TypeError("fetch failed");
      return b ?? placeholderAnswer(url);
    } finally {
      inFlight--;
    }
  }) as typeof fetch;
  try {
    return await run(stats);
  } finally {
    globalThis.fetch = original;
  }
}
