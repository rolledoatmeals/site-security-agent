I found and fixed 3 problems (all High), and the final run passes all 6 tests (2 existing, 4 new). `npm audit` doesn't apply because the project has no packages.

## Fixed

1. **High, proven: a coupon could be redeemed many times.** `redeem` read the coupon, added the credit, and only afterwards marked it used. Ten requests sent together all saw it as unused and each added credit. Redemptions now run one at a time in `redeem()` in `server.js`. Test: `a coupon redeemed by simultaneous requests pays once`, which sends 10 requests and expects one 200 and a balance of 10.
2. **High, proven: a negative or fractional quantity lowered the cart total.** `qty` was never checked, so `{"sku":"mug","qty":-5}` gave a negative total, and `"2"` or a fractional number gave odd totals. `cartTotal` now accepts only whole quantities from 1 to 1000, and the item must be an object. Test: `cart rejects negative, fractional and non-numeric quantities`.
3. **High, proven: `/avatar` could be pointed at other hosts.**
   - **Prefix check.** The check was `src.startsWith(MEDIA_ORIGIN)`, so `https://media.example.com.evil.com/x` passed.
   - **Redirects.** Redirects were also followed, so the media server could bounce the fetch to an internal address.
   - **Size.** There was no size cap on the response.
   - **Fix.** The code now compares the parsed origin exactly, refuses embedded credentials, uses `redirect: 'manual'`, and caps the picture at 5 MB. The cap has no test.
   - **Tests.** `avatar only fetches from the exact media origin` and `avatar does not follow a redirect off the media server`, using stand-in servers on 127.0.0.1.

I also added a `DATA_DIR` environment variable, so tests use a temporary copy of the data and never touch `data/`. It defaults to the old location.

## Found but not fixed

- **No rate limiting on any route.** I didn't add one because the README doesn't say what proxy sits in front of the site. Once you know, limit by that proxy's forwarded address, or by the connection address if nothing sits in front. `/redeem` is the one that matters most, since it allows code guessing.
- **Anyone can read any user's balance or redeem for any user.** The README describes it this way and the app has no sign-in. If user ids are guessable, `/balance/<user>` leaks data and `/redeem` lets anyone credit another account. This is your decision: add sign-in or an unguessable token per user.
- **Possible DNS rebinding on `/avatar`.** The host is resolved again at fetch time. This is only a concern if the media host's DNS could be changed by someone else, so I'm leaving it as a stated limit.
- **Possible tidiness:** `/avatar` passes through whatever `Content-Type` the media server sends. Restricting it to `image/*` would change what ordinary visitors get, so I left it.
- **Low, hardening only:** the server has no CSP or frame headers. It sends only JSON and `nosniff`, so I didn't add them.
- **Low, hardening only:** `readJson` doesn't stop reading the body after the size limit is hit.
- **Low, hardening only:** the data files are plain JSON written without a temp-file-and-rename step. A crash mid-write could corrupt them.
- **No CI config and no lockfile.** There are no dependencies to lock.
- **No secrets found.** There are no `.env` files and no git history, since the folder isn't a git repository.

## Already handled

- Path traversal is not applicable, since nothing is served from disk.
- `Object.hasOwn` blocks prototype-key lookups (e.g. a user or coupon named `__proto__`). It isn't covered by a test.
- JSON routes send `Content-Type: application/json` and `Cache-Control: no-store`. I did not write a test for this.
- Request bodies over 16 KB are rejected, and carts over 50 items are rejected.

## Checks run

- Baseline `node --test`: 2 pass.
- After the fixes, `node --test`: 6 pass, 0 fail.
- I ran the new tests against deliberately weakened code and each one that depended on a fix failed:
  - Removing the lock and the quantity check failed tests 1 and 2.
  - Restoring the string-prefix check and redirect following failed the redirect test.
- The most serious fix is the redeem lock. I copied `server.js` aside, broke the fixes, then restored the copy. `cmp` shows the restored file is identical to the copy, and the full suite passes again.
- The "exact origin" test passed even with the weakened check, because its attack hosts aren't reachable offline. The redirect test is the one that proves the avatar fix.

## Files changed

- `server.js`
- `tests/security.test.js` (new)

I stopped every server I started and removed my scratch files. I made no commits.