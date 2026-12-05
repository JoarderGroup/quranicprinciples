# QP-0201B independent review

## Summary verdict

**Request changes.** Review target `3a32715`, compared with `335fc24`. The lab's ornament markup, by-reference verse rendering, and route isolation work in the production build. Correct the lab's English language and direction semantics, draft-status contrast, and mock-data labels before accepting the prototype. The inherited dependency, card API, and database approval findings block a production release or database activation, as applicable.

TypeScript, the production build, and 70 existing tests passed. The browser suite ran all 32 cases and captured 32 full-page screenshots. Four cases failed on independent homepage overflow. The production dependency audit reported three high and one critical package findings.

## Findings

| ID | Severity | Scope and location | Finding |
|---|---|---|---|
| QP-B01 | Blocker | Inherited · `package-lock.json:2753`, `:2893`, `:3059`, `:3104` | The production tree ships affected Next.js, PostCSS, sharp, and source-map-js versions. The audit rates Next.js critical. See S-01 for affected classes and the limits of the evidence. Gate release on QP-0201D. |
| QP-B02 | Blocker | Inherited · `app/api/card/route.ts:25–42`, `lib/quran.ts:100–122` | The public card route validates integer ordering and accepts an unbounded range. The helper allocates an array and fans out concurrent upstream requests proportional to the requested length, with a second pass for translation. Bound both endpoints against per-surah verse counts and cap the span before allocation. This is a static availability finding. |
| QP-B03 | Blocker | Inherited · `supabase/migrations/20260814182049_initial_data_layer.sql:81–92,320–330`, `supabase/migrations/20260815100000_journal_content_type.sql:80–92,270–295,390–401,448–463` | The current SQL does not enforce independent, version-bound human approval. Owners/editors can write rendering approval fields, and editors can write journal publication and approval fields. Foreign keys and null checks establish an existing user ID and field presence. The publish guard checks references and claims. Bind approval to a named reviewer principal and content version before real publishing or agent writes. |
| QP-B04 | Should-fix | Introduced · `app/[locale]/lab/foundation/page.tsx:67–73,183–185`, `app/[locale]/lab/directions/page.tsx:67–78,93–102`, `app/[locale]/layout.tsx:51–54` | `/ar/lab/*` correctly mirrors the layout. Its English headings, prose, and notes inherit Arabic language and RTL paragraph direction. Assistive technology receives the wrong language, and Latin punctuation follows the wrong paragraph direction. Mark the English runs `lang="en" dir="ltr"` while preserving the RTL layout containers and Arabic child directions. The untranslated Bangla lab has the same language issue. |
| QP-B05 | Should-fix | Introduced · `components/knowledge/QuranicWordCard.tsx:67–69`, `components/editorial/EditorialArticle.tsx:31–34`, `app/[locale]/lab/directions/page.tsx:75,155`, `DESIGN.md:104–109` | The lab adds small signal text on paper, including the draft-review status. Axe measured 3.68:1 against 4.5:1. This extends B-05 and contradicts the design document's assurance about status text. Use the existing readable text treatment with a signal border or marker pending F-05. |
| QP-B06 | Should-fix | Introduced · `app/[locale]/lab/foundation/page.tsx:68–73,121–126,141–154`, `app/[locale]/lab/directions/page.tsx:23–31,93–102` | The foundation banner and word card disclose the sample and unverified count. The typography example repeats that count through `RootChip` without a label beside the number, and Directions marks the design as under review without explicitly naming the reused word specimen as mock data. Label the sample where it is shown. |
| QP-B07 | Should-fix | Introduced · `lib/hijri.ts:21–40`, `components/knowledge/HijriDateBadge.tsx:19–32`, `DESIGN.md:117–119` | The displayed day uses the requested zone while the machine-readable `iso` always uses UTC. The same instant produced Hijri day 25 in UTC and 24 in America/Denver. The Denver civil date was `2026-12-04`, while `iso` stayed `2026-12-05`. The badge also hardcodes the converter's UTC default and places the sighting caveat in a title tooltip, which is unreliable on touch and keyboard. Derive the civil date in the same zone and render the caveat in text. Invalid `Date` and invalid zone both throw `RangeError` in the tested Node runtime. |
| QP-B08 | Should-fix | Introduced · `lib/ornament/geometry.ts:18,40–56,84–110`, `tests/ornament/geometry.test.ts:15–79` | The inner ratio, radii, eight-fold symmetry, and integer edge-midpoint geometry check out. Positive infinity and non-finite coordinates can produce `Infinity`/`NaN` in paths. `polygonPoints` accepts radius zero, and very small positive tiles can collapse under three-decimal rounding. The seam test only compares two vertices from `khatam`, the nesting test checks path delimiters, and the Hijri test exercises one mid-day UTC date. Validate finite/supported inputs and test actual tile seams, nesting, and midnight boundaries. Current lab dimensions are finite constants. |
| QP-B09 | Should-fix | Inherited · `app/[locale]/page.tsx:37–40,117–143`, `docs/HANDOFF.md:67`, `docs/SYSTEM_ARCHITECTURE.md:45` | Both mobile homepages have separate grid overflow beyond B-02. `scrollWidth` is 1,704px at 390px. Hiding the Subscribe chip leaves 1,704px, while additionally allowing the grid item to shrink makes the document 390px. The rail occupies 1,680px before that change. The handoff's all-route 482px account is incomplete. |
| QP-B10 | Should-fix | Inherited · `components/shell/Header.tsx:34–40`, `components/primitives/Chip.tsx:29–31` | B-02 reproduced in both languages and themes. At 390px the computed Subscribe display is `flex`; `Chip` supplies `inline-flex` alongside the responsive `hidden` class. The header row spans 482px. Temporarily hiding that chip returns the row and journal/lab pages to 390px. |
| QP-B11 | Should-fix | Inherited · `content/journal/validate.mjs:104–107`, `tests/journal/schema.test.mjs:1–14` | B-03 reproduced. The invalid fixture exits 1 via the original CLI and exits 0 with zero output from a copy of the script in a path containing a space. Comparing a URL-encoded `import.meta.url` to a raw path silently skips `main()`. Import-level schema tests miss the direct invocation. Use `pathToFileURL` and test the CLI exit code. |
| QP-B12 | Should-fix | Docs / inherited · `docs/SECURITY_AND_PERMISSIONS.md:25–36`, `docs/SYSTEM_ARCHITECTURE.md:139–143`, `supabase/migrations/20260815100000_journal_content_type.sql:66–96,127–138,194–217,448–463,494–515` | Mark the domain controls as proposed. The cited journal guard has no current-content hash and the citation audit has an owner update policy and grant. The public view projects `entries` JSONB, whose database check only enforces a nonempty array. The Arabic-script check applies to minor-edit text. Packet validation does not make these database guarantees. |
| QP-B13 | Nit | Introduced · `app/[locale]/lab/directions/page.tsx:69–73`, `AGENTS.md:35`, `DESIGN-CONTRACT.md:79–85` | Inline direction names have real `lang`/`dir` and CSS isolation, satisfying the design contract's isolation behavior. They bypass the repository's `<Bidi>` component rule. Reuse `<Bidi>` for this inline run. |
| QP-B14 | Nit | Docs · `docs/HANDOFF.md:5,14,18,50`, `docs/SYSTEM_ARCHITECTURE.md:13,37–42` | Refresh these dated claims when updating the handoff. Cached `origin/main` is `76c40c1` and the cached origin ref for the prototype points to `3a32715`. The lab lives in the reviewed commit, outside the `335fc24` main baseline. The unit command is `npm run test:unit`. The dependency description omits multiple critical advisory classes. |
| QP-B15 | Nit | Docs · `DESIGN.md:3–4,17–19`, `tests/ornament/render.test.tsx:63–80` | The runtime source scan found no hardcoded hex colors outside `app/tokens.css`. The new design document includes two literal proposal colors despite its opening statement. The test's title promises every QP-0201A file, while the implementation is scoped to the new runtime modules. Describe that scope explicitly. |
| QP-B16 | Nit | Introduced · `app/[locale]/lab/directions/page.tsx:67–76`, `DESIGN-CONTRACT.md:68` | The three direction headings lack the section label specified above every H2. The recommendation marker sits alongside the first heading and conveys a different meaning. |

