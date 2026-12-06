const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = name => readFileSync(join(__dirname, '..', name), 'utf8');
const origin = 'https://cbt.example';
const api = (action, options) => new Request(`${origin}/api/auth/${action}`, options);
const post = (action, body, requestOrigin = origin) => api(action, {
  method: 'POST', headers: { Origin: requestOrigin, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

async function worker() { return (await import('../worker/auth.mjs')).default; }

test('accounts are disabled by default without touching the database', async () => {
  const response = await (await worker()).fetch(api('session'), {});
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.match((await response.json()).error, /not available/);
});

test('a staging IP restriction blocks signup outside the test network', async () => {
  const server = await worker();
  const env = { AUTH_ENABLED: '1', AUTH_TEST_IP: '192.0.2.1' };
  assert.equal((await server.fetch(post('signup', {}), env)).status, 503);
  assert.equal((await server.fetch(api('session', { headers: { 'CF-Connecting-IP': '192.0.2.1' } }), env)).status, 200);
});

test('auth rejects cross-origin writes, incorrect methods and unknown routes', async () => {
  const server = await worker();
  const env = { AUTH_ENABLED: '1' };
  assert.equal((await server.fetch(post('logout', {}, 'https://other.example'), env)).status, 403);
  assert.equal((await server.fetch(api('signup'), env)).status, 405);
  assert.equal((await server.fetch(api('unknown'), env)).status, 404);
});

test('rate limits credentials before accessing the database', async () => {
  const server = await worker();
  const env = { AUTH_ENABLED: '1', AUTH_IP_LIMIT: { limit: async () => ({ success: false }) } };
  const response = await server.fetch(post('login', { username: 'student', password: 'a test password' }), env);
  assert.equal(response.status, 429);
  assert.equal(response.headers.get('retry-after'), '60');
});

test('malformed, oversized and too-short signup inputs are rejected before database writes', async () => {
  const server = await worker();
  const binding = { limit: async () => ({ success: true }) };
  const env = { AUTH_ENABLED: '1', AUTH_IP_LIMIT: binding, AUTH_USER_LIMIT: binding };
  assert.equal((await server.fetch(post('signup', { username: 'a@b', password: 'a valid passphrase' }), env)).status, 400);
  assert.equal((await server.fetch(post('signup', { username: 'student', password: 'short' }), env)).status, 400);
  assert.equal((await server.fetch(post('signup', { username: 'student', password: 'a'.repeat(5000) }), env)).status, 413);
});

test('browser account requests use the current host and do not bypass disabled accounts', async () => {
  const calls = [];
  const window = {};
  vm.runInNewContext(source('account-auth.js'), { window, fetch: async (url, options) => {
    calls.push([url, options]);
    return Response.json({ error: 'Username accounts are not available on this site yet.' }, { status: 503 });
  } });
  await assert.rejects(window.CBTAuth.request('session'), /not available/);
  assert.equal(calls[0][0], '/api/auth/session');
  assert.equal(calls[0][1].credentials, 'same-origin');
  assert.equal(calls[0][1].method, 'GET');
});
