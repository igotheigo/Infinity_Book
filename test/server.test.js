import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server/app.js';

const webDir = new URL('../web', import.meta.url).pathname;

async function start(t) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ib-'));
  const app = createApp({ dataDir, webDir });
  const server = http.createServer(app.handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(() => { server.closeAllConnections(); server.close(); app.close(); fs.rmSync(dataDir, { recursive: true, force: true }); });
  const client = () => {
    let cookie = '';
    const call = async (method, url, body, extra = {}) => {
      const res = await fetch(base + url, {
        method, headers: { 'X-Infinity': '1', cookie, ...(body && !Buffer.isBuffer(body) ? { 'Content-Type': 'application/json' } : {}), ...extra },
        body: body === undefined ? undefined : Buffer.isBuffer(body) ? body : JSON.stringify(body),
      });
      const set = res.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0];
      const type = res.headers.get('content-type') || '';
      return { status: res.status, headers: res.headers, set, body: type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer()) };
    };
    return Object.assign(call, { cookie: () => cookie });
  };
  return { client, app, dataDir, base };
}
const acc = (username, extra) => ({ username, name: username.toUpperCase(), password: 'senha-bem-boa', ...extra });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

test('a primeira conta administra e só pode ser criada uma vez', async (t) => {
  const { client } = await start(t);
  const a = client();
  assert.equal((await a('GET', '/api/session')).body.setup, true);
  const race = await Promise.all([client()('POST', '/api/setup', acc('um')), client()('POST', '/api/setup', acc('dois'))]);
  assert.deepEqual(race.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await a('GET', '/api/session')).body.setup, false);
});

test('cada pessoa só enxerga e só altera o próprio livro', async (t) => {
  const { client } = await start(t);
  const leo = client(); const ana = client(); const visitor = client();
  await leo('POST', '/api/setup', acc('leo'));
  const made = await leo('POST', '/api/admin/users', { username: 'ana', name: 'Ana' });
  assert.equal(made.status, 200);
  assert.equal((await ana('POST', '/api/login', { username: 'ana', password: made.body.password })).body.user.mustChange, true);
  assert.equal((await ana('GET', '/api/state')).status, 403, 'senha provisória não abre o livro');
  assert.equal((await ana('PATCH', '/api/account', { current: made.body.password, password: 'outra-senha-boa' })).status, 200);

  await leo('POST', '/api/ops', { ops: [{ op: 'put', id: 'segredo-1', kind: 'task', data: { title: 'do leo' } }] });
  const photo = await leo('POST', '/api/files', PNG);
  assert.equal(photo.status, 200);

  assert.deepEqual((await ana('GET', '/api/state')).body.items, []);
  assert.equal((await ana('GET', `/api/files/${photo.body.id}`)).status, 404);
  // Mesmo usando o mesmo identificador, a Ana grava no livro dela.
  await ana('POST', '/api/ops', { ops: [{ op: 'del', id: 'segredo-1' }, { op: 'put', id: 'segredo-1', kind: 'task', data: { title: 'da ana' } }] });
  assert.equal((await leo('GET', '/api/state')).body.items[0].data.title, 'do leo');
  assert.equal((await ana('GET', '/api/state')).body.items[0].data.title, 'da ana');
  assert.equal((await leo('GET', `/api/files/${photo.body.id}`)).headers.get('content-type'), 'image/png');

  for (const [m, u, b] of [['GET', '/api/admin'], ['POST', '/api/admin/users', { username: 'x1', name: 'X' }], ['POST', '/api/admin/reset', { id: 'x' }], ['POST', '/api/admin/remove', { id: 'x' }], ['POST', '/api/admin/signup', { open: true }]]) {
    assert.equal((await ana(m, u, b)).status, 403, u);
  }
  for (const [m, u] of [['GET', '/api/state'], ['POST', '/api/ops'], ['GET', '/api/export'], ['GET', `/api/files/${photo.body.id}`], ['GET', '/api/admin']]) {
    assert.equal((await visitor(m, u, m === 'POST' ? {} : undefined)).status, 401, u);
  }
});

test('mudanças: juntar campos, apagar, desfazer e buscar só o que mudou', async (t) => {
  const { client } = await start(t);
  const a = client();
  await a('POST', '/api/setup', acc('leo'));
  const put = await a('POST', '/api/ops', { ops: [{ op: 'put', id: 't1', kind: 'task', data: { title: 'x', due: '2027-01-05' } }, { op: 'put', id: 't2', kind: 'task', data: { title: 'y' } }] });
  await a('POST', '/api/ops', { ops: [{ op: 'patch', id: 't1', data: { done: true, due: null } }] });
  const delta = (await a('GET', `/api/state?since=${put.body.rev}`)).body;
  assert.equal(delta.full, false);
  assert.deepEqual(delta.items.map((i) => [i.id, i.data]), [['t1', { title: 'x', done: true }]]);
  await a('POST', '/api/ops', { ops: [{ op: 'del', id: 't1' }] });
  await a('POST', '/api/ops', { ops: [{ op: 'patch', id: 't1', data: { title: 'volta?' } }] });
  assert.deepEqual((await a('GET', '/api/state')).body.items.map((i) => i.id), ['t2'], 'editar algo apagado não traz de volta');
  await a('POST', '/api/ops', { ops: [{ op: 'restore', id: 't1' }] });
  assert.equal((await a('GET', '/api/state')).body.items.length, 2);
  const bad = await a('POST', '/api/ops', { ops: [{ op: 'put', id: 't3', kind: 'task', data: {} }, { op: 'put', id: 't1', kind: 'outro', data: {} }] });
  assert.equal(bad.status, 400);
  assert.equal((await a('GET', '/api/state')).body.items.length, 2, 'lote com erro não grava pela metade');
});

