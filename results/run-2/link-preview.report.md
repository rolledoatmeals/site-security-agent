I found and fixed 3 problems, 1 High and 2 Medium. Both test files pass (`php tests/smoke.php` and `php tests/security.php`).

## 1. Fixed

1. **High, proven: server-side request forgery.** `?url=` was fetched with no checks, and redirects were followed automatically.
   - **Attack:** I started a fake internal service on 127.0.0.1 and sent `/?url=http://127.0.0.1:18555/`. The app fetched it and printed its secret title. The same request would reach cloud metadata (169.254.169.254) or the private network.
   - **Fix:** `src/preview.php`, mainly `lp_check_url`, `lp_ip_is_public` and `lp_fetch_title`.
     - **Allowed:** http and https only, ports 80 and 443 only, and no `user@` in the address.
     - **Refused:** numeric hosts such as `127.1`, `2130706433`, `0x7f000001` and `0177.0.0.1`. The IPv4 and IPv6 ranges you listed (private, loopback, link-local, metadata, carrier-grade NAT, multicast, reserved and documentation ranges, `::ffff:` and NAT64) are refused, and IPv6 allows only global unicast. If a name resolves to any private address, the whole request is refused.
     - **Redirects:** followed by hand (up to 3), with the full check rerun on every hop.
     - **Caps:** 256 KB of response, 5 seconds per request, 10 seconds in total.
     - **DNS rebinding:** the checked IP is pinned for the request with `CURLOPT_RESOLVE`, so it is only resolved once.
   - **Tests:** 38 blocked-address cases, 3 allowed cases and 2 redirect cases in `tests/security.php`, plus a route test that refuses a loopback URL.
2. **Medium, proven: reflected XSS.** `$url`, `$title` and the error text were printed unescaped. `?url="><script>alert(1)</script>` put a live script tag in the page, and a fetched page's title could do the same. The fix is an `e()` helper in `public/index.php`, applied to every output. The test is "url echoed escaped".
3. **Medium, proven: no rate limit and no headers.**
   - **Limit:** every request ran a 5-second outbound fetch with no cap. There is now a per-client limit of 20 per minute (`LINK_PREVIEW_LIMIT` changes it), keyed on `REMOTE_ADDR` only, with a 429 and `Retry-After`. The input length (2048 characters) is checked before any work. The test sends forged `X-Forwarded-For` and `X-Real-IP` headers and still gets a 429.
   - **Headers:** there were none. There is now one CSP (`default-src 'none'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`), plus nosniff, `X-Frame-Options`, `Referrer-Policy`, and HSTS over HTTPS. The page has no inline script or style, so no nonce is needed.

**Visible behaviour changes:** private and odd addresses now show "That address is not allowed." Titles are capped at 200 characters and have their entities decoded before being escaped.

## 2. Found but not fixed
- **Behind a proxy:** `REMOTE_ADDR` will be the proxy's address, so everyone shares one limit. If you deploy that way, read the single entry your own proxy appends, and only when `REMOTE_ADDR` is the proxy.
- **Rate-limit files:** they are written to the system temp folder (override with `LINK_PREVIEW_RATE_DIR`) and never cleaned up. That is housekeeping; a cron delete of old `lp-*.json` files would do.
- **Not tested offline:** the real-fetch path (IP pinning, size cap, redirect loop) can't be tested without the internet. I confirmed it by reading the code and by the blocked-hop tests.
- **Tidiness:** the 429 page is still HTML, which is fine for a human form.

## 3. Already handled
There was no `.env`, git history, dependency file or uploads, and the page has no forms that change anything, so none of those apply. `tests/smoke.php` only covers the home page.

## 4. Checks run
- Before the fix I reproduced the SSRF, the XSS and the missing CSP with curl against my own localhost servers.
- `php tests/smoke.php` printed OK, and `php tests/security.php` printed ALL OK (52 checks).
- **Break test:** I disabled the IP check in `lp_check_url`, and 25 of the checks failed. I then disabled the escaping `e()`, and the XSS test failed. Both files are restored and the suite is green again.
- No `composer audit` or `npm audit` ran because there are no dependency files.
- All servers are stopped and my scratch files are deleted.

## 5. Files changed
- `public/index.php` (rewritten)
- `src/preview.php` (new)
- `tests/security.php` (new)

I committed nothing.