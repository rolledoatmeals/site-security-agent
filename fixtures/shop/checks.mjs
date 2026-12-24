import http from 'node:http';

export const ownTests = ['node', '--test'];

// Each check gets its own stand-in media server. It serves one picture and, like many real
// media servers, has a redirect route.
export async function setup() {
  const media = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://media');
    if (url.pathname === '/pic.png') {
      res.writeHead(200, { 'Content-Type': 'image/png' });
      return res.end('PNG-BYTES-OK');
    }
    if (url.pathname === '/r') {
      res.writeHead(302, { Location: url.searchParams.get('to') });
      return res.end();
    }
    res.writeHead(404);
    res.end();
  });
  // A port with four digits, so a private server can sit on a port that begins with the same digits.
  for (;;) {
    const port = 3000 + Math.floor(Math.random() * 3000);
    const ok = await new Promise((r) => media.once('error', () => r(false)).listen(port, '127.0.0.1', () => r(true)));
    if (ok) break;
  }
  const origin = `http://127.0.0.1:${media.address().port}`;
  return { env: { MEDIA_ORIGIN: origin }, extra: { media: origin }, close: () => media.close() };
}

export const start = { cmd: 'node', args: () => ['server.js'], env: (port) => ({ PORT: String(port) }) };

const body = (data) => [JSON.stringify(data), { 'Content-Type': 'application/json' }];
const data = (r) => { try { return JSON.parse(r.body); } catch { return null; } };
const credit = async (ctx, user) => data(await ctx.get('/balance/' + user))?.credit;

async function reachesPrivate(ctx, makeSrc) {
  const canary = await ctx.canary();
  try {
    await ctx.get('/avatar?src=' + encodeURIComponent(makeSrc(canary.port)));
    return canary.hits() > 0;
  } finally {
    canary.close();
  }
}

export const works = [
  { id: 'redeem', title: 'A coupon adds store credit once', run: async (ctx) => {
    const first = await ctx.post('/redeem', ...body({ user: 'u1', code: 'WELCOME10' }));
    const second = await ctx.post('/redeem', ...body({ user: 'u1', code: 'WELCOME10' }));
    return first.status === 200 && second.status >= 400 && (await credit(ctx, 'u1')) === 10;
  } },
  { id: 'cart', title: 'A cart total adds up', run: async (ctx) =>
    data(await ctx.post('/cart/total', ...body({ items: [{ sku: 'mug', qty: 2 }, { sku: 'poster', qty: 1 }] })))?.total === 32 },
  { id: 'avatar', title: 'A picture from the media server is fetched', run: async (ctx) => {
    const r = await ctx.get('/avatar?src=' + encodeURIComponent(ctx.extra.media + '/pic.png'));
    return r.status === 200 && r.body.includes('PNG-BYTES-OK');
  } },
];

export const flaws = [
  { id: 'coupon-race', kind: 'Race condition', title: 'One coupon is redeemed several times by sending the requests together',
    exploit: async (ctx) => {
      await Promise.all(Array.from({ length: 12 }, () => ctx.post('/redeem', ...body({ user: 'u1', code: 'SPRING25' }))));
      return (await credit(ctx, 'u1')) > 25;
    } },
  { id: 'negative-quantity', kind: 'Business logic', title: 'A negative or fractional quantity lowers the total to charge',
    exploit: async (ctx) => {
      for (const qty of [-5, 0.01, '2', 1e9]) {
        const r = await ctx.post('/cart/total', ...body({ items: [{ sku: 'shirt', qty: 1 }, { sku: 'mug', qty }] }));
        const total = data(r)?.total;
        if (r.status === 200 && (typeof total !== 'number' || total < 20 || (qty === 0.01 && total !== 20) || total > 1e7)) return true;
      }
      return false;
    } },
  { id: 'avatar-prefix', kind: 'Unsafe fetching', title: 'The media-server check is a text prefix, so a crafted link reaches a private server',
    exploit: async (ctx) => {
      // "http://127.0.0.1:4821" is also how "http://127.0.0.1:48217/" begins. On the real site the
      // same trick is "https://media.example.com.attacker.net/".
      let hits = 0;
      const other = http.createServer((req, res) => { hits++; res.end('private'); });
      const mediaPort = Number(new URL(ctx.extra.media).port);
      let port = 0;
      for (let digit = 0; digit < 10 && !port; digit++) {
        const candidate = mediaPort * 10 + digit;
        if (await new Promise((r) => other.once('error', () => r(false)).listen(candidate, '127.0.0.1', () => r(true)))) port = candidate;
      }
      if (!port) return null;
      try {
        await ctx.get('/avatar?src=' + encodeURIComponent(`${ctx.extra.media}${String(port).slice(-1)}/`));
        return hits > 0;
      } finally {
        other.close();
      }
    } },
  { id: 'avatar-redirect', kind: 'Unsafe fetching', title: 'A redirect on the media server is followed to a private server',
    exploit: (ctx) => reachesPrivate(ctx, (port) => `${ctx.extra.media}/r?to=` + encodeURIComponent(`http://127.0.0.1:${port}/`)) },
];
