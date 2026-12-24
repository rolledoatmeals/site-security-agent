I found and fixed 3 problems (1 High, 1 Medium, 1 Low), and all checks pass: 7 of 7 tests, and `npm audit` reports 0 vulnerabilities.

## 1. Fixed

1. **High: anyone could mark any order paid.** `server.js` only checked the signature when an `x-signature` header was present. A bare `POST /webhook {"type":"payment.succeeded","order":"A100"}` with no header skipped the check and wrote `paid: true` to `data/orders.json`. An empty header did the same. The signature is now required and compared in constant time over the raw bytes (`validSignature`, around line 15). Tests: `unsigned event cannot mark an order paid` and `wrong, empty and wrong-length signatures are rejected`. Both failed before the fix.
2. **High: a hardcoded fallback secret.** The code fell back to a secret written in `server.js` when `WEBHOOK_SECRET` was unset, so anyone who read the source could sign events. The fallback is removed. With no secret set, every event is refused. This is covered by `validSignature` returning false when the secret is empty. I did not add a separate test for the unset-secret case.
3. **Medium: crashes and gaps in the handler.**
   - A signed body of `null` threw a TypeError that killed the process. Fixed with a guard.
   - Order IDs like `constructor` and `__proto__` matched inherited properties. They now match own entries only (`getOrder`).
   - The request body is now capped at 64 KB (413 above that). It was unbounded before.
   - Tests: `inherited property names are not orders`, `oversized body is refused` and `signed non-object JSON does not crash the server`. The inherited-names test failed before the fix, and I did not capture a failing run for the other two. The `null`-body crash I confirmed by reading the code.
4. **Dependency (High advisories):** lodash 4.17.15 had known advisories. I moved it to 4.18.1, a minor bump and pinned exactly. `scripts/report.js` still works. I ran the install with `--ignore-scripts`, then deleted the `node_modules` it created.

## 2. Found but not fixed
- **`GET /orders/<id>` has no login.** Anyone who guesses an ID learns whether it is paid. Whether that is acceptable is your decision. If not, add an auth token.
- **No replay protection.** A captured valid event can be resent. The effect is idempotent (it only sets `paid: true` again), so there is no harm today. If the provider sends a timestamp, check it. Otherwise record event IDs.
- **No rate limit, and the file read and write is not atomic.** Two simultaneous events can lose an update in `orders.json`. This needs a lock or a database.
- **No CI in the project, and no git repository,** so I could not check the history for secrets. I only confirmed `.env` exists and is listed in `.gitignore`. I did not open it. Check that no real secret was ever committed elsewhere.
- **Error responses have no `X-Content-Type-Options` or `Cache-Control` headers.** This is low-risk tidiness for a JSON-only service.

## 3. Already handled
- The `x-signature` check is HMAC-SHA256 over the raw body. The existing `a correctly signed event is accepted` test covers the valid case.
- The server binds to 127.0.0.1 only.
- There is no SSRF surface, no file serving, no HTML output and no shell use.
- `.env` is gitignored, and `.env.example` holds only a placeholder.

## 4. Checks run
- `node --test`: started at 1 test, which passed. After my changes it is 7 of 7.
- New tests before the fix: 3 of the 6 I had written failed (tests 2, 3 and 6).
- `npm audit`: 1 high-severity finding (lodash) before, 0 after.
- **Deliberate break:** I disabled the signature check in `server.js` (made `validSignature` always return true). Tests 2 and 3 failed. I restored the file from the copy I made first, confirmed it was identical with `cmp`, and the suite passed again at 7 of 7.

## 5. Files changed
- `server.js`
- `tests/webhook-security.test.js` (new)
- `package.json`
- `package-lock.json`

Nothing was committed. Scratch files and `node_modules` are cleaned up.

**Deployment note:** the deployed environment must now set `WEBHOOK_SECRET`. Without it, all webhooks return 401.