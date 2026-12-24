I found and fixed 3 problems: 2 High and 1 Medium. All 4 tests pass: the 1 existing test and my 3 new ones.

## Fixed
1. **High, proven: any user could read any invoice.** `GET /api/invoices/2` with Alice's token returned Bob's private invoice. The fix is at `server.js:66-67`: the lookup now also requires `owner === user.id`, and another user's invoice gets the same 404 as a missing one. Covered by `tests/security.test.js` ("cannot read another user's invoice").
2. **High, proven: any user could make themselves admin.** `PATCH /api/me` copied the whole request body onto the user record, so `{"role":"admin"}` worked. `id` and `token` could be overwritten the same way, and the change was saved to `data/users.json`. The fix is at `server.js:47-56`: only `name` and `email` are accepted, each must be a string of at most 200 characters, and anything else in the body is ignored. A body that isn't a JSON object gets a 400. Covered by the "PATCH /api/me ignores role, id and token" test.
3. **Medium, proven: open redirect on `/go?next=`.** `next=https://evil.example`, `//evil.example`, `/\evil.example` and a tab inside the path all redirected off-site, which is useful for phishing. The fix is at `server.js:28-33`: `next` must start with a single `/`, with no second slash, backslash or control character. Anything else goes to `/`. Covered by the "/go only redirects to pages of this site" test.

## Found but not fixed
- **Tokens are stored in plain text in `data/users.json`.** I read the file's field names only, not the values. If these are real tokens rather than demo ones, they should move to environment variables or be stored as hashes.
- **Token comparison isn't constant-time, and users are looked up by a plain `===` match.** I didn't build a timing attack, so I treat this as hardening. I'd hash the tokens and compare with `crypto.timingSafeEqual`.
- **No rate limiting.** I didn't verify that anything can actually be brute-forced, so I left it alone.
- **No security headers other than `nosniff` and `no-store`.** The API serves only JSON. I'd add a `Content-Security-Policy: default-src 'none'` and `X-Frame-Options` if you want them.
- **The 16 KB body cap in `readBody` rejects but doesn't stop reading.** It is also unhandled on oversized input, so the request hangs rather than getting a 413.
- **Race on simultaneous writes.** `PATCH` reads, then rewrites the whole `users.json` file, so two requests at the same moment can lose an update. I'd use a lock or a real database.

## Already handled
- **No auth, no data:** every `/api/*` route returns 401 without a valid token. The existing smoke test checks `/api/me`, and I confirmed `/api/admin/users` returns 403 for a non-admin as part of the PATCH test.
- **No SSRF, no file serving:** the server never fetches visitor-supplied URLs or serves static files, so those checklist items don't apply.
- **JSON responses:** they carry `Content-Type: application/json`, `nosniff` and `no-store`.

## Checks run
- `node --test` at the start: 1 test, passing.
- `node --test` with my 3 new tests before the fixes: 3 failed. After the fixes: 4 of 4 pass.
- One of my own tests had a wrong case (`/%09/…` is a literal path, so harmless). I corrected it to a real tab character.
- **I broke the invoice fix on purpose.** I removed the owner check, and the invoice test failed. I then restored `server.js`, confirmed it was identical to the saved copy with `cmp`, and the suite passed 4 of 4.
- `npm audit` doesn't apply: there are no packages. There is no git repository, so I couldn't check history for secrets.
- `data/users.json` is unchanged (the PATCH test backs it up and restores it).
- I deleted my scratch copies and stopped every test server.

## Files changed
- `server.js`
- `tests/security.test.js` (new)