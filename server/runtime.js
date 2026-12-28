import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DATA_DIR = path.resolve(process.env.DATA_DIR || 'data');
export const WEB_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');

// O contêiner liga como root só para acertar o dono da pasta de dados. Depois disso
// o processo vira um usuário comum (1000) e não consegue mais voltar.
export function dropPrivileges() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (process.env.IN_DOCKER !== '1' || process.getuid?.() !== 0) return;
  const uid = Number(process.env.APP_UID || 1000);
  const own = (target) => {
    const stat = fs.lstatSync(target);
    if (stat.isSymbolicLink()) return;
    if (stat.uid !== uid || stat.gid !== uid) fs.chownSync(target, uid, uid);
    if (stat.isDirectory()) for (const name of fs.readdirSync(target)) own(path.join(target, name));
  };
  own(DATA_DIR);
  process.setgroups([]);
  process.setgid(uid);
  process.setuid(uid);
  process.umask(0o077);
}
