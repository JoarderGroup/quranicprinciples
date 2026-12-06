# Execution backlog — dependency ordered

QP-0201A · 5 Dec 2026. Effort is agent-hours of focused work plus review, not
calendar time; proposed dates in the registry are targets, not promises. A work
package starts only when its dependencies are accepted and its founder
approvals are recorded in `_STATE.md`.

Agents: **CC** Claude Code · **CX** Codex · **CW** Claude Cowork · **HM**
Hermes · **F** founder · **RV** qualified religious reviewer.

## Stage 1 — Infrastructure and resource baseline

| ID | Agent | Depends on | Resources | Scope | Acceptance | Effort | Founder approval |
|---|---|---|---|---|---|---|---|
| QP-0201A | CC | — | repo, Vercel, Supabase, sheet | Baseline, docs, visual prototype | This PR; docs/HANDOFF.md | done | review PR |
| QP-0201B | CX | 0201A | OPS-18, OPS-05 | Independent audit of 0201A + repo security pass | Written review; findings filed; no code changes except tests | 3–4 h | — |
| QP-0201C | F | — | Vercel, git | Resolve production provenance: push or retire `agent/journal-launch`; decide what prod should serve | Prod deployment traceable to a `main` commit | 0.5 h | **yes** |
| QP-0201D | CX | 0201B | npm | Upgrade Next.js and vulnerable deps (S-01) — **draft PR #12, 5 Dec** | `npm audit --omit=dev` clean of high/critical; all suites + screenshots unchanged | 2–3 h | merge |
| QP-0201E | CX | — | quran-api | Fix English edition id: **draft PR #11, 5 Dec** (AlQuran Cloud `en.sahih`, source hardening). Licence evidence in `docs/quran/TRANSLATION_SOURCE.md` | Translation renders; contract test | 1 h | **yes — choose translation and confirm rights (F-03)** |
| QP-0201F | CC | — | Header.tsx | Fix 482 px mobile overflow from Subscribe chip: **fixed by PR #8** (Header rewrite); visual suite 28/28 on `integration/qp-0201e` | `scrollWidth == clientWidth` at 390 px on all routes (CDP check) | 1 h | — |
| QP-0201G | CW | — | Drive, sheet | Fill Resource Playbook evidence columns from `RESOURCE_MAP.md`; mark ART-05 = ART-12 duplicate | Sheet rows updated with evidence links | 2 h | — |
| QP-0201H | F/CC | — | git | Repair worktree paths; commit or archive the three dirty checkouts; move repos out of Drive-synced folders | `git worktree list` paths exist; no uncommitted work in synced folders | 1 h | **yes** |

## Stage 2 — Islamic design system and magazine foundation

