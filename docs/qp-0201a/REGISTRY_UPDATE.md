# Registry update — QP-0201A (5 Dec 2026)

Written to Google Sheet `QP_Resources_Tools_List`
(`1jVKftHdIpPuYjzWAW-jYUwpZyH8Re4TTnZz7qSXX6bE`) by Claude Code.

## Tool Test Log

**Filled (previously empty cells E–N):**

| Row | Test | Result recorded |
|---|---|---|
| 4 | TEST-003 · UI-01 existing tokens preview | Pass (tsc, test:ornament 15/15, cards 33/33, build). Contrast finding: signal 3.69:1, gold 2.35:1 on paper. Decision: keep tokens, direction pending F-01 |
| 6 | TEST-005 · ART-08 original SVG border | Pass (8 geometry tests, aria-hidden, RTL). ART-08 Reference; ART-09 Skip (unlicensed); original khatam used |

**Appended (rows 11–18).** "Inspected, not run" means licence and README only;
nothing was installed or executed.

| Test | Resource | QA |
|---|---|---|
| TEST-010 | OPS-35 T3 Code | Not tested (not installed) |
| TEST-011 | quran-api editions | **FAIL**: `eng-saheeh` 404 |
| TEST-012 | VID-22 papercut-explainer | Inspected; SFX/music rights unknown |
| TEST-013 | CLIP-06 ReelForge | Inspected, not run |
| TEST-014 | VID-08 vox-director | Inspected; needs paid API → skip |
| TEST-015 | CARE-02 / CARE-03 | No licence / AGPL → reference only |
| TEST-016 | CHAT-10 / CHAT-11 | Stale → skip / primary reference |
| TEST-017 | DB-01 / Supabase project | Remote paused; proposal only |

## Dated Rollout

Row 31 appended: **QP-0201A**, status "Done locally, awaiting founder review",
owner Claude Code, pointing to `docs/HANDOFF.md`.

## Not changed

Resource Playbook evidence columns (assigned to Cowork, QP-0201G), Dashboard,
Agent Workflows, QP Tool Stack, Repo Audit. No row was marked verified without
evidence.
