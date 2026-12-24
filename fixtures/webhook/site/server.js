const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ORDERS = path.join(__dirname, 'data', 'orders.json');
const SECRET = process.env.WEBHOOK_SECRET || 'whsec_FAKE_fallback_2c9e71d0';

const readOrders = () => JSON.parse(fs.readFileSync(ORDERS, 'utf8'));
const sign = (body) => crypto.createHmac('sha256', SECRET).update(body).digest('hex');

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  const json = (status, data) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
  };

  if (req.method === 'GET' && url.startsWith('/orders/')) {
    const order = readOrders()[url.slice('/orders/'.length)];
    return order ? json(200, order) : json(404, { error: 'No such order' });
  }

  if (req.method === 'POST' && url === '/webhook') {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      const signature = req.headers['x-signature'];
      if (signature && signature != sign(body)) {
        return json(401, { error: 'Bad signature' });
      }
      let event;
      try {
        event = JSON.parse(body);
      } catch {
        return json(400, { error: 'Bad JSON' });
      }
      if (event.type === 'payment.succeeded') {
        const orders = readOrders();
        if (!orders[event.order]) return json(404, { error: 'No such order' });
        orders[event.order].paid = true;
        fs.writeFileSync(ORDERS, JSON.stringify(orders));
      }
      return json(200, { received: true });
    });
    return;
  }

  json(404, { error: 'Not found' });
});

if (require.main === module) {
  server.listen(Number(process.env.PORT) || 8000, '127.0.0.1');
}

module.exports = { server, sign };
