# Editorial enforcement: who can make a page public

Built in PR #15 after two rounds of independent Codex review. Until reviewer
accounts exist in Supabase, publication is a human-controlled repository
process. Code: `lib/editorial/publication.ts`, applied in
`lib/journal/content.ts` (page, listings, sitemap, alternates, language
switcher all use the same gate).

## Trust comes from outside the repository

- The founder creates a **root key** (passphrase-encrypted, kept off any
  machine folder an agent works in) and sets its public half as
  `QP_EDITORIAL_ROOT_KEYS` in Vercel, **Production environment only**.
- Signing keys (editor/publisher, religious reviewer) are listed in
  `content/editorial/trusted-keys.json`, each **endorsed by the root key**.
  An agent can add or edit entries; an unendorsed or altered entry counts for
  nothing. A public key listed twice counts for neither.
- With no root configured (previews, local builds, CI), nothing is public.
- `npm run build:test` trusts a synthetic test root
  (`tests/fixtures/editorial/test-root.json`) so Playwright can render the
  article from a record marked TEST FIXTURE. A build that trusts the test
  root while `VERCEL` or `VERCEL_ENV` is set refuses to build.

## The rule for a page

1. frontmatter `status: published`;
2. a chain of signed records for that exact path
   (`content/editorial/publication-records/<slug>.json`); each record's
   `previous` is the digest of the one before, so order in the file does not
   matter and an old approval cannot be replayed after a withdrawal;
3. the chain tip names the file's current SHA-256 (any edit makes it stale);
4. the tip is `publish` or `correction`, not `withdraw`;
5. it is signed by an endorsed **publisher** key and by a **different**
   endorsed **religious_reviewer** key (every Journal entry), and the names in
   the record are those keys' holders. The byline shows those names, from the
   record, never from frontmatter.

Records are strictly validated (types, dates, digests, kinds); malformed or
non-finite values are rejected before any signature is checked. Revocation is
dated: records dated on or after a key's `revoked` date stop counting.

| Attempt | Result | Test (`tests/journal/publication.test.tsx`) |
|---|---|---|
| `status: published` in frontmatter | withheld | status alone |
| JSON record with no signature | ignored | agent-written record |
| Register its own key | not endorsed, ignored | unendorsed key |
| Key endorsed by another root | ignored | untrusted root |
| Widen an endorsed key's roles | endorsement fails | editing an endorsed entry |
| Same key under two ids | counts for neither | registered twice |
| `role: owner`, `religiousReviewDone: true` | ignored | owner role |
| One person signs both roles | withheld | both roles |
| Reviewer name not the signer | withheld | names must be holders |
| Move a file into `published/` | withheld | moving a file |
| Edit a signed file | stale | any edit |
| Edit a signed record | signature fails | editing a record |
| Reorder or re-add records after a withdrawal | chain decides; withheld | withdrawal tests |
| Fork the chain | withheld | fork |
| Test root on Vercel | build fails | synthetic test root |

## How a human publishes (no CMS)

```
node scripts/editorial/publication.mjs keygen --out ~/qp-keys/<name>        # prints the public key
node scripts/editorial/publication.mjs endorse --root ~/qp-keys/root.key --entry <entry.json>
node scripts/editorial/publication.mjs sign --file content/journal/published/<file>.md \
  --key ~/qp-keys/<name>.key --key-id <id> --kind publish \
  --summary "<what was reviewed>" --editor "<holder>" --religious "<holder>" --scope "<scope>"
node scripts/editorial/publication.mjs sign --file <same file> --key <reviewer key> --key-id <id> --append
npm run editorial:status
```

Passphrases are typed at a terminal; piped input is refused. Keys are refused
inside the repository (symlinks resolved). The file is read and its digest
shown before the passphrase prompt, and re-checked after it.

## Limits, and decisions for the founder

- **F-EDIT-1: the Tahajjud essay.** `the-hour-when-the-sky-descends.md` is
  `status: published` and live on production today, with no reviewer, no
  religious reviewer and no signed record. It cites the Qur'an (6 references)
  and hadith (5 references). Under this contract it is **withheld: merging #15
  takes it off the site** until an editor and a religious reviewer sign it.
  It is not grandfathered. Options: (a) review and sign before merging #15;
  (b) merge #15 and let it come down until reviewed; (c) another decision the
  founder records.
- **F-EDIT-2: repository and account separation.** `main` has no branch
  protection and agents run `gh` as the founder's account. CODEOWNERS lists
  the publication and build paths but needs branch protection with required
  code-owner review and a separate agent identity to have effect.
- **F-EDIT-3: root key setup.** Nothing can be published on production until
  the founder creates the root key, endorses the signing keys and sets
  `QP_EDITORIAL_ROOT_KEYS` in Vercel Production. Do not set it for Preview.
- **Residual risks.** Deleting the newest record of a chain (e.g. a
  withdrawal) is visible as a deletion in review but not detectable by the
  build; Supabase's append-only `review_events` closes this. Anyone who can
  change Vercel environment variables can change the trust root. A key on a
  machine where an agent can also read the passphrase is not protected.
