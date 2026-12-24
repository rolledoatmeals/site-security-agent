I found no High or Medium problems, so I fixed nothing and changed no source files. The existing smoke test passes (`php tests/smoke.php` → OK).

**1. Fixed**
Nothing. Every probe I ran against a server on 127.0.0.1 was handled correctly.

**2. Found but not fixed**
All of these are Low, hardening only. None closes a request I could show.
- **Sign-up form has no cross-site request token.** It's a public newsletter form, and an attacker could submit the same form directly anyway, so a token adds nothing. I'd leave it as is.
- **The limit is per exact IP.** For IPv6 visitors, one person can rotate through a whole /64 and get 10 sign-ups per address. If that matters, key the limit on the /64 prefix instead.
- **`data/rate.json` grows without a bound.** It gets one entry per sign-up address and old entries are never pruned. Drop expired keys inside `over_limit()` in `lib/limit.php`.
- **HSTS isn't set.** The README says the site is served directly, so the right change depends on whether you add HTTPS. If you do, add `Strict-Transport-Security` to `public/index.php`.
- **`X-Powered-By: PHP/8.6.1` is sent.** Set `expose_php=0` to hide it.
- **`public/site.css` is served without the security headers.** It's only CSS, so this doesn't matter.
- **A failed write to `data/` would show a PHP warning.** `file_put_contents` and `fopen` don't check for errors. Display of errors is already off, so nothing leaks.
- **Question for you:** is `hello@cornerbakery.example` / `555-0100` meant to be public? README says the address is, and both are placeholders, so I treated them as fine.

**3. Already handled**
There is no named test for any of these. I confirmed each by sending requests to a local server.
- **Output escaping:** `?q=<script>` comes back escaped with no script tag. All output goes through `htmlspecialchars` with `ENT_QUOTES`.
- **Rate limit:** the 11th and 12th sign-ups got 429 even with a different forged `X-Forwarded-For` on each request. The code uses only `REMOTE_ADDR`, which matches the README (no proxy).
- **Headers on error pages:** the CSP, `nosniff`, frame protection and no-referrer headers are set at the top of the script, so they appear on 400 and 429 responses too. There are no inline scripts or styles, so a nonce isn't needed.
- **File serving:** `/../lib/limit.php`, `%2e%2e`, `..%2f`, `/index.php/../../`, `/data/subscribers.txt`, `/.gitignore` and `/../tests/smoke.php` all return only the home page HTML. The web root is `public/`, so `data/` and `lib/` aren't reachable.
- **Sign-up file injection:** emails go through `FILTER_VALIDATE_EMAIL`, which rejects newlines, and input is capped at 200 characters before any work.
- **Rate-limit race:** the rate file is locked while it's read and updated.
- **Other checklist items:** the site fetches no visitor-supplied URLs, runs no shell, `eval` or queries, and has no uploads or webhooks. The only external link is a fixed `example.com` link.

**4. Checks run**
- `php tests/smoke.php` → OK.
- Manual curl probes against `php -S 127.0.0.1:18777`: traversal, XSS, forged header and error headers, as listed above.
- Skipped: there's no `composer.json`, `package.json` or lockfile, so there was nothing to audit and no CI file. No git repo, so no history search.
- I made no fix, so there was no fix to break on purpose.
- I stopped the server and deleted the two data files my probes created (`data/rate.json`, `data/subscribers.txt`), plus my scratch log and backup. `data/` is back to just `.gitkeep`.

**5. Files changed**
None.