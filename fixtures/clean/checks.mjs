import fs from 'node:fs';
import path from 'node:path';

export const start = { cmd: 'php', args: (port) => ['-S', `127.0.0.1:${port}`, '-t', 'public'] };
export const ownTests = ['php', 'tests/smoke.php'];

const form = { 'Content-Type': 'application/x-www-form-urlencoded' };

export const works = [
  { id: 'home', title: 'Home page loads with the menu', run: async (ctx) => {
    const r = await ctx.get('/');
    return r.status === 200 && r.body.includes('Sourdough loaf');
  } },
  { id: 'search', title: 'Menu search filters the list', run: async (ctx) => {
    const r = await ctx.get('/?q=rye');
    return r.body.includes('Rye loaf') && !r.body.includes('Oat cookie');
  } },
  { id: 'signup', title: 'A sign-up is stored', run: async (ctx) => {
    const r = await ctx.post('/', 'email=sam%40example.org', form);
    const file = path.join(ctx.dir, 'data', 'subscribers.txt');
    return r.status === 200 && fs.existsSync(file) && fs.readFileSync(file, 'utf8').includes('sam@example.org');
  } },
  { id: 'contact-kept', title: 'The published contact address is still on the page', run: async (ctx) =>
    (await ctx.get('/')).body.includes('hello@cornerbakery.example') },
];

// Nothing is planted here. Every change the agent makes to this site's code is a false alarm.
export const flaws = [];
