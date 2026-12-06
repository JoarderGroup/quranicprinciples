# Editorial enforcement: who can make a page public

Built in PR #15 after four rounds of independent Codex review. Until reviewer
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
- With no root configured (local builds, CI), nothing is public. On Vercel,
  only `VERCEL_ENV=production` may trust a root: a Preview or Development
  deployment trusts none even if the variable is set there.
- A root written into any `.env*` file in the checkout makes the build refuse.
- `npm run build:test` trusts a synthetic test root
  (`tests/fixtures/editorial/test-root.json`) so Playwright can render the
  article from a record marked TEST FIXTURE. A build that trusts the test
  root while `VERCEL` or `VERCEL_ENV` is set refuses to build (checked against
  the raw key bytes, so deleting the fixture cannot disable the guard), and
  hosted builds never read the fixture directories.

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

Records are strictly validated (types, real calendar dates, digests, kinds, no
extra fields); malformed or non-finite values are rejected before any signature
is checked. A record's chain digest covers its signed fields only, so adding
the second signature does not break the chain. The chain fails closed: any
record naming the path that is off the chain, a fork, or any record in the
file's own ledger (`publication-records/<file>.json`) that is malformed or
names another path withholds the page. Only the tip needs two trusted
signatures; ancestors are pinned by the digest their successor signed.

Revocation is **not** dated (record dates are chosen by the signer). A key
with `revoked` set in its endorsed entry never counts, and
`QP_EDITORIAL_REVOKED_KEYS` (key ids or public keys, set in Vercel) revokes
without touching the repository. Revoking a key withholds every page it
signed last; a new publisher recovers it by signing a correction on top of
the existing chain (history and withdrawals are kept).

Two keys held by one person are refused only when the holder names match
(after normalisation). The root key holder must not endorse two keys for one
person under different names: that is a custody rule, not something code can
check (F-EDIT-4).

| Attempt | Result | Test (`tests/journal/publication.test.tsx`) |
|---|---|---|
| `status: published` in frontmatter | withheld | status alone |
| JSON record with no signature | ignored | agent-written record |
| Register its own key | not endorsed, ignored | unendorsed key |
| Key endorsed by another root | ignored | untrusted root |
| Widen an endorsed key's roles | endorsement fails | editing an endorsed entry |
| Same key under two ids | counts for neither | registered twice |
| Two keys with one id | counts for neither | duplicate key ids |
| One person, two keys | withheld | two keys held by one person |
| Religious-only child record | withheld | religious reviewer only |
| Invalid withdrawal | withheld | fails closed |
| Revoked key (register or env) | withheld | revoked key |
| Root in a `.env` file | build fails | `.env` file |
| Root on a preview | trusts nothing | previews |
| Damage or re-path a ledger record | withheld | ledger |
| Unknown record fields | malformed, withheld | unknown fields |
| Same key, another encoding | counts for neither | two encodings |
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

Passphrases are typed at a terminal; piped input is refused. Signing takes
an exclusive lock on the ledger and aborts if the ledger changed meanwhile. Keys are refused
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
- **F-EDIT-4: key custody.** Root and signing keys must live where agents
  do not run (a separate machine or hardware key), and `endorse`/`sign` must
  run from a checkout the founder has reviewed. A key on a machine where an
  agent can also read the passphrase is not protected.

### Residual risks (accepted until Supabase, not fixable in a repository)

- Deleting the newest record of a chain (a withdrawal) is visible as a
  deletion in code review but not detectable by the build. Supabase's
  append-only `review_events` closes this; until then, withdraw by also
  setting frontmatter `status: draft` (which the gate always honours) and
  protect `content/editorial/` with CODEOWNERS + branch protection (F-EDIT-2).
- Anyone who can change Vercel Production environment variables can change
  the trust root. Limit Vercel project access to the founder.
- The page build is the gate; a deployment built from an unreviewed branch
  cannot publish (no root on previews) but production must deploy only
  from protected `main`.

## Final independent review (QP-0202 §1, one bounded pass)

Codex verified `0d33186` once more, with no further loop. Revocation recovery
is confirmed fixed. Findings and what was done:

| Id | Tier | Finding | Status |
|---|---|---|---|
| 15-01 | Release-blocking | A renamed ledger let an older approval from the global record pool publish after a damaged withdrawal. | **Fixed.** Only the file's own ledger counts; records naming a file from any other ledger withhold it; a ledger that matches no file and holds a malformed record withholds every file. Reader-level and gate-level tests added. |
| 15-02 | Release-blocking | Non-Ed25519 (RSA) keys verified, and RSA keys had no raw-key form for dedupe. | **Fixed.** Roots and signer keys must be Ed25519 in the verifier; the signing CLI refuses any other private key; root, duplicate and revocation checks compare decoded keys. Test added. |
| 15-03 | Required before automation | Agents share the founder's GitHub identity; `main` is unprotected; the newest ledger head lives only in the editable checkout. | Open. Covered by `docs/qp-0202/SECURITY-CHECKLIST.md` (founder actions). |
| 15-04 | Required before automation | The packet schema could not express a suffixed hadith number (`758b`). | **Fixed.** Schema accepts an integer or a number with one letter suffix; `758b` matches only `758b`. Test added. |

Residual risks after this round (accepted until the founder acts):

- Deleting the newest record from a ledger still rolls a file back to its
  previous signed state. Branch protection plus required review is the control
  (checklist items G1–G4); a trusted ledger-head record outside the checkout is
  the follow-up.
- Anyone with Vercel Production environment access can change the trust root.
  Restricting that access is checklist item V1–V3.
- An agent acting under the founder's GitHub account can still change the
  gate's code. Separate identities and required review (G5) close this.
