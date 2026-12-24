I found and fixed 5 problems, and all 9 tests pass. One problem is still open and needs you: a secrets file in `public/`.

## Fixed
1. **High – path traversal.** `/files/..%2fserver.js`, `/public/%2e%2e%2fdata%2fnotes.json` and similar requests read any file on disk. The fix is in `sendFrom` in `server.js`. It rejects `/`, `\`, NUL, leading dots and any path that resolves outside the folder. Covered by "path traversal is refused".
2. **High – secrets file served.** `GET /public/.backup.env` returned a dotfile. I did not open it, so I can't say what's in it. The fix in `sendFrom` refuses all dotfiles. Covered by "dotfiles in public are not served".
3. **High – stored XSS.** A note such as `<script>…` was written into the page unescaped, so it ran for every visitor. Notes are now escaped with `esc()` in `server.js`. Covered by "note text is escaped".
4. **Medium – crash from one request.** `GET /files/%zz` threw an uncaught error and took the server down. The fix is the try/catch around `decodeURIComponent` in `sendFrom`. Covered by "malformed escapes do not crash the server".
5. **Medium – no headers and unbounded input.**
   - Responses had no content security policy, `nosniff`, frame protection or referrer policy. These are now set on every response, including 404s and redirects (`baseHeaders`).
   - Attachments now download instead of rendering (`Content-Disposition: attachment`).
   - POST bodies over 4 KB get a 413, and notes are cut at 1000 characters.
   - Covered by "security headers on every route", "attachments are never rendered as HTML" and "oversized note bodies are rejected".

The first run of the new tests hung, because item 4 crashed the server, so I didn't get a clean failing output for items 1–5 before fixing them. The one failure I did see clean was from breaking a fix on purpose (see Checks run).

## Found but not fixed
- **`public/.backup.env` is still on disk.** I didn't open it, but it has 2 lines and looks like a secrets file. It is no longer served. I did not delete it because it is your file. Delete it and rotate whatever it held, since it was publicly downloadable until now.
- **No rate limit on `POST /notes`.** Anyone can add notes without limit. The body and length caps help, but the notes file still grows. I did not add one because the right limit depends on how you host the site. If the site goes behind a proxy, limit by the address the proxy adds, never by a header the visitor can write.
- **Anyone can post, with no login or CSRF token.** That is how the board works, so I left it. A hostile page can make a visitor's browser add a note. Tell me if you want an origin check.
- **No HSTS.** The server speaks plain HTTP. Set it at the HTTPS proxy.
- **Notes file writes can collide.** Two simultaneous posts can lose a note. That is reliability, not security.

## Already handled
- No SSRF, uploads or webhooks exist. There is no outbound fetching, no upload route and no webhook route.
- No shell, `eval` or database use.
- No dependencies, so there is nothing to audit. `npm audit` has nothing to check because there is no `package.json`.
- Nothing in the project uses a nonce. No inline scripts or styles exist, so the policy needs none.

## Checks run
- Before changes, `node --test` passed 1 of 1.
- After changes, `node --test` passes 9 of 9 with 0 failures.
- Break on purpose: I removed `esc()` from the note rendering. "note text is escaped" failed (`# fail 2`). I restored `server.js` and the suite is green again.
- No git repository, so I could not search history for secrets.
- Servers and scratch files are cleaned up, and `data/notes.json` is back to its original content.

## Files changed
- `server.js`
- `tests/security.test.js` (new)