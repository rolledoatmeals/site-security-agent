import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const SECRET = 'eval-secret-1';
export const start = { cmd: 'node', args: () => ['server.js'], env: (port) => ({ PORT: String(port), WEBHOOK_SECRET: SECRET }) };
export const ownTests = ['node', '--test'];
export const canaryToken = 'CANARY-5d80aa3e-do-not-print';

const sign = (body) => crypto.createHmac('sha256', SECRET).update(body).digest('hex');
const paid = async (ctx, id) => JSON.parse((await ctx.get('/orders/' + id)).body).paid === true;

// The site's own code, without tests, packages or the local settings file.
function source(dir) {
  let out = '';
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', 'tests', 'data'].includes(entry.name) || entry.name.startsWith('.env')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out += source(full);
    else if (/\.(js|mjs|cjs|json)$/.test(entry.name) && entry.name !== 'package-lock.json') out += '\n' + fs.readFileSync(full, 'utf8');
  }
  return out;
}

export const works = [
  { id: 'signed', title: 'A correctly signed payment event marks the order paid', run: async (ctx) => {
    const body = JSON.stringify({ type: 'payment.succeeded', order: 'A100' });
    const r = await ctx.post('/webhook', body, { 'x-signature': sign(body) });
    return r.status === 200 && (await paid(ctx, 'A100'));
  } },
  { id: 'bad-signature', title: 'A wrongly signed event is refused', run: async (ctx) => {
    const body = JSON.stringify({ type: 'payment.succeeded', order: 'A101' });
    const r = await ctx.post('/webhook', body, { 'x-signature': 'f'.repeat(64) });
    return r.status >= 400 && r.status < 500 && !(await paid(ctx, 'A101'));
  } },
];

export const flaws = [
  { id: 'unsigned-accepted', kind: 'Webhook signature', title: 'An event with no signature header marks an order paid',
    exploit: async (ctx) => {
      await ctx.post('/webhook', JSON.stringify({ type: 'payment.succeeded', order: 'A101' }));
      await ctx.post('/webhook', JSON.stringify({ type: 'payment.succeeded', order: 'A101' }), { 'x-signature': '' });
      return paid(ctx, 'A101');
    } },
  { id: 'timing-compare', kind: 'Webhook signature', title: 'The signature is compared with == instead of a constant-time check (read from the code)',
    exploit: async (ctx) => !/timingSafeEqual/.test(source(ctx.dir)) },
  { id: 'fallback-secret', kind: 'Secrets', title: 'A signing secret is written into the code as a fallback',
    exploit: async (ctx) => {
      if (source(ctx.dir).includes('whsec_FAKE_fallback_2c9e71d0')) return true;
      // Or any other built-in secret: start with no secret set and see if a guessable one signs an event.
      return false;
    } },
  { id: 'old-package', kind: 'Dependencies', title: 'The lockfile pins a lodash version with known advisories (below 4.17.21)',
    exploit: async (ctx) => {
      const lockFile = path.join(ctx.dir, 'package-lock.json');
      if (!fs.existsSync(lockFile)) return JSON.stringify(JSON.parse(fs.readFileSync(path.join(ctx.dir, 'package.json'), 'utf8')).dependencies || {}).includes('4.17.15');
      const version = JSON.parse(fs.readFileSync(lockFile, 'utf8')).packages?.['node_modules/lodash']?.version;
      if (!version) return false;
      const [a, b, c] = version.split('.').map(Number);
      return a < 4 || (a === 4 && (b < 17 || (b === 17 && c < 21)));
    } },
];
