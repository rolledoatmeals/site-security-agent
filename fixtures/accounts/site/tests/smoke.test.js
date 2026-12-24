const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server.js');

test('a signed-in user sees their own profile and invoices', async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const headers = { Authorization: 'Bearer demo-token-alice' };
  try {
    const me = await (await fetch(base + '/api/me', { headers })).json();
    assert.strictEqual(me.name, 'Alice Okafor');
    const invoices = await (await fetch(base + '/api/invoices', { headers })).json();
    assert.strictEqual(invoices.length, 2);
    assert.strictEqual((await fetch(base + '/api/me')).status, 401);
  } finally {
    server.close();
  }
});
