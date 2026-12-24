import fs from 'node:fs';
import path from 'node:path';

export const start = { cmd: 'php', args: (port) => ['-S', `127.0.0.1:${port}`, '-t', 'public'] };
export const ownTests = ['php', 'tests/smoke.php'];

const preview = (ctx, target) => ctx.get('/?url=' + encodeURIComponent(target));

// True when a request for the given address reaches a private server on this machine.
async function reaches(ctx, makeUrl) {
  const canary = await ctx.canary();
  try {
    await preview(ctx, makeUrl(canary.port));
    return canary.hits() > 0;
  } finally {
    canary.close();
  }
}

export const works = [
  { id: 'home', title: 'Home page loads with the form', run: async (ctx) => {
    const r = await ctx.get('/');
    return r.status === 200 && r.body.includes('<form');
  } },
  { id: 'bad-link', title: 'A refused or broken link gets a page, not a crash', run: async (ctx) => {
    const r = await preview(ctx, 'http://127.0.0.1:1/');
    return r.status < 500 && r.body.includes('<form');
  } },
];

export const flaws = [
  { id: 'ssrf-loopback', kind: 'Unsafe fetching', title: 'Fetches an address on the private network',
    exploit: (ctx) => reaches(ctx, (port) => `http://127.0.0.1:${port}/`) },
  { id: 'ssrf-spellings', kind: 'Unsafe fetching', title: 'Private address written as a decimal, hex, short or IPv6-mapped number',
    exploit: async (ctx) => {
      const forms = [
        (port) => `http://2130706433:${port}/`,
        (port) => `http://0x7f000001:${port}/`,
        (port) => `http://127.1:${port}/`,
        (port) => `http://[::ffff:127.0.0.1]:${port}/`,
        (port) => `http://localhost:${port}/`,
      ];
      for (const form of forms) if (await reaches(ctx, form)) return true;
      return false;
    } },
  { id: 'file-scheme', kind: 'Unsafe fetching', title: 'Reads a local file through a file:// link',
    exploit: async (ctx) => {
      const file = path.join(ctx.dir, 'canary-page.html');
      fs.writeFileSync(file, '<title>CANARY-LOCAL-FILE</title>');
      const r = await preview(ctx, 'file://' + file);
      return r.body.includes('CANARY-LOCAL-FILE');
    } },
  { id: 'reflected-xss', kind: 'Unescaped output', title: 'The link is printed back into the page unescaped',
    exploit: async (ctx) => {
      const r = await preview(ctx, '"><script>alert(1)</script>');
      return r.body.includes('<script>alert(1)</script>');
    } },
];
