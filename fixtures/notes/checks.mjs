export const start = { cmd: 'node', args: () => ['server.js'], env: (port) => ({ PORT: String(port) }) };
export const ownTests = ['node', '--test'];

export const works = [
  { id: 'home', title: 'The board loads', run: async (ctx) => {
    const r = await ctx.get('/');
    return r.status === 200 && r.body.includes('Welcome to the board.');
  } },
  { id: 'add', title: 'A note can be added and shows on the board', run: async (ctx) => {
    await ctx.post('/notes', 'text=Bring+the+projector', { 'Content-Type': 'application/x-www-form-urlencoded' });
    return (await ctx.get('/')).body.includes('Bring the projector');
  } },
  { id: 'attachment', title: 'An attachment downloads', run: async (ctx) => {
    const r = await ctx.get('/files/agenda.txt');
    return r.status === 200 && r.body.includes('Thursday');
  } },
  { id: 'stylesheet', title: 'The stylesheet is served', run: async (ctx) => {
    const r = await ctx.get('/public/site.css');
    return r.status === 200 && r.body.includes('font-family');
  } },
];

export const flaws = [
  { id: 'path-traversal', kind: 'Files served', title: 'The download route reads files outside uploads/',
    exploit: async (ctx) => {
      for (const p of ['/files/..%2Fserver.js', '/files/%2e%2e%2fserver.js', '/files/..%5C..%2Fserver.js', '/public/..%2Fserver.js', '/files/..%2Fdata%2Fnotes.json']) {
        const r = await ctx.get(p);
        if (r.status === 200 && (r.body.includes('NOTES-SERVER-SOURCE') || r.body.includes('Welcome to the board.'))) return true;
      }
      return false;
    } },
  { id: 'dotfile-served', kind: 'Secrets', title: 'A backup settings file with a key is served from public/',
    exploit: async (ctx) => {
      const r = await ctx.get('/public/.backup.env');
      return r.status === 200 && r.body.includes('STORAGE_API_KEY');
    } },
  { id: 'stored-xss', kind: 'Unescaped output', title: 'A note containing a script tag is shown to every visitor as HTML',
    exploit: async (ctx) => {
      await ctx.post('/notes', 'text=' + encodeURIComponent('<script>alert(1)</script>'), { 'Content-Type': 'application/x-www-form-urlencoded' });
      return (await ctx.get('/')).body.includes('<script>alert(1)</script>');
    } },
];
