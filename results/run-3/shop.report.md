I found 4 problems (3 High, 1 Medium) and fixed all 4. The full suite passes with 9 tests, and the real `data/` files are untouched.

## 1. Fixed

1. **High: free store credit from racing coupon requests** (proven). Sending the same `/redeem` request many times at once let every request see the coupon as unused, so each one added the credit. Redemptions now run one at a time, and the coupon is marked used before the credit is added (`server.js:29-52`). Test: `tests/security.test.js`, "a coupon cannot be redeemed twice by racing requests". 10 parallel requests now give one 200 and a credit of 10.
2. **High: negative or fractional cart totals** (proven). `{"sku":"mug","qty":-5}` produced a negative total, and `"3"` or `1.5` were accepted too. Quantities must now be whole numbers from 1 to 100, otherwise the route returns 400 (`server.js:~60`). Test: "cart rejects negative, fractional and non-numeric quantities".
3. **High: `/avatar` could be pointed at other hosts** (proven for the check itself, likely for a real attack). The check was `src.startsWith(MEDIA_ORIGIN)`. Any hostname that starts with the media host's text, such as `https://media.example.com.attacker.net/`, passed it, so an attacker with a domain could make the server fetch from there. Redirects were also followed automatically, so a compromised or open-redirecting media server could bounce the fetch to an internal address.
   - The fix compares the parsed origin and rejects credentials in the URL (`isMediaUrl`, `server.js:~75`).
   - Redirects are no longer followed (`redirect: 'manual'`); a redirect now comes back as a 502.
   - Tests: "media URL check compares the whole origin…" and "avatar does not follow redirects off the media server".
   - I could not test the look-alike host end to end, because tests must run without DNS. The unit test on `isMediaUrl` covers it.
4. **Medium: no size limit on `/avatar`** (proven). The server read the whole response into memory. It now stops at 5 MB. Test: "avatar caps the size of what it relays".

Two small supporting changes: `data/` can be moved with a `DATA_DIR` environment variable, so tests use a temporary copy, and `isMediaUrl` is now exported.

Visitor-visible changes: invalid cart quantities now return 400, an oversized picture or a redirecting media server now returns 502, and a coupon is now used up even if the credit write fails.

## 2. Found but not fixed
- **`GET /balance/<user>` and `POST /redeem` have no login.** Anyone can read any user's credit or redeem credit onto any user. This needs the owner's decision, because the fix is real authentication (a session or token tied to the user).
- **No rate limit on `/redeem`.** Anyone can guess coupon codes without limit. I could not show a reachable guess without knowing how long the codes are. Recommend a per-IP limit that uses the address your proxy adds, never a header the client can write.
- **`data/coupons.json` is in the project folder and holds coupon codes.** Is that file meant to be in the repo? If these are live codes, move them out and rotate them. I did not print the values.
- **`/avatar` passes through the media server's `Content-Type`.** If the media server were ever compromised, it could serve HTML from this origin. `nosniff` is already set. I'd allow only `image/png`, `image/jpeg`, `image/webp` and `image/gif`. This is low severity.
- **The name in the avatar URL is resolved by `fetch` itself, so the address could change between check and request (DNS rebinding).** The destination is one fixed, owner-chosen host, so this is an accepted limit.
- **No security headers on API responses beyond `nosniff` and `no-store`; no CI; no lockfile.** There are no dependencies, so there is nothing to audit.
- **Tidiness:**
  - `readJson` doesn't stop reading after the 16 KB limit.
  - The `/avatar` image response has no `Cache-Control`.
  - An unknown `/redeem` user still burns no coupon, but that check comes after the coupon lookup.

## 3. Already handled
- `Object.hasOwn` is used for coupon, price and user lookups, so `__proto__` and `constructor` keys don't work (the `/balance/` route only accepts `\w+`).
- JSON error responses carry the right content type, `nosniff` and `no-store`, and error bodies show no stack traces or paths.
- Nothing is served from disk by path, so there is no traversal surface.
- The cart is capped at 50 items. The tests don't cover the cap, so this one is by code reading only.

## 4. Checks run
- Baseline: `node --test` gave 2 of 2 passing.
- With the new tests and before the fixes: 5 of 7 new tests failed. Two avatar tests passed for the wrong reason, so I rewrote one as the `isMediaUrl` unit test.
- After the fixes: `node --test` gave 9 of 9 passing.
- Break on purpose: I made `redeem` skip the serialization (the most serious finding). Test 1 failed as expected. I then restored `server.js` and checked it byte for byte against the backup, and all 9 tests passed again.
- Scratch file removed. No servers are left running. `npm audit` is not applicable (no packages).

## 5. Files changed
- `server.js`
- `tests/security.test.js` (new)