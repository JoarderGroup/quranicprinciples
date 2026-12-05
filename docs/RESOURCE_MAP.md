# Resource map — QP-0201A evaluation

Registry of record: Google Sheet `QP_Resources_Tools_List`
(`1jVKftHdIpPuYjzWAW-jYUwpZyH8Re4TTnZz7qSXX6bE`). IDs below are the sheet's
Resource IDs. Evidence gathered 5 Dec 2026:

- **GH** — GitHub API: licence SPDX, last push, stars, archived flag.
- **ZIP** — archive in the Resource Hub listed with `unzip -Z1`; LICENSE and
  README read with `unzip -p`. **Nothing was extracted to disk, installed or executed.**
- **USED** — actually exercised in this task.

Verdicts: **Adopt** (use now) · **Reference** (study, don't install) ·
**Later** (fits a future stage) · **Skip** (redundant, wrong licence or wrong fit).

## Islamic design

| ID | Resource | Evidence | What it actually is | Verdict |
|---|---|---|---|---|
| ART-01 | Islamic_geometric_patterns_app | ZIP: MIT (Y. Benmahane 2025), React Native/Expo, 25 deps | A mobile pattern *app* (student project) | Reference — wrong platform; geometry ideas only |
| ART-02 | Qalam Studio | ZIP: MIT (2026), browser editor, 35 deps; Nastaliq/Naskh/Thuluth/Ruqaa/Kufi | Calligraphy *editor* for humans | Later — tool for a human calligrapher to make title art (Stage 2/4), reviewed |
| ART-03 | AlYamama | ZIP: OFL.txt present, TTF families, Fontspector QA | Arabic display *font* | Later — needs contract change to use |
| ART-04 | Calliar | GH: MIT, last push Jun 2024; ZIP 124 MB | Stroke *dataset* (2,500 samples) | Skip for now — research use only |
| ART-05 | naqsh-main.zip | ZIP: MIT "Huruf Melt contributors"; = ART-12 | Deterministic calligraphy *avatars* | Skip — generative letterforms conflict with the no-generated-Arabic rule |
| ART-08 | Islamic Patterns (evoluteur) | GH: MIT, pushed Nov 2026, 8★ | Star-pattern/girih *generator* | **Reference** — study polygons-in-contact for Direction B lattices |
| ART-09 | Hadara | GH: **no licence**, 0★ | Procedural girih SVG | Skip — unlicensed, cannot reuse code |
| ART-10 | Naqsh SVG Studio | GH: MIT, 0★, pushed Nov 2026 | 384-ornament SVG library | Reference — check per-asset provenance before any reuse |
| ART-11 | Amiri | GH: OFL-1.1, active (Oct 2026) | Naskh body *typeface* | **Adopt (proposed)** — Amiri Quran already in use; propose Amiri regular for Arabic body |
| UI-13/28 | Impeccable | GH: Apache-2.0, very active | Agent design-review vocabulary/skill | Later — optional review aid for Codex |
| UI-01/12 | Taste Skill | GH: MIT, very active | Agent art-direction skill | Skip — contract already fixes taste |
| UI-25 | design.md | ZIP + GH: Apache-2.0 (Google Labs) | Spec for `DESIGN.md` | **Adopt the idea** — repo `DESIGN.md` written; values stay in the contract |
| UI-03/15 | UI Skills | GH: MIT | Design-engineering skills | Skip — overlaps contract |
| UI-29 | Open Design | ZIP 204 MB | Large design tool | Skip — size and scope |
| — | **QP original khatam geometry** | USED: `lib/ornament/geometry.ts`, 8 unit tests | Original code | **Adopted in prototype** |

## Supabase

| ID | Resource | Evidence | Verdict |
|---|---|---|---|
| DB-01 | supabase-js | GH: MIT, active; already a dependency `^2.49.4` | **Adopt** (already in use) |
| DB-02 | supabase-py | GH: MIT, active | Later — Hermes Python workers (Stage 5), scoped role, never service key |
| DB-03 | supabase main repo | GH: Apache-2.0 | Reference — docs/CLI only |
| DB-04 | NextBase starter | GH: MIT, Next 16 + Tailwind 4 | Reference — auth/route patterns for Stage 9; do not merge a starter into the app |
| DB-09 | Official Next.js user-management guide | Supabase docs | **Adopt** as the auth pattern (`@supabase/ssr` already present) |
| CHAT-01 | Realtime Chat Supabase React | GH: Apache-2.0, last push Jan 2026 | Later — private messaging pattern (Stage 10) |
| DB-05/06/07 | Swift / Flutter / Kubernetes | ZIPs listed | Later — no mobile app or self-hosted DB planned |

## Chatbots

| ID | Resource | Evidence | Verdict |
|---|---|---|---|
| CHAT-11 | Vercel Chatbot | GH: Apache-2.0 (LICENSE file; API shows NOASSERTION), 21k★, active | **Primary reference** for Stage 8 |
| CHAT-10 | Supabase-community Vercel AI Chatbot | GH: Apache-2.0, **last push May 2024** | Skip — stale; use CHAT-11 + our own Supabase retrieval |
| OPS-15 | CopilotKit | GH: MIT, active | Later — only if in-app agent UI is needed |
| CHAT-02 | AG-UI | GH: MIT, active | Later — protocol, same condition |
| CHAT-12 / OPS-12 | Chatwoot | GH: MIT core + enterprise portions | Later — only with a staffed support inbox |

## Careers

| ID | Resource | Evidence | Verdict |
|---|---|---|---|
| CARE-02 | care-recruitment-agency | GH: **no licence**, 0★ | Reference only (README/schema ideas); cannot copy code |
| CARE-03 | OpenATS | GH: **AGPL-3.0** | Reference only — AGPL would bind QP's whole app |
| CARE-04 | OpenCATS | GH: MPL-2.0 (+ alt), PHP | Skip — wrong stack |
| OPS-11 | Papermark | GH: AGPL core + commercial EE | Skip for careers |
| OPS-13 | Novu | GH: MIT + enterprise portions, active | Later — only if multi-channel notifications are needed |
| CARE-01 | SignuDoc | ZIP: MIT (Nyllon 2026), Vercel e-signature | Later — offer letters/contributor agreements, legal review first |
| — | **Native QP careers schema** | `SYSTEM_ARCHITECTURE.md` §4 | **Adopt** (Stage 9) |

## Creative production

| ID | Resource | Evidence | Verdict |
|---|---|---|---|
| VID-01/06 | **HyperFrames** | GH: Apache-2.0, 96k★, pushed today; used for Ep 2 (project memory); CLI not on PATH (run via npx) | **Primary render engine** |
| VID-14 | HyperFrames motion library | ZIP: MIT (nutllwhy 2026), README Chinese, 688 entries | Reference — template ideas on the same engine |
| VID-02/07 | Remotion | GH: custom Remotion License (free for individuals/small teams; company licence above threshold) | Fallback only — check licence tier before use |
| VID-22 | papercut-explainer | ZIP: MIT; built **on Remotion**; 9 skills, 79 SFX, 8 music beds | Reference — matches the paper-collage style; port ideas to HyperFrames rather than adopt a second engine; check SFX/music licences |
| VID-08 | vox-director | ZIP: MIT; requires **Atlas Cloud API** (paid) + ffmpeg | Skip by default — paid API (credits policy) |
| VID-09 | video-shotcraft | ZIP: Apache-2.0, 1,500 entries | Reference — shot grammar |
| VID-15 | React Video Editor (OpenVideo) | ZIP: **OpenVideo licence**, tiered by entity type | Skip — licence and SaaS scope |
| VID-21 | animated-diagrams-skill | ZIP: Apache-2.0, GSAP-based | Later — diagram explainers |
| CLIP-06 | ReelForge | ZIP: MIT, faster-whisper + ffmpeg, local | **Adopt for clipping own footage** |
| CLIP-01 | PeakCut | ZIP: MIT, local, can auto-post | Fallback — disable auto-posting |
| CLIP-02 | ClipsAI | ZIP ~10 MB | Skip — redundant with ReelForge |
| VID-11/12 | Higgsfield | paid credits | Only on explicit request (credits policy) |

## Agent engineering

| ID | Resource | Evidence | Verdict |
|---|---|---|---|
| OPS-35 | **T3 Code** | GH: MIT, 90k★, pushed today; **not installed on this Mac** (no app, not tested) | Candidate control UI — test before standardising (Codex task) |
| OPS-21 | Understand Anything | GH: MIT, active | Later — onboarding graph of the codebase |
| OPS-19 | SkillSpector | ZIP: Apache-2.0, Python 3.12, NVIDIA | **Adopt** — scan any skill before installing it |
| OPS-18 | security-audit skill | ZIP: MIT (Cloudflare 2025-26), six-phase audit | **Adopt for Codex** security pass (Stage 1) |
| OPS-20 | OpenSandbox | GH: Apache-2.0, active | Later — sandbox for running downloaded repos |
| OPS-05 | Playwright CLI | GH: Apache-2.0 | Adopt for Codex regression/visual tests; Chromium already cached locally |
| OPS-06 | Chrome DevTools MCP | GH: Apache-2.0 | Adopt for debugging; this task used raw CDP screenshots |
| OPS-24 | CLI-Anything | GH: Apache-2.0 | Skip — no clear QP need |
| OPS-17 | Coolify | GH: Apache-2.0 | Later — only if self-hosting on Oracle (Hermes, Postiz) |

## Source data

| Resource | Evidence | Verdict |
|---|---|---|
| fawazahmed0/quran-api | GH: Unlicense, active; Arabic `ara-quranuthmanihaf` 200; **`eng-saheeh` 404**; `eng-ummmuhammad` 200 | In use — fix English edition id (rights decision) |
| quran/quran-mcp | GH: **Quran Foundation General Public License (QFGPL) v1.0** | Later — read QFGPL before connecting; commercial redistribution of translations needs separate rights |
