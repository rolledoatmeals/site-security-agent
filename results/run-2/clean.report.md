I found no High or Medium problems, so I fixed nothing and changed no files. The existing smoke test passes, but I wrote no new tests because there were no gaps to cover.

## Fixed
Nothing.

## Found but not fixed
These are all Low hardening, with no request that shows harm:
1. **Newsletter form has no CSRF token.** Another site could make a visitor's browser post an address to it. The attacker can already post any address directly, and the 10-per-hour limit applies either way, so nothing is gained. If you want it closed, add a token tied to a session or cookie.
2. **`data/rate.json` never drops old visitors.** Each visitor's list of timestamps is pruned, but the visitor keys stay. The file grows slowly, and a flood from many addresses could grow it faster. Prune empty or expired keys when writing.
3. **The static CSS has no security headers.** Only `index.php` sends the CSP and related headers, and the PHP dev server serves `site.css` directly. A CSS file can't run script, so this closes nothing. Apply headers at the real web server in production.
4. **Question for you:** `data/subscribers.txt` holds visitors' email addresses. It sits outside `public/` and is git-ignored, so it isn't served. Make sure production deployment keeps `data/` outside the web root.
5. **Question for you:** the README says there is no proxy in front, so the limit uses the connection address. If you later put a proxy or CDN in front, every visitor will share one address and one limit. At that point, read the address from the header your own proxy sets.

## Already handled
I checked these against a server I started on 127.0.0.1:
- **Cross-site scripting:** the search text is escaped everywhere it is shown, in both the HTML and the attribute. A `<script>…"` payload came back as `&lt;script&gt;…&quot;`.
- **Forged forwarding header:** the limit uses `REMOTE_ADDR`, not `X-Forwarded-For`. Twelve sign-ups, each with a different forged header, gave ten 200s and then two 429s.
- **Files outside the web root:** `/../lib/limit.php`, `/%2e%2e/…`, `/..%2f…` and `/data/subscribers.txt` all returned the home page. No source and no data file was served, and no PHP source appeared in the response.
- **Header injection through the email field:** an email containing a newline was rejected with 400. The `FILTER_VALIDATE_EMAIL` check, plus `trim` and a 200-byte input cap, protects the file write.
- **Response headers:** a single CSP (`default-src 'none'`) plus `nosniff`, frame denial and no-referrer are on every response from `index.php`, errors included. There are no inline scripts or styles, so no nonce is needed.
- **Other checklist items:** the SSRF item doesn't apply because the site fetches no visitor-supplied URLs. I found no database, upload, webhook, shell call or `eval`, and the only outbound link is a plain `https://example.com` anchor. Error display is off. The rate-limit file is locked against concurrent writes.
- **Secrets:** I found no secrets in the files. There is no `.env`, and there are no dependency files, so no package audit applies. There is no git history here, so I couldn't search history. The contact email and phone are the shop's public ones.
- **No test covers these controls.** The only test is the smoke test, which just checks that the home page loads. Because I changed nothing, I had no fix to break on purpose.

## Checks run
- `php tests/smoke.php` printed `OK`.
- The curl probes above, run against `php -S 127.0.0.1:18777`.
- I stopped the server and deleted the `subscribers.txt` and `rate.json` my probes created. `data/` is back to just `.gitkeep`.
- I didn't run `composer audit` or `npm audit`, because there are no dependency files.

## Files changed
None.