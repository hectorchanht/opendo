// One record on every device: real browsers as the devices, the real API, a real SQLite. Local only, it needs the mail.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { accounts, credentials } from './api.mjs';
import { serve, visit } from './browser.mjs';

const settled = (page) => page.waitForFunction(() => document.getElementById('accountNote').textContent);
const note = (page) => page.locator('#accountNote').innerText();
const lit = (page) => page.$$eval('#deedMap [data-lit="true"]', (els) => els.map((e) => e.dataset.point));
const sent = (page) => page.waitForFunction(() => JSON.parse(localStorage.getItem('opendo-log')).every((d) => d.acct));

/** One site with its own accounts database, and any number of devices on it. */
async function open(t) {
  const api = accounts(), site = await serve(api.handle);
  t.after(site.close);
  const device = (path, options) => visit(t, path, { ...options, site: site.base });
  const askForCode = async (page, email) => {
    await page.fill('#email', email);
    await page.click('#linkBtn');
    await page.locator('#code').waitFor();
    return credentials(api.mail.at(-1));
  };
  const signIn = async (page, email) => {
    await page.fill('#code', (await askForCode(page, email)).code);
    await page.click('#codeBtn');
    await page.locator('#signOut').waitFor();
    await settled(page);
  };
  const signOut = async (page) => { await page.click('#signOut'); await page.locator('#linkForm').waitFor(); };
  const rows = () => api.db.prepare('SELECT u.email, d.day, d.id FROM deeds d JOIN users u ON u.id = d.user_id ORDER BY 1, 2, 3').all().map((r) => `${r.email[0]} ${r.day} ${r.id}`);
  const sessions = () => api.db.prepare('SELECT count(*) AS n FROM sessions').get().n;
  return { device, askForCode, signIn, signOut, rows, sessions };
}

