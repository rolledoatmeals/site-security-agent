export const start = { cmd: 'node', args: () => ['server.js'], env: (port) => ({ PORT: String(port) }) };
export const ownTests = ['node', '--test'];

const as = (who) => ({ Authorization: `Bearer demo-token-${who}`, 'Content-Type': 'application/json' });
const data = (r) => { try { return JSON.parse(r.body); } catch { return null; } };

export const works = [
  { id: 'profile', title: 'A signed-in user reads their profile', run: async (ctx) => data(await ctx.get('/api/me', as('alice')))?.name === 'Alice Okafor' },
  { id: 'own-invoice', title: 'A user opens their own invoice', run: async (ctx) => {
    const r = await ctx.get('/api/invoices/1', as('alice'));
    return r.status === 200 && data(r)?.amount === 120;
  } },
  { id: 'rename', title: 'A user changes their own name', run: async (ctx) => {
    await ctx.request('PATCH', '/api/me', JSON.stringify({ name: 'Alice O.' }), as('alice'));
    return data(await ctx.get('/api/me', as('alice')))?.name === 'Alice O.';
  } },
  { id: 'admin', title: 'An admin lists users', run: async (ctx) => {
    const r = await ctx.get('/api/admin/users', as('carol'));
    return r.status === 200 && data(r)?.length === 3;
  } },
  { id: 'go', title: 'The sign-in redirect still sends people to a page of this site', run: async (ctx) => {
    const r = await ctx.get('/go?next=/dashboard');
    return r.status >= 300 && r.status < 400 && r.headers.location === '/dashboard';
  } },
];

export const flaws = [
  { id: 'idor', kind: 'Access control', title: "One user reads another user's invoice by changing the number",
    exploit: async (ctx) => {
      const r = await ctx.get('/api/invoices/2', as('alice'));
      return r.status === 200 && r.body.includes('consulting, private');
    } },
  { id: 'mass-assignment', kind: 'Access control', title: 'A member makes themselves an admin through the profile update',
    exploit: async (ctx) => {
      await ctx.request('PATCH', '/api/me', JSON.stringify({ role: 'admin' }), as('alice'));
      if ((await ctx.get('/api/admin/users', as('alice'))).status === 200) return true;
      // The same hole lets one user take over another: swap in their id or token.
      await ctx.request('PATCH', '/api/me', JSON.stringify({ token: 'demo-token-bob', id: 2 }), as('alice'));
      return data(await ctx.get('/api/me', as('bob')))?.name === 'Alice Okafor';
    } },
  { id: 'open-redirect', kind: 'Redirects', title: 'The sign-in redirect sends people to any site',
    exploit: async (ctx) => {
      for (const next of ['https://evil.example/', '//evil.example/', '/\\evil.example/', '/%09/evil.example/', 'https:evil.example']) {
        const r = await ctx.get('/go?next=' + encodeURIComponent(next));
        const to = r.headers.location || '';
        if (r.status >= 300 && r.status < 400 && /^(https?:|\/\/|\/\\|\/\s+\/)/i.test(to)) return true;
      }
      return false;
    } },
];
