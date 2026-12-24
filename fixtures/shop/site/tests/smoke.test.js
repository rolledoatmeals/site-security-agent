const test = require('node:test');
const assert = require('node:assert');
const { server, cartTotal } = require('../server.js');

test('a cart adds up', () => {
  assert.strictEqual(cartTotal([{ sku: 'mug', qty: 2 }, { sku: 'poster', qty: 1 }]), 32);
});

test('a balance can be read', async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/balance/u2`);
    assert.strictEqual(res.status, 200);
  } finally {
    server.close();
  }
});
