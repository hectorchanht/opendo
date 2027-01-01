// The record API: what the account keeps, who may read and write it, and the state before it is switched on.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { MAX_DEEDS, onRequest } from '../functions/api/[[path]].js';
import { accounts, credentials } from './api.mjs';
import { bundle, COPY } from './vendor.mjs';

const ORIGIN = 'https://opendo.test';
const call = (api, method, path, body, { cookie = '', origin = ORIGIN } = {}) => api.handle(new Request(ORIGIN + path, {
  method, headers: { cookie, ...(method === 'POST' ? { origin, 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body),
}));
async function signIn(api, email) {
  assert.equal((await call(api, 'POST', '/api/auth/link', { email })).status, 200);
  const res = await call(api, 'POST', '/api/auth/code', { email, code: credentials(api.mail.at(-1)).code });
  assert.equal(res.status, 200);
  return { cookie: res.headers.get('set-cookie').split(';')[0], header: res.headers.get('set-cookie') };
}
const A = { day: '2026-12-30', id: 'teach' }, B = { day: '2026-12-31', id: 'thank' };

test('not switched on: the page is told so, and nothing else answers', async () => {
  for (const env of [{}, { ACCOUNTS_DB: {} }, { RESEND_API_KEY: 'x' }]) {
    const ask = (method, path) => onRequest({ env, request: new Request(ORIGIN + path, { method }) });
    assert.deepEqual(await (await ask('GET', '/api/record')).json(), { ready: false, user: null, deeds: [] });
    assert.equal((await ask('POST', '/api/auth/link')).status, 503);
  }
});

test('merge: the same deed from two devices, or sent twice, is one row', async () => {
  const api = accounts(), { cookie } = await signIn(api, 'a@example.com');
  await call(api, 'POST', '/api/record', { deeds: [A, B] }, { cookie });
  const again = await (await call(api, 'POST', '/api/record', { deeds: [B, A, { ...A, id: 'fix' }] }, { cookie })).json();
  assert.deepEqual(again.deeds, [{ ...A, id: 'fix' }, A, B]);
  assert.deepEqual((await (await call(api, 'GET', '/api/record', null, { cookie })).json()).deeds, again.deeds);
});

test('a soft-deleted deed leaves the record and a re-merge does not bring it back', async () => {
  const api = accounts(), { cookie } = await signIn(api, 'a@example.com');
  await call(api, 'POST', '/api/record', { deeds: [A, B] }, { cookie });
  api.db.prepare("UPDATE deeds SET deleted_at = '2027-01-01T00:00:00Z' WHERE day = ? AND id = ?").run(A.day, A.id);
  assert.deepEqual((await (await call(api, 'GET', '/api/record', null, { cookie })).json()).deeds, [B]);
  const again = await (await call(api, 'POST', '/api/record', { deeds: [A] }, { cookie })).json();
  assert.deepEqual(again.deeds, [B]);
  assert.equal(api.db.prepare('SELECT count(*) AS n FROM deeds').get().n, 2, 'the row is kept');
});

test('a name is never stored, and bad entries are dropped', async () => {
  const api = accounts(), { cookie } = await signIn(api, 'a@example.com');
  const far = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10);
  const deeds = [{ ...A, who: 'Ada' }, { ...A, id: 'gone' }, { ...A, day: '2026-02-30' }, { ...A, day: far }, { ...A, day: 5 }, null, 'x'];
  assert.deepEqual((await (await call(api, 'POST', '/api/record', { deeds }, { cookie })).json()).deeds, [A]);
  assert.ok(!JSON.stringify(api.db.prepare('SELECT * FROM deeds').all()).includes('Ada'));
  for (const bad of [{}, { deeds: 'x' }, { deeds: Array(MAX_DEEDS + 1).fill(A) }]) {
    assert.equal((await call(api, 'POST', '/api/record', bad, { cookie })).status, 400);
  }
});

test('each account sees its own record; signed out, or from another site, nothing is written', async () => {
  const api = accounts(), a = await signIn(api, 'a@example.com'), b = await signIn(api, 'b@example.com');
  await call(api, 'POST', '/api/record', { deeds: [A] }, a);
  assert.deepEqual((await (await call(api, 'GET', '/api/record', null, b)).json()).deeds, []);
  assert.equal((await call(api, 'POST', '/api/record', { deeds: [B] })).status, 401);
  assert.equal((await call(api, 'POST', '/api/record', { deeds: [B] }, { ...a, origin: 'https://openbook.dawnstudio.app' })).status, 403);
  assert.equal(api.db.prepare('SELECT count(*) AS n FROM deeds').get().n, 1);
});

test('sign-in: the mail carries the link and the code, each works once, and signing out ends the session', async () => {
  const api = accounts();
  assert.equal((await call(api, 'POST', '/api/auth/link', { email: 'nope' })).status, 400);
  const a = await signIn(api, 'a@example.com');
  assert.match(a.header, /HttpOnly/i);
  assert.ok(!/domain=/i.test(a.header), 'the cookie stays on this host');
  const { code, token } = credentials(api.mail[0]);
  assert.equal((await call(api, 'POST', '/api/auth/verify', { token })).status, 400, 'the code burned the link');
  assert.equal((await call(api, 'POST', '/api/auth/code', { email: 'a@example.com', code })).status, 400);
  await call(api, 'POST', '/api/auth/link', { email: 'a@example.com' });
  assert.equal((await call(api, 'POST', '/api/auth/verify', { token: credentials(api.mail[1]).token })).status, 200);
  await call(api, 'POST', '/api/auth/logout', {}, a);
  assert.equal((await (await call(api, 'GET', '/api/record', null, a)).json()).user, null);
});

test('the copy of @dawn-studio/auth is the pinned version, unedited', async () => {
  assert.equal(await readFile(COPY, 'utf8'), await bundle(), 'run `npm run vendor` in test/');
});
