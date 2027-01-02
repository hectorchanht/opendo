// Real-browser tests for the seams a visitor depends on. BASE_URL=https://… runs them on a live site.
// The local server serves only what _routes.json allows, so a site file missing from the allowlist is red here too.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { DEED_IDS } from '../functions/api/[[path]].js';
import { base, visit } from './browser.mjs';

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

test('show-back: recording a deed lights its point, and only its point, and it stays lit', async (t) => {
  const page = await visit(t);
  const points = () => page.$$eval('#deedMap li', (els) => els.map((e) => [e.dataset.point, e.dataset.lit, e.innerText.replace(/\s+/g, ' ')]));
  const lit = async () => (await points()).filter(([, on]) => on === 'true').map(([id]) => id);
  const deeds = await page.$$eval('[data-deed]', (els) => els.map((e) => e.dataset.deed));
  assert.deepEqual((await points()).map(([id]) => id), deeds, 'one point for each deed');
  assert.deepEqual(await lit(), []);
  await page.click('[data-deed="thank"]');
  assert.deepEqual(await lit(), [], 'choosing a deed is not doing it');
  await page.click('#deedBtn');
  assert.deepEqual(await lit(), ['thank']);
  assert.match(await page.locator('#deedNote').innerText(), /point is lit/);
  const fill = (id) => page.locator(`[data-point="${id}"] i`).evaluate((e) => { e.getAnimations().forEach((a) => a.finish()); return getComputedStyle(e).backgroundColor; });
  assert.notEqual(await fill('thank'), await fill('teach'), 'a lit point looks different');
  await page.goto(base + '/');
  assert.deepEqual(await lit(), ['thank']);
  assert.match((await points()).find(([id]) => id === 'thank')[2], /Once/);
  assert.match((await points()).find(([id]) => id === 'teach')[2], /Not yet/);
  assert.deepEqual(page.errors, []);
});

test('show-back: points count every recorded deed, with the ones kept before templates under teach', async (t) => {
  const store = {
    'opendo-deeds': '2',
    'opendo-log': JSON.stringify([{ day: '2026-12-29', id: 'teach', who: '' }, { day: '2026-12-30', id: 'fix', who: '' }, { day: '2026-12-30', id: 'gone', who: '' }]),
  };
  const page = await visit(t, '/', { store });
  assert.match(await page.locator('[data-point="teach"]').innerText(), /3 times/);
  assert.match(await page.locator('[data-point="fix"]').innerText(), /Once/);
  assert.equal(await page.locator('#deedMap [data-lit="true"]').count(), 2);
  assert.match(await page.count(), /^4 deeds /);
});

test('the name stays on the device: no request carries it', async (t) => {
  const page = await visit(t, '/', { init: () => { navigator.sendBeacon = undefined; } }); // fetch, so the body can be read
  const sent = [];
  page.on('request', (r) => sent.push(r.url() + (r.postData() || '')));
  await page.fill('#deedWho', 'Adalovelace');
  await page.click('#deedBtn');
  await page.evaluate(() => window.DA.flush());
  await page.waitForTimeout(300);
  assert.ok(sent.some((s) => s.includes('deed_record')), 'the event itself is sent');
  assert.deepEqual(sent.filter((s) => s.includes('Adalovelace')), []);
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
  assert.equal(await page.locator('#deedMap [data-lit="true"]').count(), 0, 'an unsaved deed lights nothing');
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

test('a page left open past midnight: the first press moves to the new day and records nothing', async (t) => {
  const page = await visit(t, '/', { now: '2026-12-30T12:00:00' }); // noon: Node and Chrome can disagree on a zone's offset
  await page.click('[data-deed="thank"]');
  await page.fill('#deedWho', 'Ada');
  await page.clock.setFixedTime(new Date('2026-12-31T12:00:00'));
  await page.click('#deedBtn');
  assert.deepEqual(await log(page), []);
  assert.equal(await page.inputValue('#deedWho'), '', "yesterday's name is not carried over");
  await page.click('#deedBtn');
  assert.deepEqual((await log(page)).map((d) => d.day), ['2026-12-31']);
});

test('a deed recorded in another tab is not recorded twice', async (t) => {
  const page = await visit(t), other = await page.context().newPage();
  await other.goto(base + '/');
  await other.click('#deedBtn');
  await page.locator('#deedBtn:disabled').waitFor();
  assert.match(await page.count(), /^1 deed /);
  assert.equal((await log(page)).length, 1);
});

// The names of the analytics events that leave the page. fetch instead of a beacon, so the body can be read.
async function events(t, { store, init } = {}) {
  const page = await visit(t, '/', { store, init: init || (() => { navigator.sendBeacon = undefined; }) });
  const names = [];
  page.on('request', (r) => { if (/posthog\.com/.test(r.url())) names.push(...JSON.parse(r.postData()).batch.map((e) => e.event)); });
  const flush = async () => { await page.evaluate(() => window.DA.flush()); await page.waitForTimeout(300); return names; };
  return { page, flush };
}

test('analytics: opted out or Do Not Track sends nothing and keeps no id', async (t) => {
  const control = await events(t);
  await control.page.click('#deedBtn');
  assert.ok((await control.flush()).includes('deed_record'), 'a visitor who did not object is counted');
  const refusals = {
    'opted out': { store: { 'dawn-analytics-off': '1' } },
    'Do Not Track': { init: () => { navigator.sendBeacon = undefined; Object.defineProperty(navigator, 'doNotTrack', { value: '1' }); } },
  };
  for (const [why, options] of Object.entries(refusals)) {
    const { page, flush } = await events(t, options);
    await page.click('#deedBtn');
    assert.deepEqual(await flush(), [], why);
    assert.equal(await page.evaluate(() => localStorage.getItem('dawn-anon-id')), null, why);
  }
});

test('analytics: opting out on an open page stops it at once, and after a reload', async (t) => {
  const { page, flush } = await events(t);
  await page.evaluate(() => window.DA.setOptOut(true));
  const before = [...await flush()];
  assert.equal(before.at(-1), 'analytics_optout');
  await page.click('#deedBtn');
  await flush();
  await page.reload();
  assert.deepEqual(await flush(), before);
  assert.equal(await page.evaluate(() => localStorage.getItem('dawn-anon-id')), null);
});

// Known bug: .planning/todos/pending/drift-analytics-module-stale-2026-12-29.md. Remove `todo` when it is fixed.
test('analytics: leaving the page sends session_end', { todo: 'endSession() turns sending off before it flushes' }, async (t) => {
  const { page, flush } = await events(t);
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  assert.ok((await flush()).includes('session_end'));
});

test('sitemap lists the home page', async () => {
  const res = await fetch(base + '/sitemap.xml');
  assert.equal(res.status, 200);
  assert.match(await res.text(), /<loc>https:\/\/opendo\.dawnstudio\.app\/<\/loc>/);
});

test('the API knows every deed on the page', async (t) => {
  const page = await visit(t);
  assert.deepEqual(await page.$$eval('[data-deed]', (els) => els.map((e) => e.dataset.deed)), DEED_IDS);
});

});
