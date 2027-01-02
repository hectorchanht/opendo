// Dawn Publish at the edge: a repo-only file must answer 404, a site page must not.
// CI checks this on the deployed site, after the push. This is the same rule before it.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

// Pages bundles the JSON imports; Node alone refuses them, so the test bundles the same way.
const { outputFiles } = await build({
  entryPoints: [fileURLToPath(new URL('../functions/_middleware.js', import.meta.url))], bundle: true, format: 'esm', write: false,
});
const { isPublic, onRequest } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

/** What the edge does with a path: `next` means the file or function behind it is served. */
async function ask(path, method = 'GET') {
  const asked = [];
  const res = await onRequest({
    request: new Request('https://opendo.test' + path, { method }),
    env: { ASSETS: { fetch: async (url) => { asked.push(url.pathname); return new Response('the not-found page'); } } },
    next: async () => new Response('next'),
  });
  return { status: res.status, body: await res.text(), headers: res.headers, asked };
}

test('no repo-only file is public', async () => {
  const files = execFileSync('git', ['ls-files', '-z'], { cwd: new URL('..', import.meta.url), encoding: 'utf8' }).split('\0').filter(Boolean);
  const repoOnly = files.filter((f) => /^(\.|functions\/|scripts\/|test\/)|\.(md|sql)$|^(_routes|dawn-publish)\.json$/.test(f));
  for (const known of ['README.md', 'schema.sql', 'functions/_middleware.js', 'test/api.mjs']) assert.ok(repoOnly.includes(known), known);
  for (const file of repoOnly) {
    const path = new URL('/' + file, 'https://opendo.test').pathname;
    const { status, body, asked } = await ask(path);
    assert.deepEqual([status, body, asked], [404, 'the not-found page', ['/404']], path);
  }
});

test('another spelling of a repo-only path does not open it', async () => {
  for (const path of ['/schema.sql/', '/schema.sql.html', '/%73chema.sql', '/deeds.js/../schema.sql', '/deeds.js%2f..%2fschema.sql', '//schema.sql', '/SCHEMA.SQL',
    '/schema.sql?x=/deeds.js', '/test/index.html', '/api', '/apiary', '/.git/config']) {
    assert.equal((await ask(path)).status, 404, path);
  }
});

test('site pages, their other spellings and the API pass through', async () => {
  for (const path of ['/', '/index.html', '/?deed=thank', '/404', '/404.html', '/404/', '/deeds.js', '/sw.js', '/site.webmanifest', '/sitemap.xml', '/api/record', '/api/auth/link']) {
    const { status, body } = await ask(path);
    assert.deepEqual([status, body], [200, 'next'], path);
  }
  assert.equal(isPublic('/api/record'), false, 'the API passes as a function, not as a file');
});

test('the 404 is an uncached HTML page, and HEAD gets no body', async () => {
  const { headers } = await ask('/schema.sql');
  assert.match(headers.get('content-type'), /^text\/html/);
  assert.equal(headers.get('cache-control'), 'no-store');
  assert.equal(headers.get('x-content-type-options'), 'nosniff');
  const head = await ask('/schema.sql', 'HEAD');
  assert.deepEqual([head.status, head.body], [404, '']);
});
