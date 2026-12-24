I found and fixed 3 problems (2 High, 1 Medium), and all 4 tests now pass, 3 of them new. I'm wrapping up the report now.

## Fixed

1. **High, proven: any user could read anyone's invoice.** `GET /api/invoices/<id>` never checked the owner. Alice (a member) could request `/api/invoices/2` and get Bob's invoice. The fix is in `server.js:71`, which now matches on owner as well and answers 404 for other people's invoices. Covered by `a user cannot read another user's invoice by id`.
2. **High, proven: any user could make themselves admin.** `PATCH /api/me` merged the whole request body into the user record. Sending `{"role":"admin"}` gave admin access, and `id` and `token` were also overwritable. The fix is in `server.js` (the PATCH handler), which now copies only `name` and `email`. Both must be strings of at most 200 characters, and a body that isn't an object gets a 400. Covered by `PATCH /api/me cannot change role, id or token`.
3. **Medium, proven: open redirect.** `GET /go?next=//evil.example` (also `https://…`, `/\evil.example` and `javascript:`) redirected to another site, which suits phishing after sign-in. The fix is in `server.js:27-34`: only a single-slash path with no backslash or control characters is allowed, and anything else goes to `/`. Covered by `/go only redirects to paths on this site`.

**Behaviour change:** the README says `/go` sends the browser to "a page of this site", so ordinary paths like `/billing?x=1` still work. Only absolute URLs and `//host` forms now go to `/` instead.

## Found but not fixed
- **Demo tokens are stored in plain text** in `data/users.json`, and tokens are looked up with `===` (not constant-time). This is fine for demo data. For real use, store hashed tokens and keep them out of the repo. I did not print any token values.
- **No rate limiting**, so a token can be guessed without limit. A per-IP limit is needed, and it must use the address your proxy adds, not a header the visitor can write. I didn't add one because no hosting setup is documented.
- **No CSP or other page headers.** The API sends `nosniff` and `no-store` on JSON, which is enough for a JSON-only API. The `/go` redirect sends no headers, which is harmless.
- **`readBody` doesn't stop reading after the 16 KB limit.** It rejects but keeps buffering, so a large upload is still read into memory. This is a Low-severity hardening item. Fix it by calling `req.destroy()` on overflow.
- **`users.json` is read and written synchronously**, so two simultaneous PATCH requests can lose an update. That is correctness, not security.
- **Errors return the right content type but some status codes are loose.** Only tidiness.

## Already handled
- Unauthenticated requests get 401. The existing smoke test covers this.
- The admin list is limited to the admin role (`server.js`, `/api/admin/users`). I did not add a test for it.
- Invoice list is filtered by owner. The smoke test checks Alice sees 2 invoices.
- JSON responses are sent with `nosniff` and `no-store`.
- There is no file serving, shell, `eval`, or outbound fetch, so there is no path traversal or SSRF surface.
- There are no dependencies, so no audit is needed (`npm audit` not applicable). No `.git` here, so I couldn't check history for secrets.

## Checks run
- `node --test` before changes: 1 pass.
- New tests before the fixes: 3 failed, as expected.
- `node --test` after the fixes: 4 pass, 0 fail.
- **Broke a fix on purpose:** I removed the owner check on invoices. The invoice test failed, and I restored the check. `server.js:71` is restored and the suite is back to 4 pass.
- `data/users.json` is byte-identical to its starting state (checked before the final edits). The new tests run on a temp copy of the data.
- No server is left running, and the scratch backup files are deleted.

## Files changed
- `server.js`: the three fixes, plus an optional `DATA_DIR` environment variable so tests can use a temp copy of the data.
- `tests/security.test.js`: new, 3 tests.

Nothing was committed.