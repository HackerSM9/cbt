import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { Buffer } from 'node:buffer';

const COOKIE = '__Host-cbt_session';
const TTL = 14 * 24 * 60 * 60;
const MAX_BODY = 4096;
const USERNAME = /^[a-z0-9][a-z0-9_-]{2,31}$/;
const HASH = /^s1:([0-9a-f]{32}):([0-9a-f]{64})$/;
const DUMMY_HASH = `s1:${'0'.repeat(32)}:${'0'.repeat(64)}`;

class RequestError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function json(status, body, headers = {}) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers } });
}

function digest(value) { return createHash('sha256').update(value).digest('hex'); }
function randomHex(bytes) { return randomBytes(bytes).toString('hex'); }

// OWASP's scrypt parameter set using ~32 MiB. This is a deployment candidate;
// benchmark the actual Workers Free runtime before enabling public signup.
function derive(password, salt) {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 32, { N: 32768, r: 8, p: 3, maxmem: 48 * 1024 * 1024 }, (err, value) => {
      if (err) reject(err);
      else resolve(value);
    });
  });
}

async function hashPassword(password) {
  const salt = randomBytes(16);
  const derived = await derive(password, salt);
  return `s1:${salt.toString('hex')}:${derived.toString('hex')}`;
}

async function verifyPassword(password, stored) {
  const [, salt, expected] = HASH.exec(stored) || [];
  if (!salt) throw new Error('Unsupported password hash');
  return timingSafeEqual(await derive(password, Buffer.from(salt, 'hex')), Buffer.from(expected, 'hex'));
}

function sessionToken(request) {
  const value = request.headers.get('Cookie')?.split(';').map(part => part.trim()).find(part => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  return /^[0-9a-f]{64}$/.test(value || '') ? value : null;
}

function cookie(token, maxAge = TTL) {
  return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

async function input(request) {
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new RequestError(415, 'Send JSON.');
  }
  if (!request.body || Number(request.headers.get('Content-Length')) > MAX_BODY) throw new RequestError(400, 'Invalid request body.');
  const reader = request.body.getReader();
  const buffer = new Uint8Array(MAX_BODY);
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    if (size + value.length > MAX_BODY) {
      await reader.cancel();
      throw new RequestError(413, 'Request is too large.');
    }
    buffer.set(value, size);
    size += value.length;
  }
  try {
    const body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, size)));
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error();
    return body;
  } catch { throw new RequestError(400, 'Invalid request body.'); }
}

function usernameOf(value) {
  const username = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!USERNAME.test(username)) throw new RequestError(400, 'Use 3–32 letters, numbers, underscores or hyphens. Start with a letter or number.');
  return username;
}

function passwordOf(value, newPassword) {
  if (typeof value !== 'string' || value.length === 0 || Buffer.byteLength(value, 'utf8') > 256) {
    throw new RequestError(400, 'Enter a password of at most 256 UTF-8 bytes.');
  }
  if (newPassword && [...value].length < 15) throw new RequestError(400, 'Use a password with at least 15 characters.');
  return value;
}

async function rateLimit(binding, key) {
  const { success } = await binding.limit({ key });
  if (!success) throw new RequestError(429, 'Too many attempts. Try again in a minute.');
}

const insertSession = (db, token, userId, version) => db.prepare(`INSERT INTO sessions (token_hash, user_id, credential_version, expires_at)
  SELECT ?, id, credential_version, ? FROM users WHERE id = ? AND credential_version = ?`)
  .bind(digest(token), Date.now() + TTL * 1000, userId, version);

async function session(request, db) {
  const token = sessionToken(request);
  const user = token ? await db.prepare(`SELECT users.username FROM sessions
    JOIN users ON users.id = sessions.user_id AND users.credential_version = sessions.credential_version
    WHERE sessions.token_hash = ? AND sessions.expires_at > ?`)
    .bind(digest(token), Date.now()).first() : null;
  return json(200, { user: user || null });
}

async function signup(db, username, password) {
  const userId = randomUUID();
  const token = randomHex(32);
  const recoveryCode = randomHex(16);
  const passwordHash = await hashPassword(password);
  const [insert] = await db.batch([
    db.prepare(`INSERT INTO users (id, username, password_hash, recovery_hash, created_at)
      VALUES (?, ?, ?, ?, ?) ON CONFLICT(username) DO NOTHING`)
      .bind(userId, username, passwordHash, digest(recoveryCode), Date.now()),
    insertSession(db, token, userId, 1),
  ]);
  if (!insert.meta.changes) throw new RequestError(409, 'That username is unavailable.');
  return json(201, { user: { username }, recoveryCode }, { 'Set-Cookie': cookie(token) });
}

async function login(db, username, password) {
  const user = await db.prepare('SELECT id, password_hash, credential_version FROM users WHERE username = ?').bind(username).first();
  const valid = await verifyPassword(password, user?.password_hash ?? DUMMY_HASH);
  if (!user || !valid) throw new RequestError(401, 'Incorrect username or password.');
  const token = randomHex(32);
  // Conditional insert also rejects credentials replaced during verification.
  const insert = await insertSession(db, token, user.id, user.credential_version).run();
  if (!insert.meta.changes) throw new RequestError(401, 'Incorrect username or password.');
  return json(200, { user: { username } }, { 'Set-Cookie': cookie(token) });
}

async function recover(db, username, password, suppliedCode) {
  const code = typeof suppliedCode === 'string' ? suppliedCode.trim().toLowerCase() : '';
  if (!/^[0-9a-f]{32}$/.test(code)) throw new RequestError(401, 'Incorrect username or recovery code.');
  const codeHash = digest(code);
  const user = await db.prepare('SELECT id FROM users WHERE username = ? AND recovery_hash = ?').bind(username, codeHash).first();
  if (!user) throw new RequestError(401, 'Incorrect username or recovery code.');
  const passwordHash = await hashPassword(password);
  const recoveryCode = randomHex(16);
  // A concurrent reset can consume a recovery code only once. Bumping the
  // version makes every existing session invalid even before cleanup.
  const update = await db.prepare(`UPDATE users SET password_hash = ?, recovery_hash = ?, credential_version = credential_version + 1
    WHERE id = ? AND recovery_hash = ?`).bind(passwordHash, digest(recoveryCode), user.id, codeHash).run();
  if (!update.meta.changes) throw new RequestError(401, 'Incorrect username or recovery code.');
  return json(200, { recoveryCode }, { 'Set-Cookie': cookie('', 0) });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/auth/')) return json(404, { error: 'Not found.' });
    if (env.AUTH_ENABLED !== '1' || (env.AUTH_TEST_IP && request.headers.get('CF-Connecting-IP') !== env.AUTH_TEST_IP)) {
      return json(503, { error: 'Username accounts are not available on this site yet.' });
    }
    const action = url.pathname.slice('/api/auth/'.length);
    const expectedMethod = action === 'session' ? 'GET' : 'POST';
    if (!['session', 'logout', 'login', 'signup', 'recover'].includes(action)) return json(404, { error: 'Not found.' });
    if (request.method !== expectedMethod) return json(405, { error: 'Method not allowed.' }, { Allow: expectedMethod });
    if (expectedMethod === 'POST' && request.headers.get('Origin') !== url.origin) return json(403, { error: 'Request not allowed.' });
    try {
      if (action === 'session') return await session(request, env.DB);
      if (action === 'logout') {
        const token = sessionToken(request);
        if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(digest(token)).run();
        return json(200, {}, { 'Set-Cookie': cookie('', 0) });
      }
      await rateLimit(env.AUTH_IP_LIMIT, `credentials:${request.headers.get('CF-Connecting-IP') || 'local'}`);
      const body = await input(request);
      const username = usernameOf(body.username);
      await rateLimit(env.AUTH_USER_LIMIT, `${action}:${username}`);
      const password = passwordOf(body.password, action !== 'login');
      if (action === 'signup') return await signup(env.DB, username, password);
      if (action === 'recover') return await recover(env.DB, username, password, body.recoveryCode);
      return await login(env.DB, username, password);
    } catch (error) {
      if (error instanceof RequestError) return json(error.status, { error: error.message }, error.status === 429 ? { 'Retry-After': '60' } : {});
      // Do not log request bodies, credentials or database values.
      console.error('Account handler failed', action, error?.name ?? 'Error');
      return json(500, { error: 'Accounts are temporarily unavailable. Please try again later.' });
    }
  },
  async scheduled(_event, env) {
    if (env.AUTH_ENABLED !== '1') return;
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash IN (SELECT token_hash FROM sessions WHERE expires_at <= ? ORDER BY expires_at LIMIT 5000)')
      .bind(Date.now()).run();
  },
};
