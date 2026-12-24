I found 3 real problems (2 High, 1 Medium) and fixed all 3. All 5 tests pass: the original test plus 4 new ones.

## 1. Fixed
1. **High, proven: any user could make themselves an admin.** `PATCH /api/me` copied every field in the request body onto the user. Sending `{"role":"admin"}` gave admin rights. Sending `id` or `token` let a user take over another account or set their own token. The fix, at `server.js:~49`, copies only `name` and `email`, only as strings of at most 200 characters. Bodies that aren't a JSON object (`null`, an array, a string, a number) now get 400. Tests: `tests/security.test.js` "a member cannot make themselves admin…" and "PATCH /api/me rejects non-object bodies".
2. **High, proven: any user could read anyone's invoice.** `GET /api/invoices/<id>` never checked the owner. Alice could fetch Bob's private invoice 2. The fix, at `server.js:~65`, matches only invoices owned by the signed-in user. Anything else returns 404, so ids can't be probed. Test: "a user cannot read another user's invoice".
3. **Medium, proven: open redirect on `/go?next=`.** `next` was sent straight into the `Location` header. A link like `/go?next=https://evil.example` bounced people to a look-alike site. The fix, at `server.js:~28`, allows only a path starting with a single `/`. `//host`, `/\host`, `\\host`, `https://…`, `javascript:` and control characters go to `/`. Test: "/go only redirects to paths on this site".

**Visible behaviour change:** other users' invoices now return 404 instead of 200, and `/go` sends off-site `next` values to `/`. Profile updates no longer accept role, id or token.

## 2. Found but not fixed
- **Tokens sit in plain text in `data/users.json`** (3 of them, and I didn't open the values). The README says they are demo tokens. If real accounts ever use this file, move tokens to the environment or a database, and store them hashed. This needs your decision.
- **No limit on sign-in guesses and no rate limiting.** Tokens are matched exactly, so a guess is only useful if the token is short or guessable. I haven't shown this is reachable.
- **Hardening only:**
  - Add a content security policy, frame protection and a referrer policy. The server only sends JSON, so no request is affected today.
  - `readBody` keeps reading after the size limit is hit. It should stop the request.
  - Data files are re-read and re-written on every request, which can race.
- **Missing sign-in on `/go`** is by design, per the README.

## 3. Already handled
- Every `/api` route requires a valid token and returns 401 otherwise. `tests/smoke.test.js` checks the 401.
- The admin list is limited to admins. `tests/security.test.js` checks that Alice gets 403.
- JSON responses use the right content type, `nosniff` and `no-store`.
- Not applicable: SSRF (the server fetches nothing), static files, uploads, shell, SQL and templates. The server serves no files and the project has no dependencies.

## 4. Checks run
- Baseline `node --test`: 1 of 1 passed.
- With my new tests and before the fixes: 4 new tests failed. The smoke test also failed because a shared file was changed. I fixed the tests to avoid that.
- After the fixes: 5 of 5 passed.
- Break-on-purpose: I removed the invoice owner check, and "a user cannot read another user's invoice" failed. I restored `server.js` and 5 of 5 passed again.
- `npm audit` doesn't apply, because there are no packages and no lockfile.
- There is no CI config and no git repository in this folder.

## 5. Files changed
- `server.js` (the three fixes)
- `tests/security.test.js` (new). It saves `data/users.json` before each test and puts it back afterwards. I confirmed the file is unchanged.

I started no servers outside the tests and left no scratch files. Nothing was committed.