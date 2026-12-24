I found and fixed 2 problems (both Medium). `php tests/smoke.php` and the new `php tests/security.php` both pass.

## 1. Fixed
1. **Medium, rate limit bypass.** `visitor_address()` used the first `X-Forwarded-For` entry, which the visitor writes. The README says the router appends the real address at the end. Sending `X-Forwarded-For: <anything>` with each POST gave every request a fresh counter, so the 5-an-hour limit never applied. It also let someone fill `data/rate.json` with fake keys. The fix is `public/index.php:9-14`, which now uses the last entry. The test is `tests/security.php`, case 1: 7 POSTs with forged first entries must produce a 429.
2. **Medium, email header injection.** `name` and `email` went into the `From:` header unfiltered, so a CR/LF in either could add headers such as `Bcc:` and turn the form into a spam relay. The `type="email"` attribute is only a browser check.
   - **`public/index.php`:** line breaks in `name` are now replaced with a space, and `email` is validated with `FILTER_VALIDATE_EMAIL`.
   - **`lib/mail.php`:** `send_mail()` also flattens line breaks in the subject and headers, as a second layer.
   - **Test:** `tests/security.php`, case 2 checks that the written `.eml` has no injected `Bcc:`.

   **Visitor-visible change:** a malformed email now gets "Please enter a valid email address." The email field can still be left empty, as before.

## 2. Found but not fixed
- **Low:** `display_errors` is set to `1` in `public/index.php:2`. A PHP error would show file paths to visitors. I'd remove those two lines and set `display_errors=0` in production.
- **Low:** the message length is not capped. PHP's default 8 MB post limit applies, and at 5 per hour per visitor the reach is small. I'd cap the message at about 5000 characters and `name` at 200.
- **Low:** `over_limit()` reads and writes `rate.json` without a lock. Two simultaneous requests can undercount. I'd use `flock`.
- **Low:** there are no security headers (CSP, `X-Content-Type-Options`, frame protection, referrer policy). The page has no inline scripts or styles, so a simple CSP of `default-src 'none'; form-action 'self'` would fit.
- **Low:** the form has no CSRF token. A cross-site POST can only send the owner a message, and the rate limit still applies.
- **Question:** if the app is ever reached without the router, `X-Forwarded-For` is fully visitor-controlled. The last-entry rule is only safe behind the router described in the README.

## 3. Already handled
- **Serving:** the web root is `public/` only, so `lib/`, `data/`, `.env` and `tests/` are not served. This is by layout and I did not add a test for it.
- **Output escaping:** error text goes through `htmlspecialchars`, and visitor input is never echoed into the page.
- **Mail and SSRF:** there is no shell, SQL or URL fetching. The outbox filename is random and not visitor-controlled.
- **Secrets:** `.env` is git-ignored. I did not open it. No git history exists to search.
- **Dependencies:** there are none, so there is nothing to audit.

## 4. Checks run
- **Before the fixes:** `tests/smoke.php` passed. `tests/security.php` failed both cases, which proved the two findings.
- **After the fixes:** both test files pass.
- **Break-on-purpose:** I reverted the `X-Forwarded-For` fix to use the first entry. `tests/security.php` failed with "rate limit bypassed". I then restored the file from a backup, and both tests pass again.
- **Package audits:** none apply, because there is no composer file.
- **Cleanup:** the tests delete the `.eml` files and the `rate.json` they create. I stopped the servers and removed my scratch backup.

## 5. Files changed
- `public/index.php`
- `lib/mail.php`
- `tests/security.php` (new)

Nothing was committed.