// Senhas, sessões e limite de tentativas.
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);
const PARAMS = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scryptAsync(password.normalize('NFKC'), salt, 32, PARAMS);
  return `s1$${salt.toString('base64')}$${key.toString('base64')}`;
}

// Usado quando o usuário não existe: gasta o mesmo tempo de uma conferência real,
// para a resposta não entregar quais nomes estão cadastrados.
const DUMMY = `s1$${Buffer.alloc(16).toString('base64')}$${Buffer.alloc(32).toString('base64')}`;

export async function checkPassword(password, stored) {
  const [version, salt, key] = (stored || DUMMY).split('$');
  if (version !== 's1') return false;
  const expected = Buffer.from(key, 'base64');
  const got = await scryptAsync(String(password).normalize('NFKC'), Buffer.from(salt, 'base64'), 32, PARAMS);
  return timingSafeEqual(got, expected) && Boolean(stored);
}

export const newToken = () => randomBytes(32).toString('base64url');
export const hashToken = (token) => createHash('sha256').update(token).digest('base64url');

// Senha provisória fácil de ditar: sem letras que se confundem.
export function provisionalPassword() {
  const letters = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = randomBytes(12);
  let out = '';
  for (let i = 0; i < 12; i++) {
    if (i && i % 4 === 0) out += '-';
    out += letters[bytes[i] % letters.length];
  }
  return out;
}

export class LoginLimiter {
  constructor({ max = 8, windowMs = 10 * 60 * 1000 } = {}) {
    this.max = max;
    this.windowMs = windowMs;
    this.hits = new Map();
  }
  waitSeconds(key, now = Date.now()) {
    const entry = this.hits.get(key);
    if (!entry || now > entry.until) return 0;
    return entry.count >= this.max ? Math.ceil((entry.until - now) / 1000) : 0;
  }
  fail(key, now = Date.now()) {
    const entry = this.hits.get(key);
    if (!entry || now > entry.until) this.hits.set(key, { count: 1, until: now + this.windowMs });
    else entry.count += 1;
    if (this.hits.size > 5000) {
      for (const [k, v] of this.hits) if (now > v.until) this.hits.delete(k);
    }
  }
  ok(key) {
    this.hits.delete(key);
  }
}
