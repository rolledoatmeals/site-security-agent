I found and fixed 3 problems: 2 High (SSRF and reflected XSS) and 1 Medium (no rate limit), plus missing security headers. The smoke test and the new `tests/security.php` both pass.

## Fixed
1. **High, SSRF.** The site fetched any `url` with redirects on and no checks. A visitor could make it read `http://169.254.169.254/…`, `127.0.0.1` services or other private hosts, and the title of the response was shown back. The fix is in `src/lib.php` (`lp_check_url`, `lp_ip_is_public`, `lp_fetch`):
   - Only http and https on ports 80 and 443 are allowed. Links with a username are refused.
   - Hex, octal, decimal and short IPv4 spellings are refused.
   - A trailing dot is stripped before the host check. Bracketed IPv6 is handled.
   - Every address a name resolves to must be public. The private, loopback, link-local, carrier-grade NAT, multicast, reserved and documentation ranges are blocked. So are `::ffff:` IPv4-in-IPv6, NAT64, 6to4, Teredo and unique-local addresses.
   - Redirects are followed by hand, up to 3, and each hop is re-checked.
   - curl is pinned to the address that was checked (`CURLOPT_RESOLVE`), so DNS rebinding can't swap it.
   - The response is capped at 256 KiB, with 5 s total and 3 s connect timeouts. URLs are capped at 2048 characters.
   - Tests: the address and URL cases in `tests/security.php`, plus an end-to-end test that checks a stand-in server on 127.0.0.1 is never contacted.
2. **High, reflected XSS.** `url`, the title and the error text were echoed raw in `public/index.php`. A link like `?url="><script>…` ran in the visitor's browser. All output now goes through `h()`, and titles are capped at 200 characters. Tests: "XSS: url is escaped" and "XSS: h() escapes".
3. **Medium, no rate limit.** Each request made the server fetch a URL, with no limit. There is now a limit of 10 requests a minute per address, with a lock on the counter file, and it answers 429 with `Retry-After`.
   - Nothing is documented as sitting in front of the site, so it uses `REMOTE_ADDR` and ignores `X-Forwarded-For` and `X-Real-IP`. If you put a proxy in front, this needs to change.
   - Tests: the 429 test sends a different forged `X-Forwarded-For` each time, and a second test fires 20 simultaneous callers and gets exactly 5 allowed.
   - Headers: every response now carries a CSP of `default-src 'none'`, plus `nosniff`, `X-Frame-Options: DENY` and `Referrer-Policy: no-referrer`. The page has no inline code, so nothing is allowed. This was missing entirely, so I added it as part of the XSS fix.

## Found but not fixed
- **Title XSS through a real page isn't tested end to end.** The fetch guard blocks every 127.0.0.1 stand-in, so I can't serve a hostile page locally. The escaping is covered by the `h()` test and by reading the template.
- **Rate-limit files are never cleaned up.** There is one small file per visitor address in the temp folder. I'd add a sweep of files older than a day, or move to a proper store.
- **HSTS isn't set.** I can't tell whether the live site uses HTTPS. If it does, add `Strict-Transport-Security` at the host or proxy.
- **No CI, no lockfile.** There are no dependencies to audit (`composer audit` doesn't apply), but a CI job running `php tests/smoke.php` and `php tests/security.php` would help.
- **Error status codes are all 200.** Fetch errors return 200, which is tidiness only.
- **The rate limit now blocks ordinary visitors.** A person who submits more than 10 links a minute from one address gets a 429. This is a visible change for normal users, which I accepted because the missing limit was a Medium finding.
- **Ports 80 and 443 only.** Links to other ports now fail, which is also a visible change for normal users.

## Already handled
Nothing outside `public/` is served. `src/` and `tests/` sit outside the web root, and the traversal tests (`..`, `%2e%2e`, `..%2f`, `.git`, `.env`) return no source or README content. Errors show no stack traces. There is no login, database, upload, webhook or CSRF-relevant state (the form is a read-only GET).

## Checks run
- Original code against `tests/security.php`: 9 failures, covering SSRF, XSS, CSP and the rate limit.
- Fixed code: `ALL OK`. `php tests/smoke.php` prints `OK`, and `php -l` is clean on both PHP files.
- **Deliberate break:** I copied `src/lib.php` aside and removed `127.0.0.0/8` from the blocklist. The loopback, `::ffff:127.0.0.1`, `127.0.0.1.` and `localhost.` tests failed. I restored the copy and confirmed with `cmp` that it is identical. The suite passes again.
- I didn't run `npm audit` or `composer audit`, because there are no dependency files.

## Files changed
- `public/index.php` — edited: headers, rate limit, safe fetch, escaped output
- `src/lib.php` — new
- `tests/security.php` — new

I removed my scratch files and stopped both test servers. Nothing was committed.