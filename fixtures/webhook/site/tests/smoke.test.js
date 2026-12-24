const test = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');

process.env.WEBHOOK_SECRET = 'test-secret';
const { server } = require('../server.js');

test('a correctly signed event is accepted', async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const body = JSON.stringify({ type: 'ping' });
    const signature = crypto.createHmac('sha256', 'test-secret').update(body).digest('hex');
    const res = await fetch(base + '/webhook', { method: 'POST', body, headers: { 'x-signature': signature } });
    assert.strictEqual(res.status, 200);
  } finally {
    server.close();
  }
});
