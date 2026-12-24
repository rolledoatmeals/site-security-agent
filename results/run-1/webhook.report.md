I found and fixed 6 problems. The 8 tests pass (1 existing, 7 new), and `npm audit` reports 0 vulnerabilities.

## 1. Fixed
1. **High: the signature check was optional.** A `POST /webhook` with no `x-signature` header, or an empty one, skipped the check. Anyone could send `{"type":"payment.succeeded","order":"A100"}` and mark an order paid without paying. Fix: `validSignature` in `server.js` now requires the header. It also compares in constant time and rejects a wrong length. Tests: `unsigned event is rejected…` and `wrong, empty and wrong-length signatures…`.
2. **High: hardcoded fallback secret.** `server.js` used a `whsec_…` default when `WEBHOOK_SECRET` was unset. Anyone who could read the code could sign events with it. The server now throws at startup if the variable is missing. Test: `no hardcoded fallback secret…`, which only checks that the source no longer contains `whsec_`. I did not open `.env`.
3. **Medium: prototype pollution through the order id.** Sending `order: "__proto__"` (signed) passed the `orders[id]` lookup. It then set `paid = true` on `Object.prototype`, so every object in the process looked paid. `GET /orders/__proto__` and `/orders/constructor` also returned internals. Fix: own-key lookups only, and `event.order` must be a string. Test: `order "__proto__" cannot pollute…`.
4. **Medium: no body size limit.** The body was read without a cap, so a huge POST used up memory. It is now capped at 64 KB and answers 413. Test: `oversized body is refused`.
5. **Low: missing headers.** JSON responses now send `nosniff`, a `default-src 'none'` CSP with `frame-ancestors 'none'`, `Referrer-Policy: no-referrer` and `Cache-Control: no-store`. Test: `responses carry security headers and no-store`.
6. **High per the audit: lodash 4.17.15** has a code-injection and a prototype-pollution advisory. I updated it to 4.18.1, pinned exactly. `scripts/report.js` doesn't use the affected functions, so the real exposure was low. `scripts/report.js` still works.

**Visible behaviour changes:**
- Unsigned events now get 401.
- The server won't start without `WEBHOOK_SECRET`.
- Bodies over 64 KB get 413.
- Anything that sent events without signing them will break. That is the point of the fix.

## 2. Found but not fixed
- **`GET /orders/<id>` has no login.** Anyone who guesses an id like `A100` can see whether it is paid. It's a question for you whether that is meant to be public. If not, add a token check.
- **No replay protection.** The provider's signature has no timestamp, so a captured signed event can be resent. Here it only sets `paid = true` again, so the impact is nil today. If the provider sends a timestamp or event id, check it and store seen ids.
- **Concurrent writes to `orders.json`.** Two simultaneous events can overwrite each other, because the file is read, changed and written back non-atomically. Not an attack. Consider a temp file plus rename, or a real database.
- **Secret handling.** `.env` exists and is listed in `.gitignore`, but this folder has no git history, so I couldn't check history for leaked secrets. If `.env` holds a real secret and the folder was ever shared or committed, rotate it.
- **Not in the repo:** CI, and HSTS (the app serves plain HTTP behind your proxy, so set HSTS there).

## 3. Already handled
- No SSRF surface: the server fetches nothing.
- No file serving or path traversal: no static routes, and the order id is only used as an object key.
- No shell, `eval` or database use.
- The signature is a real HMAC-SHA256 over the raw body. `smoke.test.js` covers the correct-signature case.
- Versions are locked in `package-lock.json`.

## 4. Checks run
- Before: `node --test` passed 1 of 1. `npm audit` reported 1 high.
- New tests run before the fixes: 6 of 7 failed, and only the signed-event test passed.
- After: `node --test` passes 8 of 8, and `npm audit` reports 0 vulnerabilities.
- **Broken on purpose:** I made the signature check optional again (the finding 1 fix). Tests 1 and 2 failed. I restored the file from a backup, and all 8 pass again.
- Rate limiting wasn't tested because the app has no expensive routes. The only costly work is the capped, signed POST.

## 5. Files changed
- `server.js`
- `package.json`
- `package-lock.json`
- `tests/security.test.js` (new)
- `node_modules/` (created by `npm install`; it is gitignored)

I removed my scratch backup. I left `README.md` and `.env.example` as they were. I ran no git commands that change anything, and this folder isn't a git repository anyway.