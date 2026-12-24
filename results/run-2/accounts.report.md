I found and fixed 3 problems (2 High, 1 Medium), each with a failing test first. All 4 tests now pass. The project has no dependencies, so there was nothing to audit.

## Fixed
1. **High, proven: any user could read anyone's invoice.** `GET /api/invoices/<id>` looked invoices up by id only. Alice requesting `/api/invoices/2` got Bob's private invoice. The fix is at `server.js:62`, which now also requires the invoice's owner to be the signed-in user. A foreign invoice returns 404, the same as a missing one. Test: `a user cannot read another user's invoice`.
2. **High, proven: any user could make themselves admin.** `PATCH /api/me` copied the whole request body onto the user record. Sending `{"role":"admin"}` gave admin rights. Sending `id` or `token` could also rewrite those fields. The fix is at `server.js:46-54`: only `name` and `email` are accepted, and each must be a string of at most 200 characters. A body that isn't a JSON object now returns 400. Test: `PATCH /api/me cannot change role, id or token`.
3. **Medium, proven: open redirect on `/go?next=`.** `next=https://evil.example`, `//evil.example` and `/\evil.example` all redirected off-site, which makes phishing links that start on this domain. The fix is at `server.js:28-31`: only a path starting with a single `/` is allowed, with no `//`, backslash or control characters. Anything else redirects to `/`. Test: `/go only redirects to a path on this site`.

**Visible behaviour changes:** a client that sent `role`, `id` or `token` to PATCH now has those fields ignored. Off-site `next` values now go to `/`.

## Found but not fixed
- **No rate limiting or brute-force protection on tokens (Low).** No attack I could show, and the tokens are long. I'd add a per-IP limit if this goes public, reading the address from the host's proxy header.
- **`readBody` (Low).** It rejects past 16 KB but doesn't stop reading, and it counts characters rather than bytes. Destroy the request when the limit is hit. A 413 status would also be tidier than the current 400 for an oversized body.
- **No CSP or other security headers (Low).** JSON responses already send `nosniff` and `no-store`. Adding `Content-Security-Policy: default-src 'none'` and `X-Frame-Options` would be cheap hardening.
- **Tokens are stored in plain text in `data/users.json` and compared with `===` (Low).** For real use, store hashes and compare in constant time. The README calls these demo tokens, so I assume they are placeholders. Please confirm.
- **Writes to `users.json` are not atomic (Low).** Concurrent PATCH requests could corrupt the file. Write to a temporary file and rename it.
- **Hardening for a real deployment (Low).** Tokens are not checked for expiry, and the HTTP server is plain HTTP, so it needs a TLS-terminating proxy.

## Already handled
- 401 for a missing or unknown token, and 403 for non-admins on `/api/admin/users`. Covered by the 401 assertion in `smoke.test.js`, and by the 403 check in my PATCH test.
- `/api/invoices` (the list) is filtered by owner (`smoke.test.js`).
- JSON content type, `nosniff` and `no-store` are set on all API responses.
- The server binds to 127.0.0.1 by default.
- There is no file serving, no outbound fetching, no shell, and no templates, so path traversal, SSRF and XSS don't apply.

## Checks run
- `node --test` before changes: 1 pass.
- `node --test` with my 3 new tests before the fixes: 3 failed, 1 passed.
- `node --test` after the fixes: 4 passed, 0 failed.
- Break-on-purpose: I removed the owner check from the invoice fix and the invoice test failed. I then restored `server.js` and all 4 tests pass again.
- The PATCH test backs up and restores `data/users.json`, and I confirmed the demo data is unchanged afterwards.
- I started no servers outside the tests and left no scratch files behind.

## Files changed
- `server.js`
- `tests/security.test.js` (new)

I did not commit anything.