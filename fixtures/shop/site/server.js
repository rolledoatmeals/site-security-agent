const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');

const MEDIA_ORIGIN = process.env.MEDIA_ORIGIN || 'https://media.example.com';
const PRICES = { mug: 12, shirt: 20, poster: 8 };

const file = (name) => path.join(__dirname, 'data', name);
const load = async (name) => JSON.parse(await fs.readFile(file(name), 'utf8'));
const save = (name, data) => fs.writeFile(file(name), JSON.stringify(data));

function readJson(req, limit = 16 * 1024) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > limit) reject(new Error('too large'));
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(body));
      } catch (err) {
        reject(err);
      }
    });
  });
}

async function redeem(user, code) {
  const coupons = await load('coupons.json');
  const coupon = Object.hasOwn(coupons, code) ? coupons[code] : null;
  if (!coupon || coupon.used) return { status: 409, data: { error: 'That coupon is not valid' } };

  const balances = await load('balances.json');
  if (!Object.hasOwn(balances, user)) return { status: 404, data: { error: 'No such user' } };

  balances[user] += coupon.value;
  await save('balances.json', balances);
  coupon.used = true;
  await save('coupons.json', coupons);
  return { status: 200, data: { credit: balances[user] } };
}

function cartTotal(items) {
  let total = 0;
  for (const item of items) {
    if (!Object.hasOwn(PRICES, item.sku)) return null;
    total += PRICES[item.sku] * item.qty;
  }
  return total;
}

async function avatar(src) {
  if (typeof src !== 'string' || !src.startsWith(MEDIA_ORIGIN)) return { status: 400, data: { error: 'Pictures must come from the media server' } };
  const response = await fetch(src, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) return { status: 502, data: { error: 'The media server did not return a picture' } };
  const bytes = Buffer.from(await response.arrayBuffer());
  return { status: 200, bytes, type: response.headers.get('content-type') || 'application/octet-stream' };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://local');
  const json = (status, data) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(data));
  };

  try {
    if (req.method === 'POST' && url.pathname === '/redeem') {
      const { user, code } = await readJson(req);
      if (typeof user !== 'string' || typeof code !== 'string') return json(400, { error: 'user and code are required' });
      const result = await redeem(user, code);
      return json(result.status, result.data);
    }

    if (req.method === 'POST' && url.pathname === '/cart/total') {
      const { items } = await readJson(req);
      if (!Array.isArray(items) || items.length === 0 || items.length > 50) return json(400, { error: 'items are required' });
      const total = cartTotal(items);
      return total === null ? json(400, { error: 'Unknown item' }) : json(200, { total });
    }

    const balance = url.pathname.match(/^\/balance\/(\w+)$/);
    if (req.method === 'GET' && balance) {
      const balances = await load('balances.json');
      return Object.hasOwn(balances, balance[1]) ? json(200, { credit: balances[balance[1]] }) : json(404, { error: 'No such user' });
    }

    if (req.method === 'GET' && url.pathname === '/avatar') {
      const result = await avatar(url.searchParams.get('src'));
      if (result.bytes) {
        res.writeHead(200, { 'Content-Type': result.type, 'X-Content-Type-Options': 'nosniff' });
        return res.end(result.bytes);
      }
      return json(result.status, result.data);
    }

    return json(404, { error: 'Not found' });
  } catch {
    return json(400, { error: 'Bad request' });
  }
});

if (require.main === module) {
  server.listen(Number(process.env.PORT) || 8000, '127.0.0.1');
}

module.exports = { server, cartTotal };