test('segurança: cabeçalho próprio, tentativas, cookie e arquivos', async (t) => {
  const { client, base } = await start(t);
  const a = client();
  await a('POST', '/api/setup', acc('leo'));
  assert.equal((await fetch(base + '/api/ops', { method: 'POST', headers: { cookie: a.cookie() }, body: '{}' })).status, 403);
  assert.equal((await a('POST', '/api/ops', { ops: [] }, { 'Sec-Fetch-Site': 'cross-site' })).status, 403);
  const https = await client()('POST', '/api/login', { username: 'LEO', password: 'senha-bem-boa' }, { 'X-Forwarded-Proto': 'https' });
  assert.match(https.set, /HttpOnly; SameSite=Strict; Max-Age=\d+; Secure/);
  for (let i = 0; i < 8; i++) assert.equal((await client()('POST', '/api/login', { username: 'leo', password: 'errada' })).status, 401);
  assert.equal((await client()('POST', '/api/login', { username: 'leo', password: 'senha-bem-boa' })).status, 429);
  assert.equal((await a('POST', '/api/files', Buffer.from('<svg onload=alert(1)>'))).status, 400);
  assert.equal((await a('POST', '/api/files', Buffer.alloc(7 * 1024 * 1024))).status, 413);
  for (const p of ['/../server/app.js', '/%2e%2e/package.json', '/..%2fserver/db.js', '/data/system.db']) assert.equal((await a('GET', p)).status, 404, p);
  const page = await a('GET', '/');
  assert.match(page.headers.get('content-security-policy'), /script-src 'self'/);
  assert.equal((await client()('POST', '/api/signup', acc('novo'))).status, 403, 'cadastro começa fechado');
});

test('trocar senha derruba os outros aparelhos; remover conta guarda o livro na lixeira', async (t) => {
  const { client, dataDir } = await start(t);
  const pc = client(); const phone = client(); const ana = client();
  await pc('POST', '/api/setup', acc('leo'));
  await phone('POST', '/api/login', { username: 'leo', password: 'senha-bem-boa' });
  assert.equal((await pc('PATCH', '/api/account', { current: 'errada', password: 'nova-senha-1' })).status, 400);
  assert.equal((await pc('PATCH', '/api/account', { current: 'senha-bem-boa', password: 'nova-senha-1' })).status, 200);
  assert.equal((await phone('GET', '/api/state')).status, 401);
  assert.equal((await pc('GET', '/api/state')).status, 200);
  await pc('POST', '/api/admin/signup', { open: true });
  const { body } = await ana('POST', '/api/signup', acc('ana'));
  await ana('POST', '/api/ops', { ops: [{ op: 'put', id: 'a1', kind: 'task', data: {} }] });
  assert.equal((await pc('POST', '/api/admin/remove', { id: body.user.id, confirm: 'errado' })).status, 400);
  assert.equal((await pc('POST', '/api/admin/remove', { id: body.user.id, confirm: 'ana' })).status, 200);
  assert.equal((await ana('GET', '/api/state')).status, 401);
  assert.equal(fs.readdirSync(path.join(dataDir, 'removidos')).length, 1);
});

test('exportar e importar levam itens e fotos para outra conta', async (t) => {
  const { client, app, dataDir } = await start(t);
  const a = client(); const b = client();
  await a('POST', '/api/setup', acc('leo'));
  const photo = (await a('POST', '/api/files', PNG)).body.id;
  await a('POST', '/api/ops', { ops: [{ op: 'put', id: 'b1', kind: 'book', data: { title: 'Dom Casmurro', cover: photo } }] });
  const copy = (await a('GET', '/api/export')).body;
  await a('POST', '/api/admin/signup', { open: true });
  await b('POST', '/api/signup', acc('ana'));
  assert.equal((await b('POST', '/api/import', { app: 'outro' })).status, 400);
  assert.equal((await b('POST', '/api/import', copy)).body.count, 1);
  assert.equal((await b('GET', '/api/state')).body.items[0].data.title, 'Dom Casmurro');
  assert.equal((await b('GET', `/api/files/${photo}`)).status, 200);
  assert.equal(app.backup('2026-12-27'), true);
  assert.equal(app.backup('2026-12-27'), false);
  for (let d = 1; d <= 9; d++) app.backup(`2027-01-0${d}`);
  assert.equal(fs.readdirSync(path.join(dataDir, 'backups')).length, 7);
});
