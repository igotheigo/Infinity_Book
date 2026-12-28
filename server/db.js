// Dois tipos de banco:
//   system.db               contas e sessões
//   users/<id>/book.db      tudo de UMA pessoa. Cada conta tem o seu arquivo, então
//                           nenhuma consulta de um usuário consegue tocar nos dados de outro.
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const PRAGMAS = 'PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;';

export class SystemDb {
  constructor(dataDir) {
    this.dataDir = dataDir;
    fs.mkdirSync(path.join(dataDir, 'users'), { recursive: true });
    this.db = new DatabaseSync(path.join(dataDir, 'system.db'));
    this.db.exec(PRAGMAS);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL UNIQUE COLLATE NOCASE,
        name TEXT NOT NULL,
        pass TEXT NOT NULL,
        is_admin INTEGER NOT NULL DEFAULT 0,
        must_change INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        seen_at INTEGER
      );
      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at INTEGER NOT NULL,
        seen_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
      CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    `);
  }
  close() { this.db.close(); }

  setting(key, fallback = null) {
    return this.db.prepare('SELECT value FROM settings WHERE key=?').get(key)?.value ?? fallback;
  }
  setSetting(key, value) {
    this.db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key, String(value));
  }
  countUsers() { return this.db.prepare('SELECT COUNT(*) n FROM users').get().n; }
  countAdmins() { return this.db.prepare('SELECT COUNT(*) n FROM users WHERE is_admin=1').get().n; }
  users() { return this.db.prepare('SELECT id,username,name,is_admin,must_change,created_at,seen_at FROM users ORDER BY created_at').all(); }
  userByName(username) { return this.db.prepare('SELECT * FROM users WHERE username=?').get(username); }
  userById(id) { return this.db.prepare('SELECT * FROM users WHERE id=?').get(id); }

  addUser({ username, name, pass, isAdmin = false, mustChange = false, onlyIfEmpty = false }) {
    const id = randomUUID();
    const args = [id, username, name, pass, isAdmin ? 1 : 0, mustChange ? 1 : 0, Date.now()];
    // A checagem e a gravação são um comando só: duas pessoas abrindo a primeira
    // tela juntas não viram duas administradoras.
    const sql = onlyIfEmpty
      ? 'INSERT INTO users(id,username,name,pass,is_admin,must_change,created_at) SELECT ?,?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM users)'
      : 'INSERT INTO users(id,username,name,pass,is_admin,must_change,created_at) VALUES(?,?,?,?,?,?,?)';
    const { changes } = this.db.prepare(sql).run(...args);
    return changes ? this.userById(id) : null;
  }
  updateUser(id, fields) {
    const allowed = ['name', 'pass', 'must_change', 'seen_at', 'is_admin'];
    for (const [key, value] of Object.entries(fields)) {
      if (!allowed.includes(key)) throw new Error('campo inválido');
      this.db.prepare(`UPDATE users SET ${key}=? WHERE id=?`).run(value, id);
    }
  }
  removeUser(id) { this.db.prepare('DELETE FROM users WHERE id=?').run(id); }

  addSession(token, userId) {
    const now = Date.now();
    this.db.prepare('INSERT INTO sessions(token,user_id,created_at,seen_at) VALUES(?,?,?,?)').run(token, userId, now, now);
  }
  session(token) { return this.db.prepare('SELECT * FROM sessions WHERE token=?').get(token); }
  touchSession(token, now) { this.db.prepare('UPDATE sessions SET seen_at=? WHERE token=?').run(now, token); }
  dropSession(token) { this.db.prepare('DELETE FROM sessions WHERE token=?').run(token); }
  dropSessions(userId, exceptToken = '') { this.db.prepare('DELETE FROM sessions WHERE user_id=? AND token<>?').run(userId, exceptToken); }
  dropOldSessions(before) { this.db.prepare('DELETE FROM sessions WHERE seen_at<?').run(before); }
}

export const ID = /^[A-Za-z0-9_-]{2,80}$/;
const KIND = /^[a-z][a-z0-9_]{1,30}$/;
const MAX_DATA = 200 * 1024;

export class BadOp extends Error {}

export class BookDb {
  constructor(file) {
    fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(file);
    this.db.exec(PRAGMAS);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS items (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL,
        data TEXT NOT NULL,
        rev INTEGER NOT NULL,
        deleted INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS items_rev ON items(rev);
      CREATE TABLE IF NOT EXISTS files (
        id TEXT PRIMARY KEY, mime TEXT NOT NULL, bytes BLOB NOT NULL, created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value INTEGER NOT NULL);
      INSERT OR IGNORE INTO meta(key,value) VALUES('rev',0),('purged',0);
    `);
    this.q = {
      get: this.db.prepare('SELECT * FROM items WHERE id=?'),
      put: this.db.prepare(`INSERT INTO items(id,kind,data,rev,deleted,updated_at) VALUES(?,?,?,?,0,?)
        ON CONFLICT(id) DO UPDATE SET data=excluded.data, rev=excluded.rev, deleted=0, updated_at=excluded.updated_at`),
      mark: this.db.prepare('UPDATE items SET deleted=?, rev=?, updated_at=? WHERE id=?'),
      since: this.db.prepare('SELECT * FROM items WHERE rev>? ORDER BY rev'),
      live: this.db.prepare('SELECT * FROM items WHERE deleted=0 ORDER BY rev'),
      meta: this.db.prepare('SELECT value FROM meta WHERE key=?'),
      setMeta: this.db.prepare('UPDATE meta SET value=? WHERE key=?'),
    };
  }
  close() { this.db.close(); }
  get rev() { return this.q.meta.get('rev').value; }

  tx(fn) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const out = fn();
      this.db.exec('COMMIT');
      return out;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  static view(row) {
    return row.deleted
      ? { id: row.id, kind: row.kind, rev: row.rev, deleted: true }
      : { id: row.id, kind: row.kind, rev: row.rev, data: JSON.parse(row.data) };
  }

  state(since = 0) {
    // Se a lixeira já foi esvaziada depois do que o aparelho conhece, ele recebe tudo de novo.
    const full = !since || since < this.q.meta.get('purged').value || since > this.rev;
    const rows = full ? this.q.live.all() : this.q.since.all(since);
    return { rev: this.rev, full, items: rows.map(BookDb.view) };
  }

  apply(ops) {
    if (!Array.isArray(ops) || !ops.length || ops.length > 2000) throw new BadOp('lista de mudanças inválida');
    return this.tx(() => {
      let rev = this.rev;
      const now = Date.now();
      const touched = new Set();
      for (const op of ops) {
        if (!op || typeof op !== 'object' || !ID.test(op.id || '')) throw new BadOp('identificador inválido');
        const row = this.q.get.get(op.id);
        if (op.op === 'put') {
          if (!KIND.test(op.kind || '')) throw new BadOp('tipo inválido');
          if (row && row.kind !== op.kind) throw new BadOp('tipo não confere');
          this.q.put.run(op.id, op.kind, encode(op.data), ++rev, now);
        } else if (op.op === 'patch') {
          if (!row || row.deleted) continue; // apagado em outro aparelho: a remoção vale
          const data = JSON.parse(row.data);
          for (const [key, value] of Object.entries(plain(op.data))) {
            if (value === null) delete data[key];
            else data[key] = value;
          }
          this.q.put.run(op.id, row.kind, encode(data), ++rev, now);
        } else if (op.op === 'del' || op.op === 'restore') {
          if (!row) continue;
          this.q.mark.run(op.op === 'del' ? 1 : 0, ++rev, now, op.id);
        } else throw new BadOp('operação desconhecida');
        touched.add(op.id);
      }
      this.q.setMeta.run(rev, 'rev');
      return { rev, items: [...touched].map((id) => BookDb.view(this.q.get.get(id))) };
    });
  }

  addFile(mime, bytes) {
    const id = randomUUID();
    this.db.prepare('INSERT INTO files(id,mime,bytes,created_at) VALUES(?,?,?,?)').run(id, mime, bytes, Date.now());
    return id;
  }
  file(id) { return this.db.prepare('SELECT mime,bytes FROM files WHERE id=?').get(id); }

  export() {
    return {
      items: this.q.live.all().map(({ id, kind, data }) => ({ id, kind, data: JSON.parse(data) })),
      files: this.db.prepare('SELECT id,mime,bytes FROM files').all()
        .map((f) => ({ id: f.id, mime: f.mime, base64: Buffer.from(f.bytes).toString('base64') })),
    };
  }
  import({ items, files = [] }) {
    if (!Array.isArray(items) || !Array.isArray(files)) throw new BadOp('arquivo não reconhecido');
    return this.tx(() => {
      let rev = this.rev;
      const now = Date.now();
      for (const item of items) {
        if (!ID.test(item?.id || '') || !KIND.test(item?.kind || '')) throw new BadOp('arquivo não reconhecido');
        const row = this.q.get.get(item.id);
        if (row && row.kind !== item.kind) throw new BadOp('arquivo não reconhecido');
        this.q.put.run(item.id, item.kind, encode(item.data), ++rev, now);
      }
      const add = this.db.prepare('INSERT OR IGNORE INTO files(id,mime,bytes,created_at) VALUES(?,?,?,?)');
      for (const f of files) {
        const bytes = Buffer.from(String(f?.base64 || ''), 'base64');
        const mime = imageType(bytes);
        if (!ID.test(f?.id || '') || !mime) throw new BadOp('foto não reconhecida no arquivo');
        add.run(f.id, mime, bytes, now);
      }
      this.q.setMeta.run(rev, 'rev');
      return items.length;
    });
  }

  // Esvazia o que foi apagado há mais de 60 dias e as fotos que ninguém usa mais.
  purge(now = Date.now()) {
    const limit = now - 60 * 86400e3;
    this.tx(() => {
      const top = this.db.prepare('SELECT MAX(rev) r FROM items WHERE deleted=1 AND updated_at<?').get(limit).r;
      if (top) {
        this.db.prepare('DELETE FROM items WHERE deleted=1 AND updated_at<?').run(limit);
        this.q.setMeta.run(Math.max(top, this.q.meta.get('purged').value), 'purged');
      }
      this.db.prepare(`DELETE FROM files WHERE created_at<? AND NOT EXISTS (
        SELECT 1 FROM items WHERE instr(items.data, files.id) > 0)`).run(limit);
    });
  }
  copyTo(file) { this.db.prepare('VACUUM INTO ?').run(file); }
}

function plain(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new BadOp('conteúdo inválido');
  return data;
}
function encode(data) {
  const text = JSON.stringify(plain(data));
  if (text.length > MAX_DATA) throw new BadOp('texto grande demais');
  return text;
}

// Confere os primeiros bytes: vale o que o arquivo é, não o que ele diz ser.
export function imageType(b) {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.length > 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}
