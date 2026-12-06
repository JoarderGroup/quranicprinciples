# Notice

This repository is public so that its code can be reviewed. **Being public
does not grant a licence.** Unless a file says otherwise, all rights are
reserved by Quranic Principles.

| What | Status |
|---|---|
| Application source code (`app/`, `components/`, `lib/`, `tests/`, config) | © Quranic Principles, all rights reserved. An open-source licence for the code may be added later; until then none is granted. |
| Editorial content: essays, journal entries, translations of commentary, copy in `content/` and `messages/` | © Quranic Principles, all rights reserved |
| Name, wordmark, ornament designs and visual identity | © Quranic Principles, all rights reserved. Not for reuse. |
| Fonts in `app/fonts/` | Third-party, SIL Open Font License 1.1. See `app/fonts/OFL-FONTS.txt` and the `*-OFL.txt` files |
| npm dependencies | Their own licences, as listed in `package-lock.json` |
| Quranic Arabic text and translations | **Not stored here.** Fetched by reference at runtime from the sources named in `lib/quran.ts`. Translations remain the copyright of their translators and publishers. |

## Known conflict (founder decision)

The footer on the live site (`main`, `messages/*.json` → `footer.rights`)
says "Code MIT. Editorial content all rights reserved." This notice grants
no MIT licence. Until the founder decides, this file governs. The QP-0203
preview (PR #14) already removes the MIT claim. If the founder chooses MIT
for the code, add a `LICENSE` file that covers only the code, and keep
editorial content, the QP name and the designs reserved.
