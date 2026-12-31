// Real-browser tests for the seams a visitor depends on. BASE_URL=https://… runs them on a live site.
// The local server serves only what _routes.json allows, so a site file missing from the allowlist is red here too.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import { after, before, describe, test } from 'node:test';
import { chromium } from 'playwright-core';

const root = new URL('../', import.meta.url);
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', svg: 'image/svg+xml', xml: 'application/xml', png: 'image/png' };
let base = process.env.BASE_URL?.replace(/\/$/, '');
let server, browser;

before(async () => {
  if (!base) {
    const { exclude } = JSON.parse(await readFile(new URL('_routes.json', root), 'utf8'));
    server = http.createServer(async (req, res) => {
      const { pathname } = new URL(req.url, 'http://x');
      if (!exclude.includes(pathname)) return res.writeHead(404).end('not on the allowlist');
      const file = pathname === '/' ? 'index.html' : pathname.slice(1);
      try {
        const body = await readFile(new URL(file, root));
        res.writeHead(200, { 'content-type': TYPES[file.split('.').pop()] || 'text/plain' }).end(body);
      } catch { res.writeHead(404).end(); }
    });
    await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
    base = `http://127.0.0.1:${server.address().port}`;
  }
  browser = await chromium.launch({ channel: 'chrome' });
});
after(async () => { await browser?.close(); server?.close(); });

/** A fresh visitor on a 320 px phone. Analytics is blocked so tests never send events. */
async function visit(t, path = '/', { store = {}, init, now } = {}) {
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
  await page.goto(base + path);
  return Object.assign(page, { errors, deed: () => page.locator('#deed').innerText(), count: () => page.locator('#deedCount').innerText() });
}
const log = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('opendo-log') || '[]'));

describe('site', { concurrency: 2 }, () => {

test('Deed of the Day: a fresh visitor records it once, and it survives a reload', async (t) => {
  const page = await visit(t);
  assert.match(await page.deed(), /^Teach one person/);
  assert.equal(await page.count(), '');
  await page.click('#deedBtn');
  assert.match(await page.count(), /^1 deed /);
  assert.equal(await page.isDisabled('#deedBtn'), true);
  await page.reload();
  assert.match(await page.count(), /^1 deed /);
  assert.equal(await page.isDisabled('#deedBtn'), true, 'the same deed cannot be recorded twice in a day');
  assert.deepEqual(page.errors, []);
});

test('one tap adopts a template: deed, URL and pressed state change, nothing is recorded yet', async (t) => {
  const page = await visit(t);
  assert.ok(await page.locator('[data-deed]').count() >= 6);
  await page.click('[data-deed="thank"]');
  assert.match(await page.deed(), /thank-you/);
  assert.equal(new URL(page.url()).searchParams.get('deed'), 'thank');
  assert.equal(await page.getAttribute('[data-deed="thank"]', 'aria-pressed'), 'true');
  assert.equal(await page.locator('[data-deed][aria-pressed="true"]').count(), 1);
  assert.equal(await page.count(), '');
  await page.goBack();
  assert.match(await page.deed(), /^Teach/);
});

test('an adopted template is personalised, recorded and listed beside Deed of the Day', async (t) => {
  const page = await visit(t);
  await page.click('#deedBtn');
  await page.click('[data-deed="thank"]');
  await page.fill('#deedWho', '<b>Ada</b>');
  assert.match(await page.deed(), /<b>Ada<\/b>/, 'shown as text, never as markup');
  assert.ok(!page.url().includes('Ada'), 'a name never goes into the URL');
  await page.click('#deedBtn');
  assert.match(await page.count(), /^2 deeds /);
  assert.deepEqual((await log(page)).map((d) => [d.id, d.who]), [['teach', ''], ['thank', '<b>Ada</b>']]);
  assert.match(await page.locator('#deedLog li').first().innerText(), /<b>Ada<\/b>/);
  await page.goto(base + '/');
  assert.match(await page.deed(), /<b>Ada<\/b>/, "today's deed is kept without the URL");
});

test('the prepared message is copied with the name in it', async (t) => {
  const page = await visit(t, '/?deed=thank', { init: () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (s) => { window.copied = s; } } });
  } });
  await page.fill('#deedWho', 'Ada');
  await page.click('#deedCopy');
  assert.match(await page.evaluate(() => window.copied), /^Hi Ada/);
  assert.match(await page.locator('#deedNote').innerText(), /Copied/);
});

