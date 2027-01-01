// The account side of the record. OpenDo owns it: one row per user, day and deed, in its own D1.
//   GET  /api/record         {ready, user, deeds}; `ready: false` until the database and the mail key are bound
//   POST /api/record         {deeds: [{day, id}]} merges the device record, answers the same shape
//   POST /api/auth/link      {email, lang} sends the sign-in button and the 6-digit code
//   POST /api/auth/code      {email, code}     POST /api/auth/verify {token}     POST /api/auth/logout
// Bindings: ACCOUNTS_DB (D1), RESEND_API_KEY (secret). Preview and production each have their own.
import {
  createD1Store, defineAuth, destroySession, getSession, requestIp, requestMagicLink, sessionCookie, verifyCode, verifyMagicToken,
} from '../_vendor/dawn-auth.js';

// The templates in deeds.js, checked against the page by test/site.test.mjs.
export const DEED_IDS = ['teach', 'thank', 'listen', 'share', 'make', 'fix'];
export const MAX_DEEDS = 500; // per request; the page sends a longer record in parts

const json = (data, status = 200, cookie) => new Response(JSON.stringify(data), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...(cookie ? { 'set-cookie': cookie } : {}) },
});

const text = (value) => (typeof value === 'string' ? value : '');

/** A real calendar day, not later than tomorrow: the visitor's clock can be a day ahead of UTC. */
function isDay(day) {
  if (!/^20\d\d-\d\d-\d\d$/.test(day)) return false;
  const at = Date.parse(day + 'T00:00:00Z');
  return !Number.isNaN(at) && new Date(at).toISOString().startsWith(day) && at <= Date.now() + 864e5;
}

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  const route = `${request.method} ${url.pathname}`;
  const db = env.ACCOUNTS_DB;
  if (!db || !env.RESEND_API_KEY) {
    return route === 'GET /api/record' ? json({ ready: false, user: null, deeds: [] }) : json({ err: 'not-configured' }, 503);
  }

  const auth = defineAuth({
    appName: 'OpenDo',
    domain: url.hostname,
    from: 'OpenDo <login@dawnstudio.app>',
    resendApiKey: env.RESEND_API_KEY,
    brandColor: '#e8a05a',
    magicPagePath: '/',
    cookie: { domain: '' }, // this host only: every Dawn app has its own accounts database
    ...(env.MAILER ? { mailer: env.MAILER } : {}), // tests only
  });
  const store = createD1Store(db);
  // Soft-deleted rows stay in the table and leave the record. A database created before
  // deleted_at existed has no column yet (see schema.sql): read it the old way until migrated.
  const deeds = async (user) => {
    try {
      return (await db.prepare('SELECT day, id FROM deeds WHERE user_id = ? AND deleted_at IS NULL ORDER BY day, id').bind(user.id).all()).results;
    } catch (e) {
      if (!/no such column:.*deleted_at/i.test(String(e && e.message))) throw e;
      return (await db.prepare('SELECT day, id FROM deeds WHERE user_id = ? ORDER BY day, id').bind(user.id).all()).results;
    }
  };
  const signedIn = (r) => json({ ok: true }, 200, sessionCookie(r.sessionToken, auth));

  if (route === 'GET /api/record') {
    const session = await getSession(store, auth, request);
    return json({ ready: true, user: session?.user ?? null, deeds: session ? await deeds(session.user) : [] }, 200, session?.setCookie);
  }
  if (request.method !== 'POST') return json({ err: 'not-found' }, 404);
  // Sibling *.dawnstudio.app pages are same-site, so the cookie alone does not prove the request is ours.
  if (request.headers.get('origin') !== url.origin) return json({ err: 'forbidden' }, 403);
  const body = (await request.json().catch(() => null)) || {};
  const ip = requestIp(request);

  switch (url.pathname) {
    case '/api/record': {
      const session = await getSession(store, auth, request);
      if (!session) return json({ err: 'signed-out' }, 401);
      if (!Array.isArray(body.deeds) || body.deeds.length > MAX_DEEDS) return json({ err: 'invalid-record' }, 400);
      const rows = body.deeds.filter((d) => d && DEED_IDS.includes(d.id) && isDay(text(d.day))).map((d) => [d.day, d.id]);
      if (rows.length) {
        await db.prepare("INSERT OR IGNORE INTO deeds (user_id, day, id) SELECT ?, json_extract(value, '$[0]'), json_extract(value, '$[1]') FROM json_each(?)")
          .bind(session.user.id, JSON.stringify(rows)).run();
      }
      return json({ ready: true, user: session.user, deeds: await deeds(session.user) }, 200, session.setCookie);
    }
    case '/api/auth/link': {
      const result = await requestMagicLink(store, auth, { email: text(body.email), origin: url.origin, ip, locale: text(body.lang) || undefined });
      const status = { ok: 200, 'invalid-email': 400, 'rate-limited': 429, 'send-failed': 502 }[result] || 503;
      return json(result === 'ok' ? { ok: true } : { err: result }, status);
    }
    case '/api/auth/code': {
      const r = await verifyCode(store, auth, { email: text(body.email), code: text(body.code), ip });
      return r.ok ? signedIn(r) : json({ err: r.result }, r.result === 'rate-limited' ? 429 : 400);
    }
    case '/api/auth/verify': {
      const r = await verifyMagicToken(store, auth, text(body.token));
      return r.ok ? signedIn(r) : json({ err: r.reason }, 400);
    }
    case '/api/auth/logout':
      return json({ ok: true }, 200, (await destroySession(store, auth, request)).clearCookie);
  }
  return json({ err: 'not-found' }, 404);
}
