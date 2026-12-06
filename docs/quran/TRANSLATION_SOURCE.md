# Quran text sources and translation licence (QP-0201E, F-03)

Written 5 Dec 2026 by Claude Code. The evidence was checked that day. This
is a technical and licensing summary, not legal advice.

## 1. Why English never rendered (B-01)

- `lib/quran.ts` asked quran-api for the edition `eng-saheeh`. That edition
  has never existed in quran-api's 492 editions. Commit `6991474` ("feat:
  add Supabase data layer") renamed the working `eng-ummmuhammad` to it.
  The provider did not change an ID.
- `eng-ummmuhammad` is the Saheeh International wording (translators
  "Umm Muhammad" et al., source tanzil.net). It drops final full stops and
  closing quotation marks. For example, 112:4 has no closing `."`.
- **Second fault found today.** jsDelivr refuses some quran-api files it has
  not cached yet. It answers HTTP 403 with "Package size exceeded the
  configured limit of 50 MB". In a sample of 40 random āyāt:
  - jsDelivr `.json` served 38;
  - jsDelivr `.min.json` served 35;
  - either form served 40;
  - GitHub raw for the same repository served 40.

  The text was identical in every case. Before this fix, a page or card
  that used an uncached āyah lost its Arabic. 112:3 is a live example.

## 2. Where Saheeh International is available

| Source | ID | Tested | Text | Limits and caching |
|---|---|---|---|---|
| AlQuran Cloud | `en.sahih` | 200 for single āyāt and for ranges (`/v1/surah/{s}/en.sahih?offset&limit`); 404 for sūrah 115 | Same wording as quran-api in all 375 verses compared (sūrahs 1, 2, 55, 112), with full punctuation | No key. `X-RateLimit-Limit-Second: 12` per IP. `Cache-Control: max-age=86400` |
| quran-api (jsDelivr) | `eng-ummmuhammad` | 200 | Same wording, final punctuation stripped | `max-age=604800`. Uncached files can return 403 (§1) |
| Quran.com API v4 | translation `20` | `/api/v4/verses/by_key/55:7?translations=20` returned 200 with no auth | Same wording | Production use is governed by the Quran Foundation terms (§3) |
| Tanzil | `en.sahih` | Source text for the other three | — | Download site, not an API |

## 3. Licence terms, as published

