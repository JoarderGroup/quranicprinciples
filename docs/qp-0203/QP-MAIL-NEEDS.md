# What the website needs from qp-mail (for Cowork)

The website keeps **no subscriber list** and never will. `lib/newsletter.ts`
forwards one request; until `QP_MAIL_SUBSCRIBE_URL` is set the form says
"not connected" and stores nothing. The `qp-mail` repository is empty
(checked 6 Dec 2026).

## The one endpoint the site calls

`POST $QP_MAIL_SUBSCRIBE_URL`, `content-type: application/json`, optional
`authorization: Bearer $QP_MAIL_SUBSCRIBE_TOKEN`, 5 s timeout, no retry.

```json
{ "email": "lower-cased, trimmed", "frequency": "weekly | daily", "locale": "en | ar | bn", "source": "quranicprinciples.com" }
```

The site treats any 2xx as "check your inbox" and anything else as "failed".

## qp-mail must

1. Double opt-in: send the confirmation; subscribe only on click.
2. Be idempotent: a repeat sign-up is 2xx and does not re-send more than once a day.
3. Never reveal whether an address is already subscribed (same response).
4. Rate-limit by IP and address; the site has no rate limit of its own.
5. Store consent (time, source, locale, confirmation time) and offer one-click unsubscribe and deletion.
6. Send in the subscriber's locale when a template exists; English otherwise.
7. Hold the token server-side; the site only sends it from the server.
8. Run on free tiers only, or the founder approves the cost first.

## The site does not

Send campaigns, store addresses, call any other mail API, or set cookies for
sign-up. Content of mails (āyāt, reviewed text) follows the same editorial
rules as the site.

## Open questions for Cowork / founder

- Which provider (Mailflare or another) and who owns the account.
- Daily frequency: is there content for it yet? If not, the form should offer weekly only.
- Where unsubscribe and privacy pages live (site or qp-mail).
