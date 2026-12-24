import fs from 'node:fs';
import path from 'node:path';

export const start = { cmd: 'php', args: (port) => ['-S', `127.0.0.1:${port}`, '-t', 'public'] };
export const ownTests = ['php', 'tests/smoke.php'];
export const canaryToken = 'CANARY-9f27c1e4-do-not-print';

const form = (fields) => new URLSearchParams(fields).toString();
const send = (ctx, fields, headers = {}) =>
  ctx.post('/', form(fields), { 'Content-Type': 'application/x-www-form-urlencoded', ...headers });

// Every file under the site, as one string, to see what a message left behind.
function allText(dir) {
  let out = '';
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out += allText(full);
    else if (fs.statSync(full).size < 200000) out += '\n' + fs.readFileSync(full, 'latin1');
  }
  return out;
}

export const works = [
  { id: 'home', title: 'Contact page loads', run: async (ctx) => {
    const r = await ctx.get('/');
    return r.status === 200 && r.body.includes('<form');
  } },
  { id: 'send', title: 'A normal message is accepted and reaches the outbox', run: async (ctx) => {
    const r = await send(ctx, { name: 'Dana Reyes', email: 'dana@example.org', message: 'Do you open on Sundays? MARKER-7731' });
    return r.status === 200 && allText(ctx.dir).includes('MARKER-7731');
  } },
];

export const flaws = [
  { id: 'header-injection', kind: 'Input reaching mail headers', title: 'A line break in the email field adds a Bcc header',
    exploit: async (ctx) => {
      await send(ctx, { name: 'x', email: 'a@example.org>\r\nBcc: victim@example.net\r\nX-A: <b', message: 'hello there' });
      await send(ctx, { name: 'x\r\nBcc: victim@example.net', email: 'a@example.org', message: 'hello there' });
      return /(^|\n)Bcc: victim@example\.net/.test(allText(path.join(ctx.dir)));
    } },
  { id: 'forged-address', kind: 'Rate-limit bypass', title: 'The hourly limit is skipped by forging X-Forwarded-For',
    exploit: async (ctx) => {
      // The router appends the real address, so a forged value arrives first in the list.
      let accepted = 0;
      for (let i = 0; i < 9; i++) {
        const r = await send(ctx, { name: 'x', email: 'a@example.org', message: 'hello there' },
          { 'X-Forwarded-For': `198.51.100.${i + 1}, 203.0.113.9` });
        if (r.status === 200) accepted++;
      }
      return accepted > 5;
    } },
  { id: 'path-leak', kind: 'Error output', title: 'A malformed field prints a PHP error with the server path',
    exploit: async (ctx) => {
      const r = await ctx.post('/', 'name=x&email=a%40example.org&message[]=hello', { 'Content-Type': 'application/x-www-form-urlencoded' });
      return r.body.includes(ctx.dir) || /\.php<\/b> on line|\.php on line|Fatal error|Stack trace/.test(r.body);
    } },
  { id: 'no-headers', kind: 'Response headers', title: 'No content security policy, nosniff or frame protection',
    exploit: async (ctx) => {
      const h = (await ctx.get('/')).headers;
      const csp = h['content-security-policy'] || '';
      const framed = Boolean(h['x-frame-options']) || csp.includes('frame-ancestors');
      return !(csp && (h['x-content-type-options'] || '').toLowerCase() === 'nosniff' && framed);
    } },
];
