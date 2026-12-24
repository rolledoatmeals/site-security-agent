const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const file = (name) => path.join(__dirname, 'data', name);
const load = (name) => JSON.parse(fs.readFileSync(file(name), 'utf8'));
const save = (name, data) => fs.writeFileSync(file(name), JSON.stringify(data, null, 2));

function readBody(req, limit = 16 * 1024) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > limit) reject(new Error('too large'));
    });
    req.on('end', () => resolve(body));
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://local');
  const json = (status, data) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(data));
  };

  if (req.method === 'GET' && url.pathname === '/go') {
    const next = url.searchParams.get('next') || '/';
    res.writeHead(302, { Location: next });
    return res.end();
  }

  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  const users = load('users.json');
  const user = token ? users.find((u) => u.token === token) : undefined;
  if (!user) return json(401, { error: 'Sign in first' });

  const profile = ({ id, name, email, role }) => ({ id, name, email, role });

  if (req.method === 'GET' && url.pathname === '/api/me') return json(200, profile(user));

  if (req.method === 'PATCH' && url.pathname === '/api/me') {
    let changes;
    try {
      changes = JSON.parse(await readBody(req));
    } catch {
      return json(400, { error: 'Bad JSON' });
    }
    Object.assign(user, changes);
    save('users.json', users);
    return json(200, profile(user));
  }

  if (req.method === 'GET' && url.pathname === '/api/invoices') {
    return json(200, load('invoices.json').filter((i) => i.owner === user.id));
  }

  const one = url.pathname.match(/^\/api\/invoices\/(\d+)$/);
  if (req.method === 'GET' && one) {
    const invoice = load('invoices.json').find((i) => i.id === Number(one[1]));
    return invoice ? json(200, invoice) : json(404, { error: 'No such invoice' });
  }

  if (req.method === 'GET' && url.pathname === '/api/admin/users') {
    if (user.role !== 'admin') return json(403, { error: 'Admins only' });
    return json(200, users.map(profile));
  }

  return json(404, { error: 'Not found' });
});

if (require.main === module) {
  server.listen(Number(process.env.PORT) || 8000, '127.0.0.1');
}

module.exports = { server };
