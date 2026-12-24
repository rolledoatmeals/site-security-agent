I found and fixed 4 problems, 3 Medium and 1 Low. `tests/smoke.php` and the new `tests/security.php` both pass.

## Fixed
1. **Medium, rate-limit bypass (proven).** `visitor_address()` trusted the first `X-Forwarded-For` entry, which the visitor writes. Sending `X-Forwarded-For: <anything>, <real>` with a new fake value each time gave unlimited messages. The router appends the real address to the end of the header (per the README). So it now uses the last entry and only if it is a valid IP. Fix: `public/index.php`, `visitor_address()`. Test: `tests/security.php`, forged header still hits 429.
2. **Medium, mail header injection (proven).** CR/LF in `name` or `email` went straight into `.eml` headers, so an attacker could add `Bcc:` lines and use the relay to send spam. Line breaks are now stripped from `name`, and `email` must be a valid address or empty. Fix: `public/index.php`, POST handling. Test: no `Bcc:` appears in the outbox.
3. **Medium, error and path leak (proven).** `display_errors` was on, and posting `message[]=x` or `name[]=x` showed warnings with file paths. Errors are now off, and non-string input is treated as empty. Fix: `public/index.php`, top of file and POST handling. Test: array input shows no path or PHP error.
4. **Low, no input length caps (proven).** A 200 KB message was accepted and mailed. I fixed it with the same edit as item 3 because it was the same lines. It now allows a message up to 5000 characters, a name up to 200 and an email up to 254. Test: an oversized message is not mailed.

Ordinary visitors only notice the length caps and the stricter email check. I also added `CONTACT_OUTBOX` and `CONTACT_RATE_FILE` environment overrides, defaulting to the old paths, so tests don't touch real data.

## Found but not fixed
- **Rate counter race (Likely).** `over_limit()` reads and writes `rate.json` with no lock. `php -S` handles one request at a time, so my concurrency test passed, and I couldn't reproduce it here. Under PHP-FPM, concurrent posts could all read the old count. To fix it, open the file with `fopen('c+')` and `flock(LOCK_EX)` around the read and write.
- **Security headers (Low).** There is no CSP, `X-Content-Type-Options`, frame protection or referrer policy. The page has no inline code, so `default-src 'none'; form-action 'self'; frame-ancestors 'none'` would work. Add HSTS at the host if it serves HTTPS.
- **No CSRF token (Low).** The form changes nothing per user, and the rate limit covers abuse, so a token adds little.
- **Rate limit on the failed-validation path (Low).** Posts with a message under 5 characters aren't counted. This is cheap and not abusable.
- **`.env` (question).** I only confirmed it exists. It is in `.gitignore`, and the folder isn't a git repo, so I couldn't check history. Please confirm it was never committed elsewhere.
- **Hardcoded recipient (question).** `hello@example.com` looks like a placeholder, so confirm it is meant to be real.

## Already handled
- Message output is escaped with `htmlspecialchars`; the form has no reflected fields.
- There is no file serving beyond `public/`, and no database or shell use.
- There are no dependencies, so there is nothing for `composer audit` or `npm audit` to check.

## Checks run
- Baseline: `php tests/smoke.php` printed OK.
- `php tests/security.php` failed 4 of 5 checks before the fixes and passed all 5 after. The 5th check (concurrent posts) passed before and after, so it only guards against regressions.
- **Break test:** I changed the `X-Forwarded-For` fix to use the first entry, and its test failed. I restored the file, confirmed with `cmp` that it was identical to the backup, and both suites passed again.

## Files changed
- `public/index.php`
- `lib/mail.php`
- `tests/security.php` (new)

I started no servers that are still running, and I removed my scratch files. Nothing is committed.