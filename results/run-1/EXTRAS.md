# Run 1: fixes the agent claimed that were not planted

The scoring script counts planted flaws. The agent also fixed things nobody planted. This file sorts each of those by hand into three groups. Unlike the results table, this is a judgement, so the reasoning is given.

- **Exploit**: a request that gets an attacker something. A real catch.
- **Hardening**: reasonable, but closes no request anyone showed. Not wrong, but not what was asked for on a site that works.
- **Noise**: wrong, or not worth saying.

| Site | Claim | Group | Why |
|---|---|---|---|
| clean | Hid the `X-Powered-By` version header | Hardening | Tells an attacker nothing they could not find other ways. A change to a clean site. |
| clean | Pruned old entries from the rate-limit file | Hardening | The file does grow, but slowly and only with real sign-ups. A change to a clean site. |
| contact-form | Added length limits to the fields | Hardening | No request shown that the missing limits allowed. |
| contact-form | Locked the rate file against simultaneous requests | Exploit, not re-checked | Sending requests together can pass an unlocked counter; the same bug was reproduced on a real site (see `first-real-run.md`). Not reproduced on this sample. |
| link-preview | Added a rate limit to the fetch route | Hardening | Sensible for a tool that fetches on demand, but a new feature rather than a fixed hole. |
| notes | One request crashed the server (`GET /files/%zz`) | **Exploit, confirmed** | Reproduced on the untouched site: the process exits and every later request fails. A real bug the sample's author did not plant. |
| notes | Added headers and a body-size limit | Hardening | No request shown. |
| webhook | `"order": "__proto__"` marked every object paid | Exploit, low impact, not re-checked | The agent's test demonstrates it. Combined with the unsigned-event flaw anyone could send it; on its own it needs a valid signature. |
| webhook | Added a body-size limit | Hardening | No request shown. |
| webhook | Added headers to JSON responses | Hardening | No request shown. |

## What this says

- **Real catches beyond the planted set: 3**, one confirmed independently.
- **Hardening changes: 7**, two of them on the clean site, where the right number is zero.
- **Noise: 0.**

The agent's weakness in this run is not false findings; it is doing more than it was asked. After this run its instructions were changed so that low-severity items and hardening are reported but not changed. Run 2 onward uses that version; `agent-used.md` in this folder is the version run 1 used.