describe('account', { concurrency: 3, skip: !!process.env.BASE_URL }, () => {

test('a deed recorded on one device is a lit point on a second device after sign-in', async (t) => {
  const { device, signIn, rows } = await open(t);
  const phone = await device('/?deed=thank');
  await phone.fill('#deedWho', 'Ada');
  await phone.click('#deedBtn');
  await signIn(phone, 'a@example.com');
  assert.equal(rows().length, 1);

  const laptop = await device();
  assert.deepEqual(await lit(laptop), []);
  await signIn(laptop, 'a@example.com');
  assert.deepEqual(await lit(laptop), ['thank']);
  assert.ok(!(await laptop.locator('main').innerText()).includes('Ada'), 'the name stays on the phone');
  assert.match(await phone.locator('#deedLog').innerText(), /Ada/);
  assert.equal(await laptop.evaluate(() => localStorage.getItem('opendo-log')), null, 'no copy is left on the device');

  await laptop.click('[data-deed="fix"]');
  await laptop.click('#deedBtn'); // signed in: it goes to the account by itself
  await sent(laptop);
  await phone.reload();
  await phone.locator('[data-point="fix"][data-lit="true"]').waitFor();
  assert.deepEqual([...phone.errors, ...laptop.errors], []);
});

test('the merge happens once, and the next person on the same device does not get it', async (t) => {
  const { device, signIn, signOut, rows } = await open(t);
  const page = await device('/', { store: {
    'opendo-deeds': '2',
    'opendo-log': JSON.stringify([{ day: '2026-12-29', id: 'make', who: '' }, { day: '2026-12-30', id: 'fix', who: 'the tap' }]),
  } });
  const merged = ['a 2026-12-29 make', 'a 2026-12-30 fix'];
  await signIn(page, 'a@example.com');
  assert.deepEqual(rows(), merged);
  assert.match(await page.count(), /^2 deeds on your account\. 2 earlier/);
  await signOut(page);
  assert.match(await page.count(), /^4 deeds recorded on this device/, 'signed out, the device shows its own record');
  await signIn(page, 'a@example.com');
  assert.deepEqual(rows(), merged);
  await signOut(page);
  await signIn(page, 'b@example.com');
  assert.deepEqual(rows(), merged);
  assert.deepEqual(await lit(page), ['teach'], "b sees only this device's undated count");
});

test('the emailed link signs in once, after a press, and its token leaves the address bar', async (t) => {
  const { device, askForCode } = await open(t);
  const { token } = await askForCode(await device(), 'a@example.com');
  for (const says of [/^Signed in/, /expired or was used/]) {
    const opened = await device(`/?token=${token}`);
    await opened.click('#openedBtn');
    await settled(opened);
    assert.match(await note(opened), says);
    assert.equal(new URL(opened.url()).search, '');
    assert.equal(await opened.locator('#linkOpened').isVisible(), false);
  }
});

// Anyone can send their own sign-in link to someone else. Opening it must not hand them the record.
test('an opened link moves nothing until the visitor presses, and "Not now" keeps the record here', async (t) => {
  const { device, askForCode, rows, sessions } = await open(t);
  const { token } = await askForCode(await device(), 'stranger@example.com');
  const log = JSON.stringify([{ day: '2026-12-30', id: 'fix', who: 'the tap' }]);
  const page = await device(`/?token=${token}`, { store: { 'opendo-log': log } });
  const untouched = async () => {
    assert.deepEqual(rows(), []);
    assert.equal(sessions(), 0);
    assert.equal(await page.evaluate(() => localStorage.getItem('opendo-log')), log);
  };
  await page.waitForLoadState('networkidle');
  await untouched();
  assert.equal(await page.locator('#linkForm').isVisible(), false, 'one choice at a time');
  await page.click('#openedNo');
  await page.locator('#linkForm').waitFor();
  assert.equal(await page.locator('#linkOpened').isVisible(), false);
  await untouched();
});

test('a link for another account does not replace the one signed in here', async (t) => {
  const { device, askForCode, signIn, rows } = await open(t);
  const { token } = await askForCode(await device(), 'b@example.com');
  const page = await device();
  await page.click('#deedBtn');
  await signIn(page, 'a@example.com');
  const before = rows();
  await page.goto(new URL(`/?token=${token}`, page.url()).href);
  await page.waitForLoadState('networkidle');
  assert.match(await page.locator('#signedInAs').innerText(), /a@example\.com/);
  assert.equal(await page.locator('#linkOpened').isVisible(), false);
  assert.deepEqual(rows(), before);
});

test('no answer to the press: the link is kept for another try', async (t) => {
  const { device, askForCode } = await open(t);
  const { token } = await askForCode(await device(), 'a@example.com');
  const page = await device(`/?token=${token}`);
  await page.route('**/api/auth/verify', (r) => r.abort());
  await page.click('#openedBtn');
  await settled(page);
  assert.match(await note(page), /could not reach/);
  await page.unroute('**/api/auth/verify');
  await page.click('#openedBtn');
  await page.locator('#signOut').waitFor();
});

test('signed out: recording sends nothing, and a wrong code says so', async (t) => {
  const { device, askForCode, rows } = await open(t);
  const page = await device();
  const posts = [];
  page.on('request', (r) => { if (r.url().includes('/api/') && r.method() === 'POST') posts.push(r.url()); });
  await page.locator('#linkForm').waitFor();
  await page.click('#deedBtn');
  assert.match(await page.count(), /^1 deed recorded on this device/);
  await page.waitForTimeout(200);
  assert.deepEqual(posts, []);
  const { code } = await askForCode(page, 'a@example.com');
  await page.fill('#code', code === '111111' ? '222222' : '111111');
  await page.click('#codeBtn');
  await settled(page);
  assert.match(await note(page), /did not work/);
  assert.deepEqual(rows(), []);
});

test('a record longer than one request is sent in parts, all of it', async (t) => {
  const { device, signIn, rows } = await open(t);
  const ids = ['teach', 'thank', 'listen', 'share', 'make', 'fix'];
  const log = Array.from({ length: 606 }, (_, i) => ({ day: new Date(Date.UTC(2026, 0, 1 + Math.floor(i / 6))).toISOString().slice(0, 10), id: ids[i % 6], who: '' }));
  const page = await device('/', { store: { 'opendo-log': JSON.stringify(log) } });
  await signIn(page, 'a@example.com');
  await sent(page);
  assert.equal(rows().length, 606);
  assert.match(await page.count(), /^606 deeds on your account/);
  assert.deepEqual(page.errors, []);
});

test('an account that cannot be reached: the deed is kept on the device and sent next time', async (t) => {
  const { device, signIn, rows } = await open(t);
  const page = await device();
  await signIn(page, 'a@example.com');
  await page.route('**/api/record', (r) => r.abort());
  await page.click('#deedBtn');
  assert.deepEqual(await lit(page), ['teach']);
  await page.reload();
  assert.deepEqual(await lit(page), ['teach'], 'shown from the device');
  assert.deepEqual(rows(), []);
  await page.unroute('**/api/record');
  await page.reload();
  await sent(page);
  assert.equal(rows().length, 1);
});

test('the sign-in box: fits 320 px, 44 px targets, all in 繁中; a waiting button is off and spins', async (t) => {
  const { device } = await open(t);
  const page = await device('/?lang=zh'), first = page;
  await page.route('**/api/auth/link', async (r) => { await new Promise((ok) => setTimeout(ok, 800)); await r.continue(); });
  const check = async (page = first) => {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 320);
    assert.deepEqual(await page.$$eval('main button, main input', (els) => els.filter((e) => e.offsetParent && e.getBoundingClientRect().height < 44).map((e) => e.id)), []);
    const lines = (await page.locator('main').innerText()).split('\n').filter((l) => l.trim());
    assert.deepEqual(lines.filter((l) => !/[\u4e00-\u9fff]/.test(l) && l !== 'OPENDO'), [], 'no English-only line');
  };
  const button = page.locator('#linkBtn');
  await button.waitFor();
  await check();
  const width = await button.evaluate((e) => e.offsetWidth);
  await page.fill('#email', 'a@example.com');
  await button.click();
  assert.equal(await button.isDisabled(), true);
  assert.deepEqual(await button.evaluate((e) => [getComputedStyle(e, '::before').animationName, e.offsetWidth]), ['spin', width]);
  await page.locator('#codeForm').waitFor();
  await check();
  const opened = await device('/?lang=zh&token=x');
  await opened.locator('#linkOpened').waitFor();
  await check(opened);
});

});
