import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadStatic } from '../server/static.js';

const web = new URL('../web', import.meta.url).pathname;

test('todo arquivo que o painel pede existe na pasta web', () => {
  const files = loadStatic(web);
  const missing = [];
  const want = (from, target) => { if (!files.has(target)) missing.push(`${from} pede ${target}`); };
  for (const [name, file] of files) {
    const text = file.body.toString('utf8');
    if (name.endsWith('.js') && !name.includes('/vendor/')) {
      for (const m of text.matchAll(/(?:from|import)\s+'(\.[^']+)'/g)) want(name, path.posix.join(path.posix.dirname(name), m[1]));
      for (const m of text.matchAll(/fetch\('(\/(?!api\/)[^']+)'/g)) want(name, m[1]);
    }
    if (name === '/index.html') for (const m of text.matchAll(/(?:href|src)="(\/[^"]+)"/g)) want(name, m[1]);
    if (name.endsWith('.webmanifest')) for (const icon of JSON.parse(text).icons) want(name, icon.src);
  }
  assert.deepEqual(missing, []);
  assert.ok(files.size > 45);
});

test('o .gitignore só deixa de fora a pasta data da raiz', () => {
  const lines = fs.readFileSync(new URL('../.gitignore', import.meta.url), 'utf8').split('\n');
  assert.ok(lines.includes('/data/') && !lines.includes('data/'));
});
