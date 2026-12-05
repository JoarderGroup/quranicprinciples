/**
 * Ornament tones map to EXISTING contract tokens only (DESIGN-CONTRACT.md
 * §Colour). No hex here — tokens.css stays the only file with hex.
 *   line   — the ornament stroke
 *   ground — the field the ornament sits on
 */
export type OrnamentTone = "manuscript" | "deep" | "night";

export const TONES: Record<OrnamentTone, { line: string; ground: string; boss: string }> = {
  /* Gold on bone — the manuscript page. Default. */
  manuscript: { line: "var(--gold)", ground: "var(--paper)", boss: "var(--gold)" },
  /* Gold on deep green — the tradition register (contract: --deep). */
  deep: { line: "var(--gold)", ground: "var(--orn-deep-ground, var(--deep))", boss: "var(--gold)" },
  /* Gold on ink — night reading / mashrabiya direction. */
  night: { line: "var(--gold)", ground: "var(--ink)", boss: "var(--gold)" },
};
