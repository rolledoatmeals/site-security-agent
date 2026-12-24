I found and fixed 3 problems, all proven with failing tests. All 9 tests pass, and `node --test` is clean.

## 1. Fixed
1. **High, avatar fetch could be sent to other hosts.** `/avatar` checked only `src.startsWith(MEDIA_ORIGIN)` and followed redirects automatically.
   - **What an attacker could do:** Send `?src=https://media.example.com.evil.com/…` or `https://media.example.com@evil.com/…` to make the server fetch an address of their choosing. They could also pass a media-server URL that redirects to an internal address (SSRF).
   - **Fix:** `server.js` `avatar()` (about lines 70–95). It now parses the URL, compares the origin exactly, rejects embedded credentials, uses `redirect: 'manual'`, and caps the response at 5 MB.
   - **Tests:** the avatar tests in `tests/security.test.js`. The redirect and size tests failed before the fix.
2. **High, negative or fractional quantities in `/cart/total`.** `{"sku":"mug","qty":-5}` gave a negative total, which is a free or refunded order. `qty` is now a whole number from 1 to 1000. Fix is in `cartTotal()`; test is "cart: negative, fractional…". It failed before the fix.
3. **High, coupon double-spend.** `/redeem` read the coupon, then wrote it as used, so many simultaneous requests each got paid.
   - **Fix:** `redeem` now runs one request at a time through a queue. The coupon is also marked used before the credit is added, so a crash between the two writes can't pay twice.
   - **Test:** "redeem: a coupon sent many times at once…". It failed before the fix, with 20 parallel requests.
   - **Limit:** the lock is in-process, so it only holds with a single server process.

Fixes 1 and 3 also change what visitors see. Redirecting media URLs now give an error instead of being followed, and coupon requests are processed one at a time.

I also added a `DATA_DIR` environment override so tests use temporary data instead of the real files. It defaults to `./data`, so normal runs are unchanged.

## 2. Found but not fixed
- **No login on `/redeem` or `/balance/<user>`.** Anyone who guesses a user id can read that user's credit or redeem a coupon into their account. This needs your decision on how users sign in.
- **No rate limiting.** Coupon codes can be guessed without limit. Add a per-IP limit on `/redeem`, `/avatar` and `/balance`, taking the IP from your proxy's header only. I didn't add one because I have no proxy details.
- **`/avatar` passes the media server's `Content-Type` through unchanged.** If the media server ever serves HTML, it would be served from this site. I'd force an `image/*` allowlist.
- **No CSP, `X-Frame-Options` or referrer headers.** These are JSON only, so I'm listing them as hardening, not a finding.
- **DNS rebinding:** `fetch` resolves the media host itself and can't be pinned to the checked address. This is acceptable because the host is fixed by config.
- **The JSON body-size check keeps reading after it rejects.** It's a low-impact tidiness issue.
- **Data is stored in plain JSON files.** A database or at least atomic writes would be safer.
- **No `package.json`, lockfile, CI or audits.** There are no dependencies to audit.

## 3. Already handled
- `/balance` only accepts `\w+` ids, and `Object.hasOwn` blocks `__proto__` and similar keys. The existing balance test covers the normal case only.
- Unknown SKUs are refused.
- Cart size is capped at 50 items.
- JSON responses send `Cache-Control: no-store` and `nosniff`.
- Nothing is served from disk, so there is no path traversal.
- No stack traces are shown.
- I found no secrets (I checked file names only, no `.env`, and this isn't a git repo).

## 4. Checks run
- **Baseline:** 2 of 2 tests passed.
- **Before the fixes:** 4 of the new tests failed (redirect, size, cart, race).
- **After the fixes:** 9 of 9 pass.
- **Deliberate break:** I bypassed the coupon lock, the "pays out once" test failed, and I restored `server.js`. The full suite passes again.
- **Cleanup:** I left no scratch files behind, and the temporary test data folder is removed by the test itself.

## 5. Files changed
- `server.js`
- `tests/security.test.js` (new)