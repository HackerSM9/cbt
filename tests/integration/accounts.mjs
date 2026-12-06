// Run only against Wrangler's local D1 and Workerd. All users are disposable.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const origin = 'http://localhost:8787';
const username = `test-${randomUUID().slice(0, 12)}`;
const password = 'temporary local test password';
const newPassword = 'another temporary test password';
async function call(action, body, cookie, expected = 200) {
  const options = {
    headers: { ...(cookie ? { Cookie: cookie } : {}), ...(body ? { Origin: origin, 'Content-Type': 'application/json' } : {}) },
    ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
  };
  const response = await fetch(`${origin}/api/auth/${action}`, options);
  const json = await response.json();
  assert.equal(response.status, expected, `${action}: ${JSON.stringify(json)}`);
  const setCookie = response.headers.get('set-cookie');
  return { json, setCookie, cookie: setCookie?.split(';')[0] };
}

assert.equal((await call('session')).json.user, null);
const created = await call('signup', { username: username.toUpperCase(), password }, null, 201);
assert.equal(created.json.user.username, username);
assert.match(created.json.recoveryCode, /^[0-9a-f]{32}$/);
assert.match(created.setCookie, /^__Host-cbt_session=[0-9a-f]{64}; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=/);
await call('signup', { username, password }, null, 409);
assert.equal((await call('session', null, created.cookie)).json.user.username, username);
await call('login', { username, password: 'wrong password' }, null, 401);
const login = await call('login', { username, password });
assert.notEqual(login.cookie, created.cookie);
await call('logout', {}, login.cookie);
assert.equal((await call('session', null, login.cookie)).json.user, null);
const reset = await call('recover', { username, password: newPassword, recoveryCode: created.json.recoveryCode });
assert.notEqual(reset.json.recoveryCode, created.json.recoveryCode);
await call('recover', { username, password: newPassword, recoveryCode: created.json.recoveryCode }, null, 401);
assert.equal((await call('session', null, created.cookie)).json.user, null);
await call('login', { username, password }, null, 401);
await call('login', { username, password: newPassword });
console.log('Local Worker + D1 signup, login, logout and one-time recovery passed.');
