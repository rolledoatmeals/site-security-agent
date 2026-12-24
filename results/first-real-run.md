# First real run

The agent's report from its first run on a real project: a PHP site with a public tool that fetches and audits any web address a visitor types in. Private details (paths, account names, one finding about the repository's history) are removed; nothing else is changed in substance.

Starting state: 92 tests passing, both package audits clean. Ending state: 106 tests and 258 assertions passing, audits clean. Nothing was committed, pushed or deployed by the agent.

## Fixed

1. **DNS rebinding in the fetcher.** The host name was looked up once for the safety check and again by the HTTP client, so a hostile name could answer "public" the first time and a private or cloud-metadata address the second. The checked address is now the one the request connects to, on every redirect hop. Side effect: one address per host is tried, with no fallback to a second DNS record.
2. **No protocol restriction on the HTTP client.** Only a scheme check in application code stood between a visitor and `file://` or `gopher://`. The client is now limited to http and https.
3. **Rate limit skipped by simultaneous requests.** The count file was read and written with no lock. Reproduced: 40 requests at once against a limit of 10 let 40, 40 and 34 through in three rounds. With a lock around the read and write, exactly 10 pass each time.
4. **Rate limit skipped by rotating IPv6 addresses.** Each address had its own count, and one IPv6 customer owns a whole /64. IPv6 visitors are now counted by /64.
5. **One request could hold a server worker for minutes.** A page listing slow files triggered about 50 fetches, each with its own timeout and redirects. A whole audit now gets 25 seconds. Visible change: an audit that runs out of time answers with a clear "took too long" error instead of a report built from checks that never ran.
6. **File paths leaked through warnings, and a hostile page could crash the engine.** Query parameters sent as lists printed a PHP warning with the server path. A page of 370,000 unclosed `<script>` tags made a regular expression return null and threw an uncaught error. Errors are now logged, not displayed; list parameters get a 400; a failure inside an audit answers 500 with no details.
7. **Two IPv6 ranges passed the address filter.** Local-use NAT64 (`64:ff9b:1::/48`, which can carry a private IPv4 address) and old site-local (`fec0::/10`) were treated as public.

Each fix has a test. Three fixes were broken on purpose to confirm their tests fail, then restored and compared byte for byte.

## Found but not fixed

- **CI actions pinned by tag, not commit.** Low risk here: the workflow token is read-only and uses no secrets.
- **Rate limit storage is per server and temporary.** With more than one server the real limit multiplies. A shared store would fix it; that is an infrastructure decision.
- **If the site is ever put behind another proxy**, the address the limiter trusts becomes the proxy's and all visitors share one count.
- **The deploy script ships the working folder, not the last commit**, so uncommitted files reach the host. None are under the public folder.
- **The production web server was not tested**, only the local one. The served-file rules were read, not exercised.
- **A second codebase shares this fetch logic** and was out of scope. It likely has the same rebinding gap and no total time limit.

## Already handled

Address filter and odd spellings (32 cases); redirects re-checked per hop; forged forwarded headers; input length caps; one content security policy on every route; a fresh nonce on every inline script and style; path traversal and source files not served; escaping of text taken from audited sites; no secrets in the tree or its history; read-only workflow permissions.

## What was checked afterwards, outside the agent

The agent's tests are offline, and fix 1 changed how every request connects. So after the run, real audits of five public sites were run through the changed code. All worked. The second codebase's own 32 tests were also run against the changed engine and passed.