Additional checks

- **Ornaments and RTL.** `KhatamField.tsx:35–39` and `Rosette.tsx:20–28` hide the SVGs and disable focus. `ManuscriptDivider.tsx:23–34` exposes an unnamed separator whose decorative children are hidden. Sampled desktop Chromium pages exposed 17 hidden ornament SVGs on each foundation page and 11 on each directions page. The four frame corner coordinates reverse in RTL. The foundation margin note moves from right to left and Directions column A from left to right. The logical offsets and RTL translation overrides worked in the sampled pages. The symmetric lattice itself has the same appearance when reflected.
- **React and indexing.** `KhatamField.tsx:30,42–55` and `QuranicWordCard.tsx:43–48,64` call `useId` in synchronous components. The build worked without a client-only boundary. Chromium found three distinct pattern IDs on each sampled foundation page and two on each directions page. Built HTML for both routes and all three locales contains `noindex, nofollow`. There is no tracked sitemap or robots route. Direct lab requests returned 200. The header locale switcher points to sibling lab locales when already in a lab and the inherited `hreflang` points to locale homepages. Ordinary navigation has no lab entry. Keep the robots policy in the lab layout if adding further lab pages. Relevant code is in `app/[locale]/lab/layout.tsx:4–7`, the two lab page metadata blocks, `app/[locale]/layout.tsx:28–34`, and `components/shell/LocaleSwitcher.tsx:17–29`.
- **Text provenance and translation.** The reviewed diff adds reference tuples and calls to `<Ayah>`, with word/root specimens distinct from verse content. No authored verse text or translation was found in the reviewed additions. The built foundation and directions each rendered their expected four and three API-sourced verse blocks per locale. Status-only CDN checks for `55:7` confirmed B-01: the configured English edition returned 404, and the alternative edition, Arabic, and Bangla returned 200. The audit tested availability. Translation selection and rights belong to F-03. The `<Ayah>` component shows a reference fallback for missing Arabic and can still show available Arabic when English is absent. See `components/arabic/Ayah.tsx:26–56` and `lib/quran.ts:6–22,38–65`.