test('a refused copy says so', async (t) => {
  const page = await visit(t, '/?deed=thank', { init: () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { throw new Error('no'); } } });
  } });
  await page.click('#deedCopy');
  assert.match(await page.locator('#deedNote').innerText(), /not copy/);
});

test('URL = state: a link opens its deed, an unknown one falls back', async (t) => {
  assert.match(await (await visit(t, '/?deed=fix')).deed(), /^Fix/);
  assert.match(await (await visit(t, '/?deed=constructor')).deed(), /^Teach/);
});

test('a new day starts again from Deed of the Day and keeps the record', async (t) => {
  const store = {
    'opendo-today': JSON.stringify({ day: '2026-12-30', id: 'thank', who: 'Ada' }),
    'opendo-log': JSON.stringify([{ day: '2026-12-30', id: 'teach', who: '' }]),
  };
  const page = await visit(t, '/', { store, now: '2026-12-31T12:00:00' });
  assert.match(await page.deed(), /^Teach one person/);
  assert.equal(await page.isDisabled('#deedBtn'), false);
  await page.click('#deedBtn');
  assert.match(await page.count(), /^2 deeds /);
});

test('deeds counted before templates existed are kept; a damaged count or log is treated as empty', async (t) => {
  const old = await visit(t, '/', { store: { 'opendo-deeds': '5' } });
  assert.match(await old.count(), /^5 deeds /);
  await old.click('#deedBtn');
  assert.match(await old.count(), /^6 deeds /);
  for (const bad of ['NaN', '-3', 'abc']) {
    const page = await visit(t, '/', { store: { 'opendo-deeds': bad, 'opendo-log': '{oops', 'opendo-today': 'null' } });
    await page.click('#deedBtn');
    assert.match(await page.count(), /^1 deed /, bad);
    assert.deepEqual(page.errors, []);
  }
});

test('blocked storage: the page works and never claims a deed was recorded', async (t) => {
  const page = await visit(t, '/', { init: () => {
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } });
  } });
  await page.click('[data-deed="make"]');
  await page.click('#deedBtn');
  assert.match(await page.locator('#deedNote').innerText(), /could not save/i);
  assert.equal(await page.count(), '');
  assert.equal(await page.isDisabled('#deedBtn'), false);
  assert.deepEqual(page.errors, []);
});

test('繁中 translates the whole page, sets the page language and is remembered', async (t) => {
  const page = await visit(t);
  await page.click('[data-deed="thank"]');
  await page.click('#langBtn');
  for (let pass = 0; pass < 2; pass++) {
    assert.equal(await page.getAttribute('html', 'lang'), 'zh-Hant-HK');
    const lines = (await page.locator('main').innerText()).split('\n').filter((l) => l.trim());
    assert.deepEqual(lines.filter((l) => !/[\u4e00-\u9fff]/.test(l) && l !== 'OPENDO'), [], 'no English-only line');
    assert.match(await page.getAttribute('#deedWho', 'placeholder'), /[\u4e00-\u9fff]/);
    await page.goto(base + '/');
  }
  await page.click('#langBtn');
  assert.equal(await page.getAttribute('html', 'lang'), 'en');
  assert.match(await page.deed(), /thank-you/);
});

test('320 px: nothing overflows sideways and every control is a 44 px target', async (t) => {
  for (const lang of ['en', 'zh']) {
    const page = await visit(t, `/?deed=thank&lang=${lang}`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 320, lang);
    const small = await page.$$eval('main button, main input', (els) => els.filter((e) => e.offsetParent && e.getBoundingClientRect().height < 44).map((e) => e.id || e.dataset.deed));
    assert.deepEqual(small, [], lang);
  }
});

test('sitemap lists the home page', async () => {
  const res = await fetch(base + '/sitemap.xml');
  assert.equal(res.status, 200);
  assert.match(await res.text(), /<loc>https:\/\/opendo\.dawnstudio\.app\/<\/loc>/);
});

});
