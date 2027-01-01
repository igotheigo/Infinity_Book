import fs from 'node:fs';
import path from 'node:path';
import { SystemDb, BookDb, BadOp, ID, imageType } from './db.js';
import { hashPassword, checkPassword, newToken, hashToken, provisionalPassword, LoginLimiter } from './auth.js';
import { loadStatic } from './static.js';

const SESSION_MS = 90 * 86400e3;
const COOKIE = 'infinity_book';
const USERNAME = /^[a-z0-9][a-z0-9._-]{1,30}$/;

class HttpError extends Error {
  constructor(status, message, extra) { super(message); this.status = status; this.extra = extra; }
}
const fail = (status, message, extra) => { throw new HttpError(status, message, extra); };

const HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' blob: data:; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
};

export function createApp({ dataDir, webDir }) {
  const system = new SystemDb(dataDir);
  const web = loadStatic(webDir);
  const limiter = new LoginLimiter();
  const books = new Map();

  const bookFile = (userId) => path.join(dataDir, 'users', userId, 'book.db');
  const book = (userId) => {
    if (!ID.test(userId)) throw new Error('usuário inválido');
    if (!books.has(userId)) books.set(userId, new BookDb(bookFile(userId)));
    return books.get(userId);
  };

  const publicUser = (u) => ({ id: u.id, username: u.username, name: u.name, admin: Boolean(u.is_admin), mustChange: Boolean(u.must_change) });
  const signupOpen = () => system.setting('signup', '0') === '1';

  function currentSession(req) {
    const raw = (req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(COOKIE + '='));
    if (!raw) return null;
    const token = hashToken(raw.slice(COOKIE.length + 1));
    const session = system.session(token);
    const now = Date.now();
    if (!session || now - session.seen_at > SESSION_MS) return null;
    if (now - session.seen_at > 3600e3) {
      system.touchSession(token, now);
      system.updateUser(session.user_id, { seen_at: now });
    }
    const user = system.userById(session.user_id);
    return user ? { token, user } : null;
  }
  function cookie(req, value, maxAge) {
    const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
    return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
  }
  function signIn(req, res, user) {
    const token = newToken();
    system.addSession(hashToken(token), user.id);
    system.updateUser(user.id, { seen_at: Date.now() });
    res.setHeader('Set-Cookie', cookie(req, token, SESSION_MS / 1000));
    return { user: publicUser(user) };
  }

  function readAccount(body) {
    const username = String(body.username || '').trim().toLowerCase();
    const name = cleanName(body.name);
    if (!USERNAME.test(username)) fail(400, 'O usuário precisa de 2 a 31 letras minúsculas ou números, sem espaço nem acento.');
    return { username, name };
  }
  const cleanName = (value) => {
    const name = String(value || '').replace(/\s+/g, ' ').trim();
    if (!name || name.length > 60) fail(400, 'Escreva o nome que vai aparecer no painel.');
    return name;
  };
  const cleanPassword = (value) => {
    const password = String(value || '');
    if (password.length < 8 || password.length > 200) fail(400, 'A senha precisa ter pelo menos 8 caracteres.');
    return password;
  };

  const routes = {
    'GET /api/health': () => ({ ok: true }),

    'GET /api/session': ({ req }) => {
      const s = currentSession(req);
      return { user: s ? publicUser(s.user) : null, setup: system.countUsers() === 0, signup: signupOpen() };
    },
    'POST /api/setup': async ({ req, res, body }) => {
      if (system.countUsers()) fail(409, 'A primeira conta já foi criada. Entre com ela.');
      const account = readAccount(body);
      const pass = await hashPassword(cleanPassword(body.password));
      const user = system.addUser({ ...account, pass, isAdmin: true, onlyIfEmpty: true });
      if (!user) fail(409, 'A primeira conta já foi criada. Entre com ela.');
      return signIn(req, res, user);
    },
    'POST /api/signup': async ({ req, res, body }) => {
      if (!signupOpen()) fail(403, 'A criação de contas está fechada. Peça para quem administra criar a sua.');
      const account = readAccount(body);
      const password = cleanPassword(body.password);
      if (system.userByName(account.username)) fail(409, 'Esse usuário já existe. Escolha outro.');
      return signIn(req, res, system.addUser({ ...account, pass: await hashPassword(password) }));
    },
    'POST /api/login': async ({ req, res, body }) => {
      const username = String(body.username || '').trim().toLowerCase().slice(0, 60);
      const from = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
      const key = `${username}|${from}`;
      const wait = limiter.waitSeconds(key);
      if (wait) fail(429, `Muitas tentativas. Espere ${Math.ceil(wait / 60)} min e tente de novo.`);
      const user = system.userByName(username);
      if (!(await checkPassword(String(body.password || '').slice(0, 200), user?.pass))) {
        limiter.fail(key);
        fail(401, 'Usuário ou senha não conferem.');
      }
      limiter.ok(key);
      return signIn(req, res, user);
    },
    'POST /api/logout': ({ req, res }) => {
      const s = currentSession(req);
      if (s) system.dropSession(s.token);
      res.setHeader('Set-Cookie', cookie(req, '', 0));
      return { ok: true };
    },

    'GET /api/state': ({ user, url }) => book(user.id).state(Number(url.searchParams.get('since')) || 0),
    'POST /api/ops': ({ user, body }) => book(user.id).apply(body.ops),
    'GET /api/export': ({ user, res }) => {
      const day = new Date().toLocaleDateString('sv-SE', { timeZone: process.env.TZ || 'America/Sao_Paulo' });
      res.setHeader('Content-Disposition', `attachment; filename="infinity-book-${user.username}-${day}.json"`);
      return { app: 'infinity-book', version: 1, name: user.name, ...book(user.id).export() };
    },
    'POST /api/import': ({ user, body }) => {
      if (body.app !== 'infinity-book') fail(400, 'Este arquivo não é uma cópia do Infinity Book.');
      const dir = path.join(dataDir, 'users', user.id);
      const before = path.join(dir, `antes-de-importar-${Date.now()}.db`);
      book(user.id).copyTo(before);
      const count = book(user.id).import(body);
      return { count };
    },

    'PATCH /api/account': async ({ user, token, body }) => {
      if (body.name !== undefined) system.updateUser(user.id, { name: cleanName(body.name) });
      if (body.password !== undefined) {
        const key = `senha|${user.id}`;
        if (limiter.waitSeconds(key)) fail(429, 'Muitas tentativas. Espere alguns minutos.');
        if (!(await checkPassword(String(body.current || ''), user.pass))) {
          limiter.fail(key);
          fail(400, 'A senha atual não confere.');
        }
        limiter.ok(key);
        system.updateUser(user.id, { pass: await hashPassword(cleanPassword(body.password)), must_change: 0 });
        system.dropSessions(user.id, token);
      }
      return { user: publicUser(system.userById(user.id)) };
    },
    'POST /api/account/logout-others': ({ user, token }) => { system.dropSessions(user.id, token); return { ok: true }; },

    'GET /api/admin': ({ admin }) => {
      admin();
      return { signup: signupOpen(), users: system.users().map((u) => ({ ...publicUser(u), createdAt: u.created_at, seenAt: u.seen_at })) };
    },
    'POST /api/admin/signup': ({ admin, body }) => { admin(); system.setSetting('signup', body.open ? '1' : '0'); return { signup: signupOpen() }; },
    'POST /api/admin/users': async ({ admin, body }) => {
      admin();
      const account = readAccount(body);
      if (system.userByName(account.username)) fail(409, 'Esse usuário já existe. Escolha outro.');
      const password = provisionalPassword();
      const user = system.addUser({ ...account, pass: await hashPassword(password), mustChange: true });
      return { user: publicUser(user), password };
    },
    'POST /api/admin/reset': async ({ admin, body }) => {
      admin();
      const target = system.userById(String(body.id || '')) || fail(404, 'Conta não encontrada.');
      const password = provisionalPassword();
      system.updateUser(target.id, { pass: await hashPassword(password), must_change: 1 });
      system.dropSessions(target.id);
      return { password };
    },
    'POST /api/admin/remove': ({ admin, user, body }) => {
      admin();
      const target = system.userById(String(body.id || '')) || fail(404, 'Conta não encontrada.');
      if (target.id === user.id) fail(400, 'Você não pode remover a própria conta.');
      if (String(body.confirm || '').trim().toLowerCase() !== target.username.toLowerCase()) fail(400, 'O nome de usuário digitado não confere.');
      books.get(target.id)?.close();
      books.delete(target.id);
      system.removeUser(target.id);
      // O livro da pessoa vai para uma lixeira no servidor em vez de sumir na hora.
      const from = path.join(dataDir, 'users', target.id);
      if (fs.existsSync(from)) {
        fs.mkdirSync(path.join(dataDir, 'removidos'), { recursive: true });
        fs.renameSync(from, path.join(dataDir, 'removidos', `${target.username}-${Date.now()}`));
      }
      return { ok: true };
    },
  };
  const OPEN = new Set(['GET /api/health', 'GET /api/session', 'POST /api/setup', 'POST /api/signup', 'POST /api/login', 'POST /api/logout']);
  const WHILE_PROVISIONAL = new Set(['PATCH /api/account']);

  async function api(req, res, url) {
    if (req.method !== 'GET') {
      // Só o próprio painel manda este cabeçalho; outro site não consegue.
      if (req.headers['x-infinity'] !== '1') fail(403, 'Pedido recusado.');
      if (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin') fail(403, 'Pedido recusado.');
    }
    const name = `${req.method} ${url.pathname}`;
    const ctx = { req, res, url };
    if (!OPEN.has(name)) {
      const s = currentSession(req) || fail(401, 'Sua sessão terminou. Entre de novo.');
      if (s.user.must_change && !WHILE_PROVISIONAL.has(name)) fail(403, 'Troque a senha provisória para continuar.');
      Object.assign(ctx, s, { admin: () => s.user.is_admin || fail(403, 'Só quem administra pode fazer isso.') });
    }

    if (name === 'POST /api/files') {
      const bytes = await readBody(req, 6 * 1024 * 1024);
      const mime = imageType(bytes) || fail(400, 'Use uma foto em JPG, PNG ou WebP.');
      return { id: book(ctx.user.id).addFile(mime, bytes) };
    }
    if (req.method === 'GET' && url.pathname.startsWith('/api/files/')) {
      const file = book(ctx.user.id).file(url.pathname.slice(11)) || fail(404, 'Foto não encontrada.');
      res.writeHead(200, { 'Content-Type': file.mime, 'Cache-Control': 'private, max-age=31536000, immutable' });
      res.end(file.bytes);
      return undefined;
    }

    const route = routes[name] || fail(404, 'Endereço não encontrado.');
    if (req.method !== 'GET') {
      const raw = await readBody(req, name === 'POST /api/import' ? 150 * 1024 * 1024 : 4 * 1024 * 1024);
      try { ctx.body = raw.length ? JSON.parse(raw.toString('utf8')) : {}; } catch { fail(400, 'Pedido inválido.'); }
      if (!ctx.body || typeof ctx.body !== 'object') fail(400, 'Pedido inválido.');
    }
    return route(ctx);
  }

  function serveStatic(req, res, url) {
    const file = web.get(url.pathname);
    if (!file) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Página não encontrada.'); return; }
    const headers = { 'Content-Type': file.type, 'Cache-Control': 'no-cache', ETag: file.etag, Vary: 'Accept-Encoding' };
    if (req.headers['if-none-match'] === file.etag) { res.writeHead(304, headers); res.end(); return; }
    const zip = file.gzip && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    if (zip) headers['Content-Encoding'] = 'gzip';
    const body = zip ? file.gzip : file.body;
    headers['Content-Length'] = body.length;
    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
  }

  async function handler(req, res) {
    for (const [key, value] of Object.entries(HEADERS)) res.setHeader(key, value);
    let url;
    try { url = new URL(req.url, 'http://painel'); } catch { res.writeHead(400); res.end(); return; }
    if (!url.pathname.startsWith('/api/')) {
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return; }
      serveStatic(req, res, url);
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    try {
      const result = await api(req, res, url);
      if (result === undefined) return;
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(result));
    } catch (error) {
      let status = error.status || (error instanceof BadOp ? 400 : 500);
      if (status === 500) console.error(new Date().toISOString(), req.method, url.pathname, error);
      if (res.headersSent) { res.destroy(); return; }
      if (error.closeAfter) res.setHeader('Connection', 'close');
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: status === 500 ? 'Algo falhou no servidor. Tente de novo.' : error.message }));
    }
  }

  function readBody(req, limit) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      let size = 0;
      const tooBig = () => { const e = new HttpError(413, 'Arquivo grande demais.'); e.closeAfter = true; reject(e); req.resume(); };
      if (Number(req.headers['content-length']) > limit) { tooBig(); return; }
      req.on('data', (chunk) => {
        size += chunk.length;
        if (size > limit) { req.removeAllListeners('data'); tooBig(); } else chunks.push(chunk);
      });
      req.on('end', () => resolve(Buffer.concat(chunks)));
      req.on('error', reject);
    });
  }

  // Cópia diária de tudo em data/backups/<dia>, com os últimos 7 dias guardados.
  function backup(day) {
    const root = path.join(dataDir, 'backups');
    const target = path.join(root, day);
    if (fs.existsSync(target)) return false;
    const temp = path.join(root, `.${day}`);
    fs.rmSync(temp, { recursive: true, force: true });
    fs.mkdirSync(temp, { recursive: true });
    system.db.prepare('VACUUM INTO ?').run(path.join(temp, 'system.db'));
    for (const user of system.users()) {
      if (!fs.existsSync(bookFile(user.id))) continue;
      book(user.id).purge();
      book(user.id).copyTo(path.join(temp, `${user.username}.${user.id}.db`));
    }
    system.dropOldSessions(Date.now() - SESSION_MS);
    fs.renameSync(temp, target);
    for (const old of fs.readdirSync(root).filter((d) => /^\d{4}-\d\d-\d\d$/.test(d)).sort().slice(0, -7)) {
      fs.rmSync(path.join(root, old), { recursive: true, force: true });
    }
    return true;
  }

  return {
    handler, backup, system, book,
    close() { for (const b of books.values()) b.close(); system.close(); },
  };
}