## Security S-01…S-08

Manual review of `app/`, `lib/`, `components/`, `content/`, `supabase/migrations/`, `next.config.ts`, and `middleware.ts`. OPS-18 was unavailable locally.

| ID | Assessment | Evidence |
|---|---|---|
| S-01 | **Confirmed**, with severity clarification | `npm audit --omit=dev` reported four affected packages. Next.js `15.5.23` is critical, with separate Windows-host and image-optimization RCE advisories. The cache-poisoning advisories in this result are moderate. PostCSS `8.4.31` nested under Next.js, sharp `0.34.5`, and source-map-js `1.2.1` are high. This verifies the package findings. Applicability to the deployed host and release was untested. [Windows advisory](https://github.com/advisories/GHSA-p293-qw3h-jr36) · [AVIF advisory](https://github.com/advisories/GHSA-2xp9-vwfh-vxw4) · [SVG advisory](https://github.com/advisories/GHSA-2464-fhr4-w9xw) · [cache advisory](https://github.com/advisories/GHSA-mcj8-r9mp-w47p) |
| S-02 | **Partly confirmed** | The other local checkout has `agent/journal-launch@a20f73d`. Its cached `origin` refs contain no ref reaching that commit. The live deployment source, actual upstream branch state, and served commit were NOT RUN. The CLI provenance is prior handoff evidence. |
| S-03 | **Partly confirmed** | Two local migrations are present, with RLS enabled on all 15 created tables. The remote pause, migration history, and effective policies were NOT RUN. The prior pause is handoff-reported and the migration history vault-reported. |
| S-04 | **Partly confirmed** | `20260814182049_initial_data_layer.sql:423` gives `authenticated` CRUD on all `public` tables existing when the statement runs. The checked-in migrations contain no `ALTER DEFAULT PRIVILEGES` extending that statement to future tables. The later `20260815100000_journal_content_type.sql:451–464` scopes its grants by table and operation. Effective managed-project defaults remain unverified. Tighten the broad initial grants to the intended role/table operations. |
| S-05 | **Confirmed** | Eight `SECURITY DEFINER` functions, seven in the initial migration and one in the journal migration, each set `search_path` in the same definition (`20260814182049_initial_data_layer.sql:161–252`, `20260815100000_journal_content_type.sql:348–361`). The private schema is outside the API schema list at `supabase/config.toml:13`. The initial migration grants both application roles schema usage and execute on the then-existing private functions. Review those per function before changing schema exposure, and prefer explicitly qualified names with a minimal path. |
| S-06 | **Confirmed for the checkout** | `lib/supabase/client.ts:9–13` and `lib/supabase/server.ts:10–17` use the anon-key variable. There is no auth UI or bucket-creation SQL in the inspected repo and no application use of service-role credentials. Hosted auth settings and buckets were NOT RUN. |
| S-07 | **Confirmed within scan scope** | `.env.example:5–9` has five variable names, with blank credential entries and three public URL defaults. The only tracked `.env*` file is the example. A filename-only search over tracked text for private keys, common provider tokens, JWTs, and credential-bearing database URLs returned no matches. No values were printed. This is a point-in-time pattern scan. |
| S-08 | **Confirmed locally, with path clarification** | The three external checkouts have 13, 11, and 1 tracked changes, plus 8, 3, and 7 untracked paths respectively. Both linked checkouts still register the old `~/Assets QP/` location. Those old `.git` pointers exist today and differ from the pointers under `HQ`, so the path mismatch persists (`docs/SYSTEM_ARCHITECTURE.md:33–35`). Google Drive sync status was reported by the handoff and was NOT RUN. |

No `dangerouslySetInnerHTML`, equivalent HTML injection sink, or application open redirect based on request input was found in the inspected sources. `middleware.ts:1–8` delegates to next-intl's configured locale routing. The Quran helper uses a configured base and constant editions with numeric reference components. Request parameters do not select the upstream host. The card API uses a JSON response. The unbounded server-side fan-out remains a separate availability issue (QP-B02).

The journal public view intentionally runs with owner privileges and uses a `security_barrier`, explicit projection, and a published/approver predicate (`20260815100000_journal_content_type.sql:466–515`). It omits direct raw-source and reviewer columns. It does expose published entries with `human_review_pending` under the current flagging design. The SQL approval and data-shape limitations are QP-B03 and QP-B12. Static review cannot establish effective grants or policies in a running database.

## Visual + a11y results

Ran the production server on loopback port 3202 with cached Playwright Chromium revision 1255. The matrix includes eight routes, two viewport profiles, and two themes. Mobile uses Pixel 7 touch/device emulation at a configured 390×844, and desktop is 1440×900. The overflow affects the mobile visual viewport's fit-to-page sizing. Widths below are `documentElement.scrollWidth / clientWidth`. Each light/dark cell shows the number of confirmed axe violation nodes. Axe scanned WCAG 2.0 and 2.1 A/AA tags.

| Route | Mobile width | Desktop width | Mobile light / dark | Desktop light / dark |
|---|---:|---:|---:|---:|
| `/en` | 1704 / 390 | 1440 / 1440 | 14 / 0 | 13 / 0 |
| `/en/journal` | 482 / 390 | 1440 / 1440 | 4 / 0 | 4 / 0 |
| `/en/lab/foundation` | 482 / 390 | 1440 / 1440 | 8 / 0 | 8 / 0 |
| `/en/lab/directions` | 482 / 390 | 1440 / 1440 | 6 / 0 | 6 / 0 |
| `/ar` | 1704 / 390 | 1440 / 1440 | 7 / 0 | 13 / 0 |
| `/ar/journal` | 482 / 390 | 1440 / 1440 | 4 / 0 | 4 / 0 |
| `/ar/lab/foundation` | 482 / 390 | 1440 / 1440 | 8 / 0 | 8 / 0 |
| `/ar/lab/directions` | 482 / 390 | 1440 / 1440 | 6 / 0 | 6 / 0 |

- **Overflow.** All 16 mobile cases reproduced B-02. The screenshot captures the unmodified page. The test then temporarily hides the chip to isolate the header issue, records the original and diagnostic widths, and requires the rest of the document to fit. The four homepage cases still fail at 1,704px. All desktop widths fit.
- **Accessibility.** All 119 confirmed violation nodes were the B-05 signal/paper pair in light mode, including the inverse pairing on the Subscribe chip. All remain visible in the evidence with B-05 annotations. Other axe violations would fail the suite. Axe returned 214 incomplete contrast node results across the matrix, including off-screen rail content. Dark mode had zero confirmed violations and still needs manual checks. Share-card gold contrast is outside this route matrix.
- **Artifacts.** [Playwright HTML report](../../playwright-report/index.html) contains 32 full-page PNGs and the per-case metrics with selectors. The output folders are ignored. No baselines were created. Hosted PR attachments were NOT RUN.

## Commands run with outcomes

| Command / check | Outcome |
|---|---|
| `git show --stat 3a32715`, `git diff 335fc24 3a32715`, `git diff 335fc24 3a32715 --check` | Reviewed 36 changed files. Diff whitespace check clean. |
| `npx tsc --noEmit` | Final run exited 0 after the build. An overlapping attempt saw transient missing `.next/types` files during rebuild. |
| `npm run test:unit && npm run test:cards && npm run test:journal && npm run test:ornament` | Exited 0. Passed 2 unit, 33 card, 18 + 2 journal, and 8 + 7 ornament tests. |
| `NEXT_TELEMETRY_DISABLED=1 npm run build` | Exited 0. `Compiled successfully` and `Generating static pages (49/49)`. Both labs were SSG in all three locales. |
| `npm audit --omit=dev --cache /private/tmp/qp-0201b-npm-cache` (text and JSON) | Exited 1 with `4 vulnerabilities (3 high, 1 critical)`. The default npm cache failed with `EPERM`. A writable temp cache recovered the check. |
| `npm run test:visual` | Default launch was denied by the sandbox's macOS Mach service policy. |
| `QP_VISUAL_SINGLE_PROCESS=1 npm run test:visual` | Completed all 32 cases. Final result `4 failed`, `28 passed`, exit 1. The opt-in mode runs a fresh cached Chromium process per test and disables GPU usage. One intermediate attempt overlapped the rebuild and exited before testing. The final run started after build completion. |
| Local Chromium DOM probes and built HTML inspection | Verified RTL layout positions, ornament and pattern counts, actual header and homepage widths, locale links, and all six lab robots tags. |
| Status-only CDN requests for `55:7` | Arabic 200, configured English 404, alternative English 200, Bangla 200. |
| Node geometry and date probes | Logged invalid-path and zone-boundary behavior for QP-B07–08. Invalid date and unknown zone throw. |
| `node content/journal/validate.mjs` against the invalid fixture and a temp path containing a space | Direct path: exit 1, five output lines. Path with space: exit 0, zero output lines. |
| Read-only local `git status`, ref and registration inspection, source scans, and filename-only credential pattern scan | Findings recorded in S-02 and S-04–08. No credential values emitted. |
| `npm view` for Next.js dist-tags, dependencies, and patched transitive candidates | `backport=15.5.29`, `latest=16.5.0`. Next.js `15.5.29` declares PostCSS `8.4.31` and allows patched sharp `0.35.5` and later within the compatible range. |

Key output

```text
✓ Compiled successfully
✓ Generating static pages (49/49)
4 vulnerabilities (3 high, 1 critical)
Running 32 tests using 2 workers
4 failed
28 passed
Error: document horizontal overflow with B-02 isolated
Expected: <= 390
Received:    1704
```

## NOT RUN items

| Item | Reason |
|---|---|
| OPS-18 security-audit skill | Unavailable locally. Manual source and SQL review performed. |
| Supabase CLI, pgTAP, hosted project checks, advisors, and effective RLS/grants | Supabase calls were excluded and no migration changed. SQL findings are static. |
| Vercel/production calls, live branch and deploy provenance verification, live Google Drive sync | Hosting/account calls excluded. Local Git evidence and earlier records are identified separately. |
| Vulnerability reproduction, live security probes, or dependency upgrades | Reviewed code and package advisories. QP-0201D is separate. |
| T3 Code installation or trial | Outside this run and pending F-10. |
| Physical phone, screen reader, manual checks for incomplete axe results, share-card contrast, Bangla browser matrix, or visual image diffs | The requested matrix was Chromium emulation for English and Arabic with screenshot attachments. |
| Vault lock and build-log writes, handoff updates, git commits/pushes and PR changes | Outside the permitted edit list. Read the vault's Active locks entry before editing and found no active lock. The pre-existing dependency edits and task note were present on arrival. |

## Recommended next steps

1. Have QP-0201A fix the lab language semantics, draft label contrast, mock labels, and Hijri caveat before prototype approval. Keep the lab noindex and outside ordinary navigation until the founder approves direction and contract changes.
2. In QP-0201F, fix the mobile header and separately constrain the homepage grid item. Require all eight mobile routes across both themes to fit at 390px, then remove the B-02 exception. Address the B-05 treatment through F-05 and retest remaining rail nodes and share-card text. Repair the validator CLI and bound the public card route before release. Resolve the approval controls before real database-backed editorial publishing.
3. **QP-0201D target: Next.js `15.5.29`.** This is the current 15.x backport in npm and includes security fixes through the reported Next.js affected ranges. It limits framework changes on this security branch, and 15.x receives maintenance security releases through January 31, 2027. Re-resolve sharp to `0.35.6` and source-map-js to `1.2.2` or a later audited compatible release. Next.js `15.5.29` still pins PostCSS `8.4.31`, so evaluate a narrow override to a patched 8.5 release such as `8.5.34` and verify the resulting production dependency tree. Run `npm audit --omit=dev` and require zero high/critical results. Rerun TypeScript, all existing unit/card/journal/ornament suites, the production build, and the 32-case screenshot and axe suite. Compare against this run and check locale routing, lab robots tags, by-reference rendering, and browser card export. Keep the work on a separate reviewable branch. Plan the active-LTS migration before 15.x support ends. [Next.js 15.5.29 release](https://github.com/vercel/next.js/releases/tag/v15.5.29) · [Next.js support policy](https://nextjs.org/support-policy)
