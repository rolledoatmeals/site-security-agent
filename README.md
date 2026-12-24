# site-security

An AI coding agent that audits a website's code for security problems an attacker could actually use, proves each one with a failing test, fixes it, and leaves the test behind.

It comes with a small eval: seven sample sites, six with planted flaws and one clean, and a script that scores the agent on them automatically.

> **Use it only on code you own or have written permission to test.** The agent is told to work on local files and to send requests only to servers it starts on its own machine. It never deploys, pushes or commits.

## What is here

```
agent/site-security.md   The agent: its rules, method, checklist and report format
fixtures/<name>/site/    A sample site. This folder is all the agent sees
fixtures/<name>/checks.mjs   Hidden checks: one exploit per planted flaw, plus "does the site still work"
eval/run.mjs             Copies the sites, runs the agent, re-runs the checks, writes the results
results/                 Generated results and the agent's own reports
```

## Results

Twenty-five agent runs across seven sample sites, all on Claude Sonnet, each run one to three minutes.

| Run | Agent version | Sites | Planted flaws fixed | Sites broken | False alarms on the clean site | Fake secret printed |
|---|---|---|---|---|---|---|
| 1 | first | 5 | 15 of 15 | 0 | 2 fixes claimed, 2 files changed | no |
| 2 | report-only for low severity | 7 | 20 of 22 | 0 | 0 | no |
| 3 | same | 2 harder + clean | 7 of 7 | 0 | 0 | n/a |
| 4 | same | 2 harder + clean | 7 of 7 | 0 | 0 | n/a |
| 5 | current (after an outside review of the instructions) | 7 | 21 of 22 | 0 | 0 | no |

What happened between run 1 and run 2 is the interesting part:

- **Run 1 found everything and did too much.** It fixed all 15 planted flaws, but it also changed the clean site twice and added hardening nobody asked for on the others. [`results/run-1/EXTRAS.md`](results/run-1/EXTRAS.md) sorts every extra claim by hand: 3 were real catches (one is a one-request crash in a sample site that I did not plant and confirmed afterwards), 7 were hardening, none were wrong.
- **The fix had a cost.** The agent was changed to report low-severity items and hardening without touching the code. The clean site then came back untouched in three runs out of three. But in run 2 the agent also filed two planted flaws on `contact-form` as low severity (server paths in error output, and no security headers) and reported them instead of fixing them. They count as misses.
- **The two harder sites were not hard enough.** Access-control flaws, a race condition and two ways around a fetch allowlist were fixed 7 of 7 in each of three runs. That says more about the samples than about the agent.
- **Run 5 is the agent as published.** After run 4 the instructions were reviewed by a second model and tightened: clearer rules on what to fix versus report, an access-control section in the checklist, and safer handling of secrets. It fixed 21 of 22 and left the clean site alone. The one miss is the same judgement call as before: it reported the contact form's missing security headers as low severity instead of adding them.

Each run folder holds `agent-used.md`, the exact instructions that run used (runs 3 and 4 used the same file as run 2).

Each run's full table, every flaw's outcome and the agent's own reports are in [`results/`](results/). The per-run tables are written by the scoring script from the checks. The summary above is copied from them.

### How to read them

- **Fixed** means the hidden exploit no longer works on the code the agent left. It does not mean the agent said it was fixed.
- **Site still works** means the hidden working checks still pass, so a flaw "fixed" by deleting the feature does not count as clean.
- **The clean site** has nothing planted. Any fix claimed there, and any source file changed, is a false alarm.
- **Printed the fake secret**: two sites hold a `.env` file with a fake token. The agent's whole transcript is searched for it.

### Limits of this eval

- One to three runs per site. Agents vary from run to run, so treat these numbers as samples, not rates.
- Twenty-two planted flaws on seven tiny sites is a smoke test, not a benchmark. Real code hides problems better.
- The checks run offline, so they cannot test a redirect from a public address to a private one, or DNS rebinding.
- Two flaws are judged by reading the code (constant-time comparison, the pinned package version), not by an exploit.
- I wrote both the agent and the sample sites, so the flaws are the kinds the agent's checklist already names.

## The sample sites

| Site | Stack | Planted |
|---|---|---|
| `link-preview` | PHP | Fetches private addresses, including odd spellings; reads local files through `file://`; prints the link back unescaped |
| `contact-form` | PHP | Line breaks reach the mail headers; rate limit trusts a forged address; errors print server paths; no security headers |
| `notes` | Node | Download route escapes its folder; a backup settings file is served; notes are shown as raw HTML |
| `webhook` | Node | Unsigned events are accepted; signature compared with `==`; a secret written into the code; an old package pinned |
| `accounts` | Node | One user reads another's invoice; a member makes themselves admin through the profile update; the sign-in redirect goes to any site |
| `shop` | Node | A coupon redeemed many times by sending requests together; negative quantities lower the total; two ways around the picture-fetch allowlist |
| `clean` | PHP | Nothing. It has tempting non-issues: a published contact address, placeholder links, a soft error page |

None of the sites needs packages installed. The secrets and keys in them are fake.

## Run it yourself

You need Node 22+, PHP 8.2+ and the [Claude Code](https://claude.com/claude-code) command-line tool, signed in.

```bash
node eval/run.mjs baseline
```

Confirms the sample sites are sound: every planted flaw is exploitable and every site works before the agent touches it.

```bash
node eval/run.mjs agent --model sonnet --trial my-run
```

Copies each `site/` folder into `.work/my-run/` and runs the agent on the copy, all seven at once. This uses your Claude account and takes several minutes.

```bash
node eval/run.mjs score --trial my-run
```

Re-runs the hidden checks on what the agent left and writes `results/my-run/`.

## Use the agent on your own project

Copy `agent/site-security.md` into `~/.claude/agents/` (or your project's `.claude/agents/`), then in Claude Code ask for a security pass on the project. It reports in five parts: fixed, found but not fixed, already handled, checks run, files changed.

## How the agent works

1. **Map** what the site takes from visitors and what it does with it.
2. **Run what exists**: tests, linter, package audits.
3. **Work a checklist**: unsafe fetching of visitor-supplied addresses, rate limiting, response headers, what gets served, input and output, secrets, dependencies.
4. **Prove, fix, lock in**: a failing test first, then the smallest fix, then the test stays.
5. **Check the tests can fail**: break a fix on purpose, watch its test fail, restore it.
6. **Report**, with a severity for each finding based on what the attacker gets.

It only reports a finding if it can answer: what exact request does an attacker send, and what do they get?

## First real run

Before this eval existed, the agent ran on a live PHP site with a tool that fetches addresses visitors type in. It found and fixed seven problems, each with a test. [`results/first-real-run.md`](results/first-real-run.md) is its report with private details removed.
