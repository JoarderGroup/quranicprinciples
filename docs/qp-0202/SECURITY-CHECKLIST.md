# Human-controlled security: implementation and approval checklist (QP-0202 §2)

**Every item is a founder action or needs founder approval.** No agent has
changed, or may change, account-level permissions, rulesets, environment
variables or keys. This file only says what to set, why, and how to check it.

Checked on 2026-12-06, read-only (GitHub API as the repo admin, Vercel API as
the team owner, Supabase MCP):

| Fact | Value |
|---|---|
| Repository | `JoarderGroup/quranicprinciples`, **public** |
| GitHub org plan | **Free**, 1 member (`anshajid`, admin), org 2FA requirement **off** |
| `main` protection | **None** (no branch protection, no rulesets) |
| GitHub environments | 5 (created by Vercel), **no protection rules** |
| CI | **No GitHub Actions workflow** in the repo; only Vercel's deployment checks |
| Vercel plan | **Hobby**, personal team, 1 owner |
| Vercel projects on this repo | `quranicprinciples` (previews **not** behind Vercel Authentication) and `quranicprinciples-src` (Vercel Authentication on previews); both deploy `main` to Production |
| Vercel Production env | Supabase secrets stored as *sensitive*; `QP_EDITORIAL_ROOT_KEYS` **not set** (so nothing can publish yet) |
| Agent access today | The `gh` CLI (scopes `repo`, `workflow`, `read:org`) and the Vercel CLI on the agents' Mac are **logged in as the founder** |

The last row is the main finding: today an agent on this Mac can merge to
`main`, edit workflows, run `vercel deploy --prod` from any local tree
(bypassing GitHub entirely), and read or change Production environment
variables, including a future trust root. Every control below assumes this is
fixed first (A1–A3).

## What is available on the current plans (no spend)

| Control | Available? | Note |
|---|---|---|
| Branch protection / repository rulesets on `main` | **Yes** | Free plan, public repository |
| Required pull-request reviews, CODEOWNERS review | **Yes** | Needs a second human or a separate agent account to be meaningful |
| "Do not allow bypassing" (applies to admins) | **Yes** | Rulesets: leave the bypass list empty |
| Required status checks | **Yes** | GitHub Actions minutes are free for public repositories |
| Environment protection (required reviewers) on GitHub environments | **Yes** | Public repository; affects Actions jobs only, not Vercel's own Git deploys |
| Org-wide 2FA requirement | **Yes** | Free |
| Vercel team roles (Developer/Viewer), restricting who sees env vars | **No** | Hobby has one owner; Pro (paid) adds members and roles. **Not requested; no spend.** |
| Vercel *sensitive* environment variables | **Yes** | Write-only after saving; still changeable by the owner |
| Vercel Deployment Protection for previews (Vercel Authentication) | **Yes** | Standard protection is on Hobby |
| Vercel "deploy only from Git" / disabling CLI deploys | **No plan switch exists** | Control is credential custody: no Vercel token on agent machines |

## A. Agent identities and credentials (do first)

- [ ] **A1. Log the founder out of the Vercel CLI on every machine where agents run.** `vercel logout` on this Mac (it stores `auth.json` under `~/Library/Application Support/com.vercel.cli`). Deploy and env-var changes then happen only from the founder's own browser session. *Check:* `vercel whoami` fails in an agent shell.
- [ ] **A2. Remove the founder's GitHub token from agent machines.** `gh auth logout` here; the founder keeps their token only on a machine/browser agents do not drive. *Check:* `gh auth status` in an agent shell shows no founder login.
- [ ] **A3. Create one GitHub machine account for agents** (e.g. `qp-agents`, a free personal account owned by the founder, 2FA on) and add it to the repo as **Write**, not Admin or Maintain. Use a fine-grained token limited to this repository with *Contents: read/write*, *Pull requests: read/write*, *Metadata: read*; **no** *Administration*, *Workflows*, *Secrets* or *Environments* scopes. Optional later: one account per agent (Claude Code, Codex, Cowork, Hermes) so reviews are attributable. *Check:* the machine account cannot open Settings, cannot edit `.github/workflows/*` (no `workflow` scope), and its pushes to `main` are refused (G1).
- [ ] **A4. Turn on the org 2FA requirement** (Org settings → Authentication security).

## G. GitHub: `main` is changed only by reviewed pull requests

Create a repository **ruleset** "protect-main" (Settings → Rules → Rulesets), target `main`, enforcement *Active*, **bypass list empty**:

- [ ] **G1.** Restrict deletions; block force pushes; require linear history (optional).
- [ ] **G2.** Require a pull request before merging: **1 approval**, dismiss stale approvals on new commits, **require approval of the most recent reviewable push**, require conversation resolution.
- [ ] **G3.** Require review from Code Owners, with `.github/CODEOWNERS` (in this PR) naming the founder for the gate, the ledgers, the trusted keys, workflows and migrations. Because the founder cannot approve their own PR, agent-authored PRs get the founder's review; founder-authored PRs to these paths need a second human (or are merged by the founder with the ruleset temporarily set to *Evaluate*, which is logged).
- [ ] **G4.** Require status checks to pass, strict (branch up to date): `ci / tests` (the workflow in this PR) and `Vercel – quranicprinciples` (preview build).
- [ ] **G5.** Settings → Actions → General: *Fork pull request workflows*: require approval for all outside collaborators; *Workflow permissions*: read-only `GITHUB_TOKEN`; disallow Actions from creating or approving pull requests.
- [ ] **G6.** Keep `allow_auto_merge` off (it is off).