| ID | Agent | Depends on | Resources | Scope | Acceptance | Effort | Founder approval |
|---|---|---|---|---|---|---|---|
| QP-0203A | F | 0201A | `/lab/directions` | Pick direction; rule on DESIGN.md §7 decisions | Decisions logged in `_STATE.md` | 0.5 h | **yes** |
| QP-0203B | CC | 0203A | DESIGN.md, ART-11 | Promote approved components out of `lab`; contract change for any approved additions (Amiri, contrast fixes) | `CONTRACT-CHANGE` entry; tokens updated; no hex outside tokens | 4–6 h | merge |
| QP-0203C | CC | 0203B, 0201E | EditorialArticle | Real article template on `/p/[slug]` and journal entries with margin source notes | One real, reviewed article renders; screenshots | 6–8 h | content approval |
| QP-0203D | CC | 0203B | home page | Magazine home: featured story, word of the day, series rails | Lighthouse a11y ≥ 95; mobile no overflow | 6–8 h | design sign-off |
| QP-0203E | CX | 0203C/D | Playwright | Visual regression + axe suite for all public routes, 3 locales, light/dark | CI job green | 4 h | — |
| QP-0203 M1 | CC | — | home, article | Hāshiya home + article — **merged to `main` 6 Dec (PR #14)** | live | done | done |
| QP-0203 M2–M3 | CC | M1 | shell, journal, knowledge | Nav/IA, breadcrumbs, article notes and connections, relationship read model, vocabulary page, content contract, SEO — **draft PR, `feature/qp-0203-m2m3`** | `docs/qp-0203/M2M3.md`; suites green | done | **merge** |
| QP-0203 M3b | CC | M2–M3 | `/p/[slug]` | Rebuild `/p/al-mizan` in the Hāshiya article layout (it still uses the pre-M1 FeatureArticle); move sample essay behind a sample-only route | Same notes/connections as journal; sample labelled | 4–6 h | design sign-off |
| QP-0203 M8 | CW/F | — | messages/ar, bn | Native Arabic and Bangla UI strings (shell, folio, knowledge namespaces are English) | No English UI copy on /ar, /bn | 3 h | copy approval |
| QP-0203 MAIL | CW | qp-mail | qp-mail repo | Publish endpoint, auth and double opt-in contract; set `QP_MAIL_SUBSCRIBE_URL` on preview | Preview sign-up reaches qp-mail test list | 2 h | **yes** |

## Stage 3 — Knowledge architecture and editorial workflows

| ID | Agent | Depends on | Resources | Scope | Acceptance | Effort | Founder approval |
|---|---|---|---|---|---|---|---|
| QP-0202A | CC | 0201B, 0201C | SYSTEM_ARCHITECTURE §4 | Migration proposal: `knowledge`, `editorial` schemas, approval hashing — **local only** | pgTAP role matrix for every new table; local `supabase db reset` clean | 8–10 h | review |
| QP-0202B | CX | 0202A | pgTAP | Adversarial RLS tests (anon/member/editor/reviewer/agent) | All deny paths proven | 4 h | — |
| QP-0202C | F | — | — | Name RV, scope, turnaround (registry D-01) | Named reviewer in `_STATE.md` | — | **yes — blocking for anything interpretive** |
| QP-0202D | CC | 0202A, archive | Qp-tree-archive | Import graph node/edge model; **drop stored verse text**, re-source by reference | Zero Arabic verse text in DB; edges keep citations | 6 h | — |
| QP-0202E | F | 0202B | Supabase | Resume project; apply reviewed migration to remote | `get_advisors` clean | 0.5 h | **yes — production DB change** |
| QP-0202F | CW + RV | 0202A, 0202C | WF-02 | First 20 Quranic word candidates as source packets | 20 packets reviewed or flagged | 10 h | approval of list |

## Stage 4 — Creative production pilot

| ID | Agent | Depends on | Resources | Scope | Acceptance | Effort | Founder approval |
|---|---|---|---|---|---|---|---|
| QP-0204A | CC | 0203B | VID-01, khatam geometry | HyperFrames template: word reel + carousel using QP tokens, Hijri slot, source footer | Two topics rendered from one template; captions; safe zones | 6–8 h | design sign-off |
| QP-0204B | CW | 0202F | VID-22 (reference) | Storyboard + rights ledger for one revelation pilot (no depiction) | Approved storyboard | 4 h | **yes** |
| QP-0204C | CC | 0204A | CLIP-06 | ReelForge test on founder-owned footage | One captioned clip, timecodes, rights note | 2 h | — |

## Stage 5 — Hermes orchestration and reporting

| ID | Agent | Depends on | Resources | Scope | Acceptance | Effort | Founder approval |
|---|---|---|---|---|---|---|---|
| QP-0205A | CC | 0202E | `ops` schema | Jobs/runs/budget/audit tables + kill switch | Two dry runs, no external writes | 6 h | **yes — Oracle access, spend cap** |
| QP-0205B | HM | 0205A | DB-02 | Daily private founder report from `ops` | Two reports with no secrets or personal data | 3 h | channel choice |

## Stage 6 — Controlled publishing and analytics

| ID | Agent | Depends on | Resources | Scope | Acceptance | Effort | Founder approval |
|---|---|---|---|---|---|---|---|
| QP-0206A | F | 0204A | OPS-09 | Decide Postiz Cloud vs native scheduling (D-04) | Decision logged | — | **yes** |
| QP-0206B | HM + F | 0206A, 0202C | 1–2 channels | 5–7 day cycle of reviewed posts, manual release | Every post traceable to a source packet | 8 h | **yes — each release** |
| QP-0206C | CC | 0206B | analytics schema | Aggregate metrics table + founder dashboard v1 | Real numbers only; empty states honest | 6 h | — |

## Stage 7 — Interactive history and biographies

| ID | Agent | Depends on | Resources | Scope | Acceptance | Effort | Founder approval |
|---|---|---|---|---|---|---|---|
| QP-0207A | CC | 0202A | `history` schema, HIST-01 | One biography page: lifetime scale, uncertainty on dates, 2D map fallback | Three profiles validate the template; keyboard + mobile | 12–16 h | **yes — depiction rule D1** |

## Stage 8 — Knowledge and support chatbots

| ID | Agent | Depends on | Resources | Scope | Acceptance | Effort | Founder approval |
|---|---|---|---|---|---|---|---|
| QP-0208A | CC | 0202F, 0206 | CHAT-11 | Read-only cited Q&A over approved knowledge | 20-case eval incl. false quotes, injection, rulings → refer | 12 h | **yes — model spend, launch** |
| QP-0208B | CX | 0208A | — | Red-team the assistant | Report; all cases pass | 4 h | — |

## Stage 9 — Careers and creator application management

| ID | Agent | Depends on | Resources | Scope | Acceptance | Effort | Founder approval |
|---|---|---|---|---|---|---|---|
| QP-0209A | F | — | — | Real roles, privacy policy, retention period | Approved texts | — | **yes** |
| QP-0209B | CC | 0209A, 0202E | DB-09, careers schema | `/careers`, apply form, applicant status, staff queue, private files | One synthetic end-to-end application; cross-user access denied | 14–18 h | **yes — before real intake** |
| QP-0209C | CX | 0209B | — | Privacy and access tests, signed-URL expiry, deletion | All pass | 4 h | — |

## Stage 10 — Digital products, community and research expansion

| ID | Agent | Depends on | Resources | Scope | Acceptance | Effort | Founder approval |
|---|---|---|---|---|---|---|---|
| QP-0210A | CW + CC | 0202F | SYS-15 | Free word-card sample + Stripe **test mode** checkout and delivery | Test purchase, refund, signed download | 8 h | **yes — pricing, rights, tax** |
| QP-0210B | CC | 0209B | CHAT-01 | Creator interest form → moderated directory | Moderation + report/block tested | 10 h | **yes** |
| QP-0210C | F | — | legal | Research funding / impact model (D-09) | Legal/accounting sign-off | — | **yes** |
