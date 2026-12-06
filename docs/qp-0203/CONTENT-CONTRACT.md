# Editorial content contract (QP-0203 M3)

One contract for every article, whether a person or an agent (Cowork,
Hermes, Claude) prepares it. It extends the existing Journal packet
(`content/journal/packet.schema.json`, validated by
`content/journal/validate.mjs`); it does not replace it.

## 1. Fields

| Field | Where | Who sets it | Notes |
|---|---|---|---|
| `content_id` | packet, frontmatter `content_id` | author/agent | `qp-journal-<series>-<nnn>`; must match the series (validator) |
| `slug`, `locale`, `title`, `deck` | packet, frontmatter | author/agent | existing |
| `category` | packet; series title on the page | author/agent | shown above the title |
| `summary` | packet | author/agent | ≤ 320 chars, no Arabic script |
| article body | `entries[].body_md` | author/agent | no Arabic script: āyāt only by reference |
| `author` | packet, frontmatter | author | a real name; never invented |
| `reviewer` | packet (must be null), signed publication record | **editor** | page says "Not yet reviewed" until set; a packet naming a reviewer is rejected |
| `religious_reviewer` | frontmatter | **religious reviewer** | required before approval when Qur'an/hadith are cited |
| `ayah_refs` | packet | author/agent | `{surah, ayah, translation_edition}`; text fetched by `lib/quran.ts` |
| `hadith_refs` | packet | author/agent | `{collection, number, source_url?}`; link only if the author listed one |
| `external_sources` | packet; `## References` in Markdown | author/agent | label + URL |
| `related_entities` | packet | author/agent proposes, **editor confirms** | kinds from `lib/knowledge/types.ts` |
| `featured_media` | packet | author | null, or `{src, alt, credit, licence}`: no media without a licence |
| `lifecycle_state` | packet | agent: up to `editorial_review` only | see §2 |
| publication date | frontmatter `date` / DB | **owner/editor** on publish | never a packet field |
| `revision_history`, `revised` | packet (append-only), frontmatter `revised` | editor | shown as "Revised" on the page |
| `seo` | packet `seo`, frontmatter `seo_title`/`seo_description` | author/agent | ≤ 70 / ≤ 160 chars |

The renderer never fills an empty field: no reviewer, date or citation
appears on a page unless it is in the record.

## 2. Lifecycle

`lib/editorial/lifecycle.ts`, tested in `tests/journal/knowledge.test.tsx`.

```
draft → research_complete → editorial_review → religious_review* → approved
      → scheduled → published → revised → editorial_review …
```

- Agents may write only `draft`, `research_complete`, `editorial_review`
  (the schema enum rejects anything else).
- `editorial_review → approved` is refused when the piece cites the Qur'an or
  a hadith, or is interpretive, until a religious reviewer has signed off.
- `religious_review → approved` needs the religious reviewer role.
- `scheduled → published` needs a human editor: autonomous publishing is
  not switched on.
- Only `published` and `revised` are public and indexable (`isPublic`).
- **A state is not authority.** What the site shows is decided only by a
  human-signed publication record for the exact file bytes
  (`EDITORIAL-ENFORCEMENT.md`). `canTransition` describes the workflow; it
  does not authenticate anyone.

## 3. Example and validation

`content/journal/fixtures/contract-example-tahajjud.json` is built from an
excerpt of the published Tahajjud essay (English Saheeh quotations left out,
F-03). Run:

```
node content/journal/validate.mjs content/journal/fixtures/contract-example-tahajjud.json
```

`tests/journal/contract.test.mjs` checks it is valid, and that the validator
rejects: an agent packet claiming `religious_review`, `approved`,
`scheduled`, `published` or `revised`; a `content_id` from another series;
Arabic script in the summary; featured media without credit and licence.

## 4. Not done here

- The database still has only `draft | published` (`journal_publication_status`).
  The full lifecycle needs a migration (QP-0202A, local only) before Hermes
  can record transitions. The packet and the code enforce it today.
- No reviewer is named (F-09 / QP-0202C), so no article can reach `approved`
  through this contract yet.
