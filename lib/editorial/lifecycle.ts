/**
 * Editorial lifecycle for every QP article (content contract §3).
 *
 *   draft → research_complete → editorial_review → religious_review* → approved
 *         → scheduled → published → revised → editorial_review …
 *
 * (*) religious review is required whenever the piece cites the Qur'an or a
 * hadith, or makes an interpretive claim. It cannot be skipped.
 *
 * Agents (Hermes, Cowork, Claude) may only move a piece up to editorial
 * review. Every step after that names a human role. Scheduling never
 * publishes by itself: autonomous publishing is not switched on, so
 * scheduled → published also needs a human.
 */

export const LIFECYCLE = [
  "draft",
  "research_complete",
  "editorial_review",
  "religious_review",
  "approved",
  "scheduled",
  "published",
  "revised",
] as const;
export type LifecycleState = (typeof LIFECYCLE)[number];

export type Actor = "agent" | "author" | "editor" | "religious_reviewer" | "owner";

/** States an agent is allowed to write into a packet. */
export const AGENT_STATES: readonly LifecycleState[] = ["draft", "research_complete", "editorial_review"];

interface Rule {
  to: LifecycleState;
  by: readonly Actor[];
}

const HUMAN_EDITORS: readonly Actor[] = ["editor", "owner"];

const RULES: Record<LifecycleState, readonly Rule[]> = {
  draft: [{ to: "research_complete", by: ["agent", "author", "editor", "owner"] }],
  research_complete: [
    { to: "editorial_review", by: ["agent", "author", "editor", "owner"] },
    { to: "draft", by: ["agent", "author", "editor", "owner"] },
  ],
  editorial_review: [
    { to: "religious_review", by: HUMAN_EDITORS },
    { to: "approved", by: HUMAN_EDITORS },
    { to: "draft", by: HUMAN_EDITORS },
  ],
  religious_review: [
    { to: "approved", by: ["religious_reviewer"] },
    { to: "editorial_review", by: ["religious_reviewer", ...HUMAN_EDITORS] },
  ],
  approved: [
    { to: "scheduled", by: HUMAN_EDITORS },
    { to: "published", by: HUMAN_EDITORS },
    { to: "editorial_review", by: HUMAN_EDITORS },
  ],
  scheduled: [
    { to: "published", by: HUMAN_EDITORS },
    { to: "approved", by: HUMAN_EDITORS },
  ],
  published: [{ to: "revised", by: ["author", ...HUMAN_EDITORS] }],
  revised: [{ to: "editorial_review", by: ["agent", "author", ...HUMAN_EDITORS] }],
};

export interface ReviewFacts {
  ayahRefs: number;
  hadithRefs: number;
  interpretive?: boolean;
  /** Set once a religious reviewer has signed off this revision. */
  religiousReviewDone?: boolean;
}

export function needsReligiousReview(f: ReviewFacts) {
  return f.ayahRefs > 0 || f.hadithRefs > 0 || Boolean(f.interpretive);
}

export type TransitionResult = { ok: true } | { ok: false; reason: string };

export function canTransition(
  from: LifecycleState,
  to: LifecycleState,
  actor: Actor,
  facts: ReviewFacts,
): TransitionResult {
  const rule = RULES[from].find((r) => r.to === to);
  if (!rule) return { ok: false, reason: `${from} → ${to} is not a lifecycle step` };
  if (!rule.by.includes(actor)) {
    return { ok: false, reason: `${from} → ${to} needs ${rule.by.join(" or ")}, not ${actor}` };
  }
  if (from === "editorial_review" && to === "approved" && needsReligiousReview(facts) && !facts.religiousReviewDone) {
    return { ok: false, reason: "cites the Qur'an or hadith: religious review is required before approval" };
  }
  return { ok: true };
}

/** Whether a page in this state may be shown to the public and indexed. */
export function isPublic(state: LifecycleState) {
  return state === "published" || state === "revised";
}
