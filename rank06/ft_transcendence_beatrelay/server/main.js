import Fastify from 'fastify';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { checkPassword, openStore, passwordHash, sessionSeconds } from './store.js';
import { attachRooms } from './rooms.js';
import { emailOK, nickOK, passwordOK } from '../shared/validation.js';

const data = process.env.DATA_DIR || 'data';
const tls = join(data, 'tls');
const app = Fastify({
  bodyLimit: 2048,
  https: {
    key: readFileSync(join(tls, 'server.key')),
    cert: readFileSync(join(tls, 'server.crt'))
  }
});
const store = openStore(data);
const relay = attachRooms(app.server, store);
const attempts = new Map();
const dummyHash = await passwordHash('unused verification key');
const cookieAttrs = '; Path=/; HttpOnly; Secure; SameSite=Strict';

app.addHook('onRequest', async (req, reply) => {
  reply.header('X-Content-Type-Options', 'nosniff');
  reply.header('Referrer-Policy', 'same-origin');
  reply.header(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self' wss://" +
      req.headers.host +
      "; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"
  );
  if (req.url.startsWith('/api/')) reply.header('Cache-Control', 'no-store');
  if (req.method === 'POST' && req.headers.origin !== 'https://' + req.headers.host)
    return reply.code(403).send({ error: 'このページを開き直してください。' });
});

const index = readFileSync('dist/index.html');
const local = readFileSync('dist/local.html');
const online = readFileSync('dist/online.html');
const notices = readFileSync('dist/third-party.txt');
app.get('/third-party.txt', (_, reply) => reply.type('text/plain; charset=utf-8').send(notices));
app.get('/', (_, reply) => reply.type('text/html; charset=utf-8').send(local));
app.get('/online', (_, reply) => reply.header('Cache-Control','no-cache').type('text/html; charset=utf-8').send(online));
app.get('/account', (_,reply)=>reply.type('text/html; charset=utf-8').send(index));
app.get('/healthz', () => ({ ok: true }));
for (const file of readdirSync('dist/assets')) {
  const bytes = readFileSync(join('dist/assets', file));
  const type = file.endsWith('.css') ? 'text/css' : 'application/javascript';
  app.get('/assets/' + file, (_, reply) => reply.header('Cache-Control','no-cache').type(type).send(bytes));
}

app.get('/api/me', (req) => ({ user: store.current(req.headers.cookie) ?? null }));
for (const mode of ['login', 'register']) {
  app.post('/api/' + mode, async (req, reply) => {
    const { email, name, password } = req.body ?? {};
    const now = Date.now();
    const recent = (attempts.get(req.ip) || []).filter((t) => now - t < 600000);
    if (recent.length >= 35) return reply.code(429).send({ error: '少し時間を空けてお試しください。' });
    attempts.set(req.ip, [...recent, now]);
    if (!emailOK(email) || !passwordOK(password) || (mode === 'register' && !nickOK(name)))
      return reply.code(400).send({ error: 'メール、パスワード、呼び名の入力を確認してください。' });
    const address = email.trim().toLowerCase();
    let user;
    if (mode === 'register') {
      user = store.register(address, name, await passwordHash(password));
      if (!user) return reply.code(409).send({ error: 'このメールアドレスは登録済みです。' });
    } else {
      const record = store.byEmail(address);
      const valid = await checkPassword(password, record?.password ?? dummyHash);
      if (!record || !valid)
        return reply.code(401).send({ error: 'メールアドレスかパスワードが違います。' });
      user = { id: record.id, name: record.name };
    }
    reply.header(
      'Set-Cookie',
      'relay=' + store.session(user.id) + cookieAttrs + '; Max-Age=' + sessionSeconds
    );
    return { user };
  });
}
app.post('/api/logout', (req, reply) => {
  const user = store.current(req.headers.cookie);
  store.logout(req.headers.cookie);
  if (user) relay.revoke(user.id);
  return reply.header('Set-Cookie', 'relay=' + cookieAttrs + '; Max-Age=0').send({ ok: true });
});
app.get('/api/stats', (req, reply) => {
  const user = store.current(req.headers.cookie);
  return user ? store.stats(user.id) : reply.code(401).send({ error: 'ログインしてください。' });
});
await app.ready();
app.server.listen(Number(process.env.PORT || 8443), process.env.BIND_HOST || '0.0.0.0', () => {
  console.log('Beat Relay ready on HTTPS port ' + app.server.address().port);
});