*Check:* as the machine account, `git push origin HEAD:main` is rejected; a PR touching `lib/editorial/**` cannot merge without the founder's approval; a PR with a failing `ci / tests` cannot merge.

## V. Vercel: Production deploys only what `main` contains

- [ ] **V1.** Production branch stays `main` on both projects (it is). With A1 done, no one but the founder can `vercel deploy --prod`, so Production can only come from a reviewed `main` commit.
- [ ] **V2.** Turn on **Vercel Authentication** for previews on `quranicprinciples` (it is off; `quranicprinciples-src` has it). Previews hold no trust root, but drafts are visible there.
- [ ] **V3.** Decide whether both projects are needed. Two Production deployments of one repo double the surface; if `quranicprinciples-src` is unused, disconnect its Git integration (founder decision).
- [ ] **V4.** Remove secrets the site does not use from its runtime: the site reads only `NEXT_PUBLIC_SUPABASE_URL` and the anon/publishable key. `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_JWT_SECRET` and the `POSTGRES_*` values came with the Supabase integration; a server bug or a malicious dependency could read them. Keep them only if a server route needs them (none does today).
- [ ] **V5.** Hobby cannot restrict env-var access by role. The control is: only the founder holds the Vercel login (A1), and the trust root is *public* material only (K1), so reading it reveals nothing; changing it is the risk, which only the owner can do.

## P. Human-controlled publication authorisation

The gate (`lib/editorial/publication.ts`) publishes a journal file only when its own ledger's newest record carries valid Ed25519 signatures from a root-endorsed **publisher** and a different **religious reviewer**, over the exact file hash. Previews and local builds trust no root.

- [ ] **P1.** The founder creates the root key offline (`node scripts/editorial/publication.mjs keygen --out <path>`, on a machine agents never use) and stores the private key encrypted, offline, with a second offline copy (R1).
- [ ] **P2.** Set `QP_EDITORIAL_ROOT_KEYS` = the root's **public** key, in Vercel **Production only**, type *sensitive*. Never in Preview/Development, never in a `.env` file (the build refuses that).
- [ ] **P3.** CODEOWNERS (G3) covers `content/editorial/**`, `content/journal/published/**`, `lib/editorial/**`, `lib/journal/content.ts`, `scripts/editorial/**`, so the code that decides publication and the ledgers that feed it change only with the founder's review.
- [ ] **P4.** The database (QP-0202 migration) stores signed records but grants nothing; agents cannot insert them (RLS + trigger: human publisher only). The build remains the only verifier.

## K. Reviewer key registration and revocation

- [ ] **K1.** Each publisher and religious reviewer generates their own Ed25519 key on their own device (`publication.mjs keygen --out <path>`); only the **public** key leaves the device. Private keys never go to Claude Code, Codex, Cowork, Hermes, this repo, Vercel or Supabase.
- [ ] **K2.** The founder endorses the public key with the root, offline (`publication.mjs endorse --root <key> --entry <json>`), and commits the entry to `content/editorial/trusted-keys.json` by PR (founder review via CODEOWNERS). One person per key; one key per person per role; the reviewer's legal or public name as `holder`.
- [ ] **K3.** Revocation: add the key id or public key to `QP_EDITORIAL_REVOKED_KEYS` in Vercel Production **and** set `revoked` in `trusted-keys.json` by PR. The environment entry cannot be rolled back by editing the repository. Revoking withholds what that key signed last; a new publisher re-signs a correction to restore pages.
- [ ] **K4.** Mirror registrations in the database `reviewer_key` table (public keys only; insert by a human administrator; revoke-only updates; never deleted), so the editorial workspace can show who may sign.

## R. Recovery

- [ ] **R1. Root key loss:** keep two encrypted offline copies (e.g. two hardware-encrypted USB drives in different places). If both are lost: create a new root, re-endorse every current reviewer key, replace `QP_EDITORIAL_ROOT_KEYS`; existing signed records stay valid because they are signed by reviewer keys, not the root.
- [ ] **R2. Root key compromise:** replace `QP_EDITORIAL_ROOT_KEYS` immediately (Production redeploys withhold every page whose keys are no longer endorsed), then re-endorse reviewers with the new root.
- [ ] **R3. Reviewer key compromise:** K3, then the affected pages are re-signed by another publisher/reviewer pair.
- [ ] **R4. GitHub account compromise:** with G1–G4 a single account cannot push to `main` alone; revoke the machine account's token first (A3), then audit merged PRs since the last known-good commit. Vercel *Instant Rollback* to the last good Production deployment (current targets recorded in `docs/qp-0203/HANDOFF.md`).
- [ ] **R5. Database:** the free Supabase plan has **no dashboard backups**; the founder runs `supabase db dump` (schema and data separately) to an offline location before any remote migration, and on a schedule once data exists.
- [ ] **R6. Break-glass:** if the founder must merge alone (single-human period), switch the ruleset to *Evaluate* for that merge only and switch it back; GitHub logs the change in the org audit log.

## Order of work

A1–A4 → G1–G6 → V1–V5 → P1–P2 → K1–K2 → R1, R5. Until A1–A2 are done, every
agent instruction in this repo is the only thing stopping an agent from
deploying, and that is not a control.
