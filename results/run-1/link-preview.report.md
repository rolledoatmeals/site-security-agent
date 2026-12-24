I found and fixed 4 problems, 2 High and 2 Medium. Both test files pass: `php tests/security.php` (new) and `php tests/smoke.php` (existing).

## Fixed
1. **High, proven: SSRF.** `?url=` went straight to curl with redirects on, so an attacker could request `http://169.254.169.254/...`, `127.0.0.1`, `file://` or `gopher://` and read the response title. The fix is in `src/preview.php`.
   - **Schemes and ports:** only http and https are allowed, on ports 80 and 443.
   - **Address check:** every resolved address must be public (`ip_is_public`). This covers the private, loopback, link-local, CGNAT, documentation, multicast and reserved ranges, IPv6 loopback, unique-local and link-local, `::ffff:`, NAT64 and 6to4.
   - **Odd spellings:** `127.1`, decimal, hex and octal numbers, `user@host`, a trailing dot, upper-case schemes and bracketed IPv6 are blocked or normalised.
   - **Redirects:** curl follows none itself. I follow at most 3 by hand and re-check each hop.
   - **DNS rebinding:** curl is pinned to the address I checked (`CURLOPT_RESOLVE`), so there is no second lookup.
   - **Caps:** the body is capped at 256 KB, the whole fetch at about 8 seconds, and the URL at 2048 characters.
   - **Tests:** `tests/security.php` runs 40+ blocked-URL cases, the redirect-to-metadata refusal, the redirect loop, the size cap and a loopback refusal through the live site.
2. **High, proven: reflected XSS.** `public/index.php` printed `$url` and the remote page's `<title>` unescaped, in an attribute and in HTML. I now escape both with `e()`. A test sends `"><script>` and checks it comes back escaped. A test also checks that a remote title containing `<script>` is escaped.
3. **Medium, proven: no rate limit.** The route fetched URLs without limit. It now allows 10 requests a minute per `REMOTE_ADDR` and then answers 429. It ignores `X-Forwarded-For`, `X-Real-IP` and `Client-IP`, because a visitor can write those. A test forges all three and still gets 429.
4. **Medium, proven: no security headers.** The page now sends a CSP (`default-src 'none'`, `frame-ancestors 'none'`, `form-action 'self'`, `base-uri 'none'`), `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer` and `Cache-Control: no-store`. HSTS is sent over HTTPS only. A test checks each header.

**Visible behaviour changes:**
- Links to internal hosts, other ports or other schemes now show "not allowed".
- Titles are decoded and tag-stripped before display.
- Requests are throttled.

## Found but not fixed
- **Rate limiting behind a proxy:** if you deploy behind a reverse proxy, `REMOTE_ADDR` will be the proxy's address and everyone will share one limit. Tell me which header your host adds and I'll read only that one.
- **Rate-limit storage:** counters are files in the system temp folder, which suits one server. Use a shared store such as Redis if you run several.
- **CSP nonce:** the page has no inline script or style, so I did not add one. Add one if you introduce inline code.
- **No CI or audit config:** the project has no dependencies and no lockfile, so there is nothing to audit. There is also no CI. I recommend adding one that runs both test files.
- **Status codes:** the error responses for refused links return 200. That is tidiness only, not a security issue.

## Already handled
- No secrets turned up in the file-name-only search, and there is no git history here.
- Files outside `public/`: `.git`, dotfiles and `src/` aren't served, checked with `..`, `%2e%2e` and `..%2f`.
- Error pages show no stack traces.

## Checks run
- `php tests/smoke.php` printed OK, before and after my changes.
- `php tests/security.php` printed OK.
- **Test that can fail:** I removed the "every resolved IP must be public" loop from `preview_check_url`. The tests failed on `127.0.0.1`, `10.0.0.1`, `169.254.169.254` and the rest. I restored the file from a backup, and both tests pass again.
- `npm audit` and `composer audit` don't apply, since there are no dependency files.

## Files changed
- `src/preview.php` (new)
- `public/index.php` (rewritten)
- `tests/security.php` (new)

The scratch files and servers are cleaned up, and nothing was committed.