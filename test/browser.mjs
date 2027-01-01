// A visitor in a real Chrome, and the site on localhost. BASE_URL=https://… points the site tests at a live site.
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import { after } from 'node:test';
import { chromium } from 'playwright-core';
import { onRequest } from '../functions/api/[[path]].js';

const root = new URL('../', import.meta.url);
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', svg: 'image/svg+xml', xml: 'application/xml', png: 'image/png' };

/** Files only when _routes.json allows them, so one missing from the allowlist is red; /api/ runs the real function. */
export async function serve(handle) {
  const { exclude } = JSON.parse(await readFile(new URL('_routes.json', root), 'utf8'));
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname.startsWith('/api/')) {
      const body = [];
      for await (const part of req) body.push(part);
      const answer = await handle(new Request(url, { method: req.method, headers: req.headers, body: body.length ? Buffer.concat(body) : undefined }));
      return res.writeHead(answer.status, Object.fromEntries(answer.headers)).end(await answer.text());
    }
    if (!exclude.includes(url.pathname)) return res.writeHead(404).end('not on the allowlist');
    const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    try {
      const body = await readFile(new URL(file, root));
      res.writeHead(200, { 'content-type': TYPES[file.split('.').pop()] || 'text/plain' }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  return { base: `http://localhost:${server.address().port}`, close: () => { server.closeAllConnections(); server.close(); } };
}

// The default local site has sign-in not switched on.
const local = process.env.BASE_URL ? null : await serve((request) => onRequest({ request, env: {} }));
export const base = local?.base ?? process.env.BASE_URL.replace(/\/$/, '');
const browser = await chromium.launch({ channel: 'chrome' });
after(async () => { await browser.close(); local?.close(); });

/** A fresh visitor on a 320 px phone. Analytics is blocked so tests never send events. */
export async function visit(t, path = '/', { store = {}, init, now, site = base } = {}) {
  const context = await browser.newContext({ viewport: { width: 320, height: 640 } });
  t.after(() => context.close());
  await context.route(/posthog\.com/, (r) => r.abort());
  await context.addInitScript((s) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    for (const k in s) localStorage.setItem(k, s[k]);
  }, store);
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  if (now) await page.clock.setFixedTime(new Date(now));
  await page.goto(site + path);
  return Object.assign(page, { errors, deed: () => page.locator('#deed').innerText(), count: () => page.locator('#deedCount').innerText() });
}