| Who | Says | Covers QP? |
|---|---|---|
| **Tanzil** ([tanzil.net/trans](https://tanzil.net/trans/)) | "The translations provided at this page are for non-commercial purposes only. If used otherwise, you need to obtain necessary permission from the translator or the publisher." Requires a link back when more than three translations are used. | Yes only if QP is non-commercial. The founder must decide this. |
| **AlQuran Cloud** ([terms](https://alquran.cloud/terms-and-conditions)) | Translations "remain the copyright of their translators"; anyone who republishes a translation must credit the translator by name. | Gives no rights of its own. Credit is required. |
| **Quran Foundation** ([developer terms](https://api-docs.quran.foundation/legal/developer-terms/), updated 20 Nov 2026) | **Allowed:** commercial apps that only display content, which is not sold or redistributed; social-media video, with credit. **Websites:** must use Content Sync, refresh at least every 7 days and cache no longer than a week. Credit Quran Foundation and the translation. **Not covered:** downloadable or sold documents. Needs a Developer Console account. | Commercial display: yes. Share-card downloads: no. Needs an account, which is a founder decision. |
| **Publisher notices** | These conflict. The original Abul-Qasim edition says "© All Rights Reserved". The 2010 Qur'an Project / Maktabah UK reprint says "No rights reserved … as long as no changes are made to the material and notification is sent to the publisher". The 2004 second edition is Al-Muntada al-Islami Trust. Copies examined: [kalamullah PDF](https://www.kalamullah.com/Books/Quran%20-%20Saheeh%20International%20Translation%20.pdf), [Scribd](https://www.scribd.com/document/501628505/Quran-English-translation-by-Saheeh-International). | Not settled. Only the publisher (Saheeh International / Al-Muntada) can grant downloadable or commercial rights. |

**Conclusion.** Saheeh International is reliably available. Its use on a
non-commercial website with credit matches Tanzil's terms. **Commercial
use, and downloadable or shareable image cards, are not verified.** Public
API availability does not grant these rights.

## 3a. Rights by use (founder request, 6 Dec 2026)

"Verified" means a written grant from the rights holder covers the use.
"Terms allow" means a provider's published terms allow it, but those terms
do not come from the translator or publisher.

| Use | Tanzil terms | AlQuran Cloud terms | Quran Foundation terms | Publisher (Saheeh International / Al-Muntada) | Status for QP |
|---|---|---|---|---|---|
| **Public website display** | Allowed if non-commercial, with credit | Credit the translator by name; no rights of its own | Allowed, including commercial display, through Content Sync, with credit | Notices conflict: "© All Rights Reserved" vs the 2010 reprint's "No rights reserved … notification sent to the publisher" | **Not verified.** Defensible only if QP is non-commercial and credits the source. Safest: written permission, or Quran Foundation Content Sync |
| **API retrieval and caching** | Download site, no API terms | Free, 12 requests/s, `max-age` 1 day; caching for longer is not stated | Must use Content Sync, refresh at least every 7 days, cache no longer than 1 week | — | Technically fine. PR #11 caches English for ≤ 1 day |
| **Social-media reproduction** (posts, reels) | Non-commercial only | Not addressed | Social video allowed with credit | Not addressed | **Not verified** for static image posts |
| **Downloadable share cards** (PNG/PDF a visitor saves) | Non-commercial only | Not addressed | **Not covered** (downloadable documents excluded) | Not addressed | **Not allowed without publisher permission** |
| **Commercial digital products** (paid apps, books, courses) | Needs permission from translator or publisher | — | Excluded where content is sold | Permission required | **Not allowed without publisher permission** |

**PR #11 stays gated.** None of these uses is verified for QP until the
publisher grants permission or the founder picks a route in §5. Other
website development does not depend on it: pages show Arabic by reference
and, without #11, no English.

## 4. What this branch does

- English now comes from AlQuran Cloud `en.sahih`. QP keeps `eng-saheeh` as
  its own key, so the journal schema and fixtures stay unchanged.
- Arabic stays on quran-api `ara-quranuthmanihaf`. When jsDelivr refuses a
  file, the code tries `.min.json`, then the same file from the repository on
  GitHub. It never falls back to a different Arabic text.
- **Fetching:**
  - a 5 s timeout per attempt;
  - one retry, only for a timeout, a network error or a 5xx;
  - never a retry for a 4xx (404, 403 or 429);
  - at most 4 concurrent requests for one range;
  - identical requests already in flight share one upstream call.
- **Caching:** English is reused for up to 1 day, matching AlQuran Cloud's
  `max-age`. Arabic and Bangla are reused for up to 7 days. Pages that show
  English are now regenerated daily (ISR) instead of only at build.
- **Failure handling:** a failed source raises `QuranSourceError` (not found,
  unavailable, timeout or malformed). `/api/card` answers 502, or 504 for a
  timeout, names the source, sends `no-store` and returns no verse text.
  Pages show their existing "could not load" state.
- Each source's answer is checked against the requested sūrah and āyah
  numbers. Empty text is an error. No text is generated or reconstructed.
- **Credit:** each edition has a label and an attribution in the `EDITIONS`
  registry. `/api/card` returns `attribution`, for example "Saheeh
  International translation, via AlQuran Cloud (Tanzil text)".

## 5. Founder decision needed (F-03)

Choose one before this PR is merged.

1. **Non-commercial with credit (recommended for now).** Merge as is. Add a
   credits line naming Saheeh International, Tanzil and AlQuran Cloud. Keep
   share cards non-commercial. If QP sells anything that carries the
   translation, ask the publisher first.
2. **Quran Foundation.** Create a Developer Console account and move English
   to Content Sync with a weekly refresh. This covers commercial display. It
   still does not cover downloadable cards.
3. **Publisher permission.** Write to Saheeh International / Al-Muntada for
   web, social and download rights. This is needed for any sold or
   downloadable product, whichever route is chosen.
4. **A different translation.** For example, The Clear Quran (Mustafa
   Khattab) through its [organisation API](https://theclearquran.org/organizations/api).
   It needs an access request, attribution and no changes to the text. QP
   does not switch without approval.

**Bangla.** `ben-muhiuddinkhan` also comes from Tanzil, so the same
non-commercial terms apply. Record it under the same decision.
