// Lê a pasta web inteira para a memória ao ligar: não existe caminho de arquivo vindo da rede.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webmanifest': 'application/manifest+json; charset=utf-8', '.woff2': 'font/woff2',
};

export function loadStatic(root) {
  const files = new Map();
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (TYPES[path.extname(entry.name)]) files.set('/' + path.relative(root, full).split(path.sep).join('/'), fs.readFileSync(full));
    }
  };
  walk(root);
  const scripts = [...files.keys()].filter((f) => f.endsWith('.js'));
  const page = files.get('/index.html').toString('utf8')
    .replace('<!--preload-->', scripts.map((f) => `<link rel="modulepreload" href="${f}">`).join(''));
  files.set('/index.html', Buffer.from(page));

  const out = new Map();
  for (const [name, body] of files) {
    const ext = path.extname(name);
    out.set(name, {
      type: TYPES[ext],
      body,
      gzip: ['.png', '.woff2'].includes(ext) ? null : gzipSync(body, { level: 9 }),
      etag: `"${createHash('sha256').update(body).digest('base64url').slice(0, 20)}"`,
    });
  }
  out.set('/', out.get('/index.html'));
  return out;
}
