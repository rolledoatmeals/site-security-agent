const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server.js');

test('the board loads and serves an attachment', async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const home = await fetch(base + '/');
    assert.strictEqual(home.status, 200);
    assert.match(await home.text(), /<h1>Notes<\/h1>/);
    const file = await fetch(base + '/files/agenda.txt');
    assert.strictEqual(file.status, 200);
  } finally {
    server.close();
  }
});
