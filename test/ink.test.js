import test from 'node:test';
import assert from 'node:assert/strict';
import { encode, decode, finish, unpack, pack, touches, Chunks, CHUNK, sign } from '../web/js/lib/ink.js';

test('traço ida e volta: posição em quartos e pressão em 16 níveis', () => {
  const p = [0, 0, 0, 480, 24000, 1, 479.75, 23999.5, 0.5, 12.3, 7.9, 0.2, -3, -2, 0.9];
  const back = decode(encode(p)); assert.equal(back.length, p.length);
  p.forEach((v, i) => assert.ok(Math.abs(back[i] - v) <= (i % 3 === 2 ? 0.034 : 0.126), `${i}: ${v} virou ${back[i]}`));
  for (let d = -400; d <= 400; d++) assert.equal(decode(encode([500, 500, 0, 500 + d / 4, 500 - d / 4, 0]))[3], 500 + d / 4);
});
test('o texto do traço não precisa de escape no JSON', () => {
  const p = Array.from({ length: 3000 }, (_, i) => (i % 3 === 2 ? Math.random() : Math.random() * 9000)); const t = encode(p);
  assert.equal(JSON.stringify(t).length, t.length + 2);
});
test('o erro não se acumula ao longo do traço', () => {
  const p = Array.from({ length: 2000 }, (_, i) => [i * 0.33, i * 0.77, 0.5]).flat(); const b = decode(encode(p));
  assert.ok(Math.abs(b.at(-3) - p.at(-3)) < 0.13 && Math.abs(b.at(-2) - p.at(-2)) < 0.13);
});
const line = (n, x = 10, y = 10, len = 50) => finish({ n, t: 0, c: 0, w: 1, p: Array.from({ length: len }, (_, i) => [x + i * 2, y, 0.5]).flat() });
test('borracha acerta entre dois pontos e erra longe', () => {
  const s = finish({ n: 1, t: 0, c: 0, w: 1, p: [0, 0, 0.5, 100, 0, 0.5] });
  assert.ok(touches(s, 50, 5, 6)); assert.ok(!touches(s, 50, 20, 6)); assert.ok(!touches(s, 130, 0, 6));
  assert.ok(touches(finish({ n: 2, t: 0, c: 0, w: 1, p: [5, 5, 0.5] }), 8, 8, 6));
});
test('pedaços: divide, apaga, refaz e só devolve o que mudou', () => {
  let id = 0; const c = new Chunks(); const all = Array.from({ length: 900 }, (_, i) => line(i + 1, 10, i * 3)); const mk = () => `k-${++id}`;
  for (const s of all) c.apply({ add: [s] }, mk);
  const ops = c.take('nota'); assert.ok(ops.length > 1); assert.ok(ops.every((o) => o.op === 'put' && o.kind === 'ink' && JSON.stringify(o.data).length < CHUNK * 1.6));
  assert.equal(ops.reduce((n, o) => n + o.data.s.length, 0), 900); assert.deepEqual(c.take('nota'), []);
  c.apply({ del: [all[0]] }, mk); const one = c.take('nota'); assert.equal(one.length, 1); assert.equal(one[0].op, 'patch'); assert.equal(c.strokes().length, 899);
  c.apply({ add: [all[0]] }, mk); assert.equal(c.strokes()[0].n, 1);
  const again = new Chunks([...c.map].map(([k, v]) => ({ id: k, i: v.i, s: v.s }))); assert.equal(again.strokes().length, 900);
  c.take('nota'); c.apply({ del: c.strokes() }, mk); assert.ok(c.take('nota').every((o) => o.op === 'del')); assert.equal(c.strokes().length, 0);
});
test('assinatura muda quando um traço entra ou sai, e não com a ordem dos pedaços', () => {
  const a = { id: 'aa', s: [pack(line(1)), pack(line(2))] }; const b = { id: 'bb', s: [pack(line(3))] };
  assert.equal(sign([a, b]), sign([b, a])); assert.notEqual(sign([a]), sign([a, b])); assert.notEqual(sign([a]), sign([{ id: 'aa', s: [pack(line(1)), pack(line(9))] }]));
  assert.equal(unpack(pack(line(7))).box.length, 4);
});

test('texto: listas, Enter e caixinha', async () => {
  const { toggleList, enter, tick, nameOf, BOX, DOT } = await import('../web/js/lib/note-text.js');
  const ap = (t, r) => t.slice(0, r.from) + r.text + t.slice(r.to);
  assert.equal(ap('a\nb', toggleList('a\nb', 0, 3, BOX)), '☐ a\n☐ b'); assert.equal(ap('☐ a\n☑ b', toggleList('☐ a\n☑ b', 0, 7, BOX)), 'a\nb'); assert.equal(ap('☐ a', toggleList('☐ a', 0, 0, DOT)), '• a'); assert.equal(ap('', toggleList('', 0, 0, BOX)), '☐ ');
  assert.equal(ap('☑ leite', enter('☑ leite', 7)), '☑ leite\n☐ '); assert.equal(ap('x\n• ', enter('x\n• ', 4)), 'x\n'); assert.equal(enter('oi', 2), null);
  assert.equal(ap('a\n☐ b', tick('a\n☐ b', 2)), 'a\n☑ b'); assert.equal(tick('a\n☐ b', 5), null);
  assert.equal(nameOf({ body: '\n☐ pão\n' }), 'pão'); assert.equal(nameOf({}), 'Sem título');
});
