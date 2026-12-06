# Editorial enforcement: who can make a page public

Status: built in PR #15 after Codex's independent review (High finding:
"the sitemap treats a Markdown status flag as publication approval").
Until reviewer accounts exist in Supabase, publication is a human-controlled
repository process.

## The rule

A Journal file in `content/journal/published/` is shown, listed, put in the
sitemap and offered in the language switcher **only if** all of these hold
(`lib/editorial/publication.ts`, applied in `lib/journal/content.ts`):

1. its frontmatter says `status: published`;
2. `content/editorial/publication-records/<slug>.json` holds a record for
   that exact path whose `sha256` equals the file's current bytes;
3. that record carries a valid Ed25519 signature from a key in
   `content/editorial/trusted-keys.json` with the `publisher` role;
4. it names an editorial reviewer, names a religious reviewer, and carries a
   valid signature from a key with the `religious_reviewer` role (every
   Journal entry needs religious review);
5. the latest signed record is not a `withdraw`.

Roles come only from the key register. Nothing written inside a record or a
frontmatter block grants authority.

| Attempt | Result | Test |
|---|---|---|
| Set `status: published` in frontmatter | withheld | `status: published alone does not publish` |
| Write a JSON record with `status: "published"` | withheld (no signature) | `agent-written record … ignored` |
| Put `role: "owner"` in a record, sign with any key not in the register | withheld | `supplying an owner role…` |
| Claim a trusted key id, sign with another key | withheld | `a key id that claims a trusted holder…` |
| Set `religiousReviewDone: true` | withheld | `religiousReviewDone: true is not religious review` |
| Move a file into `published/` | withheld (record names another path) | `moving a file into published/…` |
| Edit a signed file afterwards | withheld until re-signed (stale) | `any edit after signing…` |
| Edit a signed record | signature fails | `editing a signed record's fields…` |
| Use a revoked key | withheld | `a revoked key no longer counts` |
| Use the test keys on Vercel | ignored | `test keys work only in a local test build` |

Tests: `tests/journal/publication.test.tsx` (19), `tests/journal/contract.test.mjs`
(packet rules: lifecycle state required, body citations must match structured
references, no packet may name its own reviewer, cited packets cannot be
`clear`).

## How a human publishes (no CMS)

```
node scripts/editorial/publication.mjs keygen --out ~/.qp-editorial/<name>
```

The private key is encrypted with a passphrase typed at a terminal; the
script refuses a piped passphrase, and refuses to write or read a key inside
the repository. Paste the printed public entry into `trusted-keys.json` with
the holder's real name and roles. Then, for each article revision:

```
node scripts/editorial/publication.mjs sign --file content/journal/published/<file>.md \
  --key ~/.qp-editorial/<name>.key --key-id <name> --kind publish \
  --summary "<what was reviewed>" --editor "<editor>" --religious "<reviewer>" --scope "<scope>"
```

The religious reviewer adds their signature with `--append` and their own key.
`npm run editorial:status` prints every file and why it is or is not public.
A correction is a new signed record (`--kind correction`); records are
append-only, so the file is the audit trail.

## What this does not stop, and what the founder must decide

- **F-EDIT-1: the Tahajjud essay.** `the-hour-when-the-sky-descends.md` has
  `status: published` and is live on production, but has no reviewer, no
  religious reviewer and no signed record. It cites the Qur'an (6 references)
  and hadith (5 references). Under this contract it is **withheld**: merging
  #15 takes it off the site until a signed record exists. It is not
  grandfathered. Options: (a) editor and religious reviewer review it and
  sign before #15 is merged, so it stays live; (b) merge #15 and let it come
  down until reviewed; (c) a different decision recorded by the founder.
- **F-EDIT-2: repository protection.** `main` has no branch protection, and
  agents run `gh` as the founder's own GitHub account. `.github/CODEOWNERS`
  lists the protected paths, but it has effect only with branch protection
  requiring code-owner review, and only if agents use a separate GitHub
  identity. The signature requirement holds regardless: an agent can edit
  any file but cannot produce a valid signature without the passphrase.
- **Key custody.** Keys must live outside any folder an agent works in, with
  a passphrase the agent never sees. A key on this machine without a
  passphrase would let a local agent sign.
- **Supabase.** When reviewer accounts exist (QP-0202), the record moves to
  `review_events` tied to an authenticated user and a revision id; the same
  eligibility rules apply (handoff in the M3b–M8 PR).

## Test builds

`npm run build:test` sets `QP_EDITORIAL_TEST_KEYS=1`, which adds
`tests/fixtures/editorial/` (synthetic keys and a record marked "TEST FIXTURE
ONLY"). It is ignored whenever `VERCEL` or `VERCEL_ENV` is set. After editing
the essay, re-run `node tests/fixtures/editorial/sign-fixtures.mjs`. Playwright
runs against the test build; `npm run build` shows what production shows.
