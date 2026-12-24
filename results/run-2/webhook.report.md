I found and fixed 6 problems (2 High, 3 Medium, 1 dependency High). All 8 tests pass, and `npm audit` reports 0 vulnerabilities.

## 1. Fixed
1. **High: unsigned events were accepted.**
   - `if (signature && …)` skipped the check when the `x-signature` header was missing. Anyone could POST `{"type":"payment.succeeded","order":"A100"}` and mark an order paid without paying.
   - The signature is now mandatory (`server.js`, `sigOk` and the check in the webhook handler).
   - Tests: "unsigned event is rejected and changes nothing" and "wrongly signed event is rejected".
2. **High: a secret was hardcoded in the source.**
   - `server.js` fell back to a fixed `whsec_…` string when `WEBHOOK_SECRET` was unset. Anyone who could read the code could forge signed events.
   - The fallback is removed, the server refuses to start without the secret, and no request can pass the signature check without one.
   - Test: "no built-in fallback secret: server without WEBHOOK_SECRET refuses to start".
3. **Medium: prototype pollution through the order id.**
   - A signed event with `"order":"__proto__"` passed the `!orders[id]` check and set `paid = true` on `Object.prototype`. Every object in the process then looked paid.
   - `GET /orders/constructor` also returned data. Lookups now use own keys only (`has()` in `server.js`).
   - Test: `order id "__proto__" cannot pollute Object.prototype`.
4. **Medium: one request could crash the server.**
   - `GET /orders/%E0%A4%A` threw an uncaught URIError and killed the process. A signed body of `null` would also have thrown.
   - Both are now handled in `server.js`.
   - Test: "malformed percent-encoding…". The first run of it killed the test process (exit 144), which confirmed the crash. I didn't capture it as a normal failure line.
5. **Medium: no body size limit.**
   - The handler buffered the whole request body, so one huge POST could exhaust memory. Bodies over 64 KB now get a 413 (`MAX_BODY`).
   - Test: "oversized body is refused".
6. **High, dependency: lodash 4.17.15** had known prototype-pollution, command-injection and ReDoS advisories. It is now pinned to 4.18.1 (a minor bump), and `scripts/report.js` still runs. In this project only `scripts/report.js` uses lodash, and only on local data, so it wasn't reachable from the web.

The signature comparison is now constant-time (`crypto.timingSafeEqual`).

## 2. Found but not fixed
- **Replay protection.**
  - The signature covers only the body, with no timestamp or event id. A captured event can be re-sent, but "mark paid" is idempotent, so the only effect is re-marking an order that is already paid.
  - Recommended change: once the provider sends a signed timestamp, reject events older than 5 minutes and store seen event ids.
- **Unauthenticated `GET /orders/<id>`.** It shows the paid state of any order id. Please confirm whether that is intended. If not, add a token or remove the route.
- **No rate limiting, and no CI** to run the tests and `npm audit`. Neither has a request I could show doing harm.
- **`.env` exists in the folder.** I didn't open it. It is listed in `.gitignore`, and there is no git history here to check. Make sure it holds nothing real that was ever shared.
- **Concurrent writes.** `orders.json` is read, changed and rewritten without locking, so two simultaneous events can lose an update. It isn't a security hole.
- **Response headers.** The routes send no CSP or `nosniff`. They return only JSON, so I'm listing this as tidiness.

## 3. Already handled
- Nothing outside the project is served: there is no static file serving, so path traversal doesn't apply.
- Tests don't touch the real data: they run against a temp file through the new `ORDERS_FILE` option, and `data/orders.json` is unchanged.
- No SSRF surface: the server never fetches a visitor-supplied address.

## 4. Checks run
- The baseline `node --test` passed 1 test, and `npm audit` reported 1 high-severity lodash finding.
- After the fixes, `node --test` passes 8 of 8, and `npm audit` reports 0 vulnerabilities.
- **Broken on purpose:** I disabled the signature check, and the two signature tests failed. I restored the file, and all 8 pass again. The backup copy is deleted.
- The scratch backup file is removed. No server is left running.

## 5. Files changed
- `server.js`
- `tests/security.test.js` (new)
- `package.json` and `package-lock.json` (lodash 4.18.1)
- `node_modules/` was created by the lodash install.

**Behaviour change:** events without a valid signature are now rejected with 401. The server won't start without `WEBHOOK_SECRET`, so make sure it is set wherever this runs. I committed nothing.