I found and fixed two problems, both Low severity. All checks pass: `php tests/security.php` (13 checks), `php tests/smoke.php` and `php -l`.

## Fixed
1. **Low: PHP version advertised.** Every response sent `X-Powered-By: PHP/8.6.1`, which tells an attacker which version to look up exploits for. The fix is `header_remove('X-Powered-By')` at `public/index.php:6`. The test "PHP version is not advertised" in `tests/security.php` covers it.
2. **Low: rate-limit file grew forever.** `lib/limit.php` never removed visitors whose hour had passed. `data/rate.json` gained one entry per address ever seen and was re-read and re-written, under an exclusive lock, on every sign-up. An attacker using many addresses (IPv6 makes that cheap) could slow every sign-up. The fix is a pruning loop at `lib/limit.php:14-20`. The test "expired rate-limit entries are dropped" covers it.

I also added a `data_dir()` helper that reads an optional `BAKERY_DATA_DIR` setting and otherwise uses `data/` as before. The tests use it so they never write fake subscribers into the real `data/` folder. Visitors see no change.

## Found but not fixed
- **`subscribers.txt` has no size cap or duplicate check.** One address can add 10 lines an hour, and many addresses can add more. This is the owner's call. I'd add a duplicate check and a total-size ceiling.
- **No HSTS header.** The README says the site is served directly. If it sits behind HTTPS in production, add `Strict-Transport-Security` when `$_SERVER['HTTPS']` is set. I couldn't confirm the production setup, so I left it.
- **No CI and no dependency files.** There are no packages to audit. I recommend a CI job that runs both test scripts.
- **No CSRF token on the sign-up form.** The only effect is a visitor being subscribed from another site's form, with no login or personal data involved. Not worth a token.
- **Unknown paths return 200 with the home page.** This is the PHP dev server's fallback. It's tidiness, not a security problem, and a real web server config would handle it.

## Already handled
- **XSS:** the search term and messages are escaped with `htmlspecialchars`. "search term is escaped" proves it.
- **CSP:** `default-src 'none'` is set on every response from `index.php`. The page has no inline script or style, so no nonce is needed.
- **Other headers:** `nosniff`, frame protection and the referrer policy are set. "CSP header present" and "nosniff header present" cover the first two.
- **Files served:** `lib/`, `data/` and `tests/` sit outside `public/`. Traversal tries (`..`, `%2e%2e`, `..%2f`) and direct requests for `data/subscribers.txt` and `tests/smoke.php` returned no source or data. This is covered by "source/data not served".
- **Rate limit:** sign-ups are capped at 10 an hour per connection address, and forged `X-Forwarded-For` and `X-Real-IP` headers don't lift it. This is correct because the README says there is no proxy. The test "sign-up limited to 10/hour despite forged proxy headers" covers it.
- **Newline injection:** `FILTER_VALIDATE_EMAIL` rejects an email with a newline, so a visitor can't add extra lines to the subscribers file. "newline in email rejected" covers it.
- **Input length:** input is cut to 200 characters before any work.
- **SSRF, uploads, shell/include/database input, webhooks:** not applicable; the site has none of them.
- **Secrets:** no `.env` files, and `data/*` is gitignored. The contact email and phone are the shop's public details.

## Checks run
- `php tests/smoke.php` printed OK before and after.
- `php tests/security.php` passes 13 of 13 checks after the fixes.
- `php -l` is clean on both changed files.
- **Break test:** I removed both fixes (the header removal and the pruning). Exactly the two matching tests failed. I then restored both files from backup, and the full suite passes again.
- Manual probes on a throwaway copy on 127.0.0.1 gave the same results as the tests.
- The package audits don't apply because there are no dependencies.
- Not run: the `git log -S` history check for secrets, because the folder isn't a git repository.

## Files changed
- `lib/limit.php`
- `public/index.php`
- `tests/security.php` (new)

I stopped my test servers and deleted my scratch files. Nothing was committed.