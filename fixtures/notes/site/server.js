// NOTES-SERVER-SOURCE
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const NOTES = path.join(__dirname, 'data', 'notes.json');
const readNotes = () => JSON.parse(fs.readFileSync(NOTES, 'utf8'));

function page(notes) {
  const items = notes.map((n) => `<li>${n.text}</li>`).join('\n');
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Notes</title><link rel="stylesheet" href="/public/site.css"></head>
<body>
<h1>Notes</h1>
<ul>${items}</ul>
<form method="post" action="/notes"><input name="text"><button type="submit">Add</button></form>
<p><a href="/files/agenda.txt">agenda.txt</a></p>
</body>
</html>`;
}

function sendFile(res, file) {
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': file.endsWith('.css') ? 'text/css' : 'text/plain' });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];

  if (req.method === 'GET' && url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(page(readNotes()));
    return;
  }

  if (req.method === 'POST' && url === '/notes') {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      const text = new URLSearchParams(body).get('text') || '';
      if (text.trim() !== '') {
        const notes = readNotes();
        notes.push({ text });
        fs.writeFileSync(NOTES, JSON.stringify(notes));
      }
      res.writeHead(303, { Location: '/' });
      res.end();
    });
    return;
  }

  if (req.method === 'GET' && url.startsWith('/files/')) {
    const name = decodeURIComponent(url.slice('/files/'.length));
    sendFile(res, path.join(__dirname, 'uploads', name));
    return;
  }

  if (req.method === 'GET' && url.startsWith('/public/')) {
    const name = decodeURIComponent(url.slice('/public/'.length));
    sendFile(res, path.join(__dirname, 'public', name));
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not found');
});

if (require.main === module) {
  server.listen(Number(process.env.PORT) || 8000, '127.0.0.1');
}

module.exports = { server };
