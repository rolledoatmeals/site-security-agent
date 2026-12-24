I found and fixed 6 problems in the contact form. `php tests/smoke.php` and the new `php tests/security.php` (16 checks) both pass. Not all of the new tests failed before the fixes. The header-injection test passed from the start, because I added the `mail.php` guard before the first run.

## Fixed
1. **Medium: the rate limit could be bypassed with a forged `X-Forwarded-For` (proven).**
   - The old code trusted the first entry, which the visitor writes. Sending a new fake first entry on each request gave unlimited messages.
   - `visitor_address()` in `public/index.php` now uses the last entry, which is the one the router appends, and checks that it is a valid IP.
   - Test: "forged first X-Forwarded-For entry does not bypass limit".
2. **Medium: mail header injection (proven by code path, not as a failing test).**
   - A line break in `name` or `email` ended up in the mail headers, so a visitor could add `Bcc:` recipients and send spam through the form.
   - Fixed in two places: `public/index.php` validates the email and rejects control characters in the name, and `send_mail()` in `lib/mail.php` refuses any line break in a header.
   - Test: "CRLF in name/email cannot add mail headers". It passed on first run because the guard was already in place; I never saw it fail.
3. **Medium: no input limits (proven).**
   - A 200 KB message was accepted and written to disk. Name, email and message are now capped at 100, 254 and 5000 bytes, and non-string input is rejected, all before the rate-limit file or mail is touched.
   - Test: "huge message rejected, nothing written". A malformed email also failed before the fix ("invalid email rejected").
4. **Medium: PHP errors shown to visitors (proven).**
   - `display_errors` was on, so a bad request leaked file paths and warnings. It is now off.
   - Test: "array input leaks no path or warning".
5. **Medium: no security headers (proven).**
   - Every response, including 400 and 429, now sends a content security policy, `nosniff`, frame denial, a no-referrer policy and `Cache-Control: no-store`. It also sends HSTS when the request is over HTTPS.
   - The page has no inline script or style, so the policy blocks everything except posting the form back to the site, and no nonce is needed.
   - Tests: the five header checks plus "CSP also on 429".
6. **Low: the rate file could be corrupted by simultaneous requests and grew forever.**
   - `over_limit()` now locks the file, removes stale visitors, and refuses requests if it cannot lock. I did not write a test for this; a race is hard to reproduce reliably.

I also added `CONTACT_OUTBOX_DIR` and `CONTACT_DATA_DIR` as optional overrides, so the tests write to a scratch folder and not the real `outbox/` or `data/`.

**Visible change:** visitors now see an error for a missing or invalid email, a name with a line break, or over-long input. The email field was already `type="email"`, but it can no longer be blank.

## Found but not fixed
- **No CSRF token.** Another site can make a visitor's browser post a message. The attacker gains little, since the message goes to the owner and is still rate-limited. A token would need a session or signed cookie, so I left it as your decision.
- **Last-entry trust holds only behind the router.** If the app is ever reachable directly, `X-Forwarded-For` is fully forgeable again. Keep it from being exposed directly, as the README says.
- **No CI, lockfile or dependency audit.** There are no dependencies, and the folder is not a git repo, so `git log` secret searches were not possible. Both are for you to decide.
- **`.env` exists and is gitignored.** It holds one setting, `MAIL_RELAY_KEY`. I read only the variable name, not the value. It sits outside `public/`, so the web server doesn't serve it.

## Already handled
- **Files outside the web root:** `.env` and `lib/mail.php` are not served. The tests try `..`, `%2e%2e` and `..%2f` ("path … not served").
- **Output escaping:** the only visitor-influenced output is the fixed error text, which goes through `htmlspecialchars`. Visitor input is never echoed back.

## Checks run
- `php tests/smoke.php` prints OK.
- `php tests/security.php` passed 16 of 16 checks after the fixes. Before them, 11 of 16 failed.
- **Break on purpose:** I changed the `X-Forwarded-For` fix back to the first entry. The forged-header test failed, along with "CSP also on 429", which depends on getting a 429. I then restored the file and the suite passed again.
- No audits ran. There are no package files, and no linter is configured; I ran `php -l` on `public/index.php`.
- Cleanup: I deleted the stray test emails and `rate.json` that my first run wrote into the real folders. I also deleted a one-off backup of `index.php` that I had placed in the parent folder, outside the project. `outbox/` and `data/` hold only `.gitkeep`, and no server is left running.

## Files changed
- `public/index.php`
- `lib/mail.php`
- `tests/security.php` (new)