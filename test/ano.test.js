import test from 'node:test';
import assert from 'node:assert/strict';
import { yearView } from '../web/js/lib/year.js';
import * as F from '../web/js/lib/fin.js';
import * as D from '../web/js/lib/fin-data.js';
import { demoItems } from '../web/js/lib/fin-demo.js';

const now = '2026-12-29'; const DB = (items) => { const m = new Map(items.map((i) => [i.id, i])); const of = (k) => items.filter((i) => i.kind === k).map((i) => ({ id: i.id, ...i.data })); return { tx: of('tx'), bill: of('bill'), income: of('income'), get: (id) => (m.has(id) ? { id, ...m.get(id).data } : null) }; };
const it = (id, kind, data) => ({ id, kind, data }); const see = (items, y, when = now, view = 'me', extra) => { const db = DB(items); return yearView((ym) => F.month(db, ym, when, extra?.(ym)), y, when, view, db.tx); };

test('totais, média, destaques e comparação justa', () => {
  const items = [it('a', 'tx', { type: 'in', value: 100000, date: '2026-03-05', n: 1 }), it('b', 'tx', { type: 'out', value: 30000, date: '2026-03-07', n: 1, cat: 'mercado' }), it('c', 'tx', { type: 'out', value: 50000, date: '2026-05-04', n: 1, cat: 'lazer', share: 'half' }), it('d', 'tx', { type: 'out', value: 60000, date: '2026-04-06', n: 3, cat: 'compras' }), it('e', 'tx', { type: 'out', value: 7000, date: '2025-04-06', n: 1, cat: 'lazer' }), it('f', 'tx', { type: 'out', value: 9000, date: '2025-11-06', n: 1, cat: 'lazer' })];
  const y = see(items, 2026, '2026-06-15'); assert.equal(y.last, 6); assert.equal(y.total.spent, 30000 + 25000 + 60000); assert.equal(y.total.left, -15000); assert.equal(y.avg, Math.round(115000 / 4)); assert.equal(y.prev.spent, 7000); assert.deepEqual(y.uneven, { ym: '2025-04', now: '2026-03' }); assert.equal(y.high.most.ym, '2026-05'); assert.equal(y.high.best.ym, '2026-03'); assert.equal(y.high.buy.t.id, 'd'); assert.deepEqual(y.high.day, { d: 1, v: 45000 }); assert.equal(y.rows[5].run, -15000); assert.equal(y.rows[7].off, true);
  assert.equal(see(items, 2026, '2026-06-15', 'all').total.spent, 140000); assert.equal(see(items, 2026, '2026-06-15', 'other').total.spent, 25000); assert.equal(see(items, 2027).empty, true); assert.equal(see([], 2026).prev, null); assert.equal(see(items, 2025).prev, null);
});
test('exemplo: fecha as contas, não passa de hoje e é sempre igual', () => {
  const items = demoItems(now); assert.deepEqual(items, demoItems(now)); assert.ok(items.length > 250); assert.ok(items.every((i) => !i.data.date || i.data.date <= now || ['saving', 'debt'].includes(i.kind))); assert.equal(new Set(items.map((i) => i.id)).size, items.length); assert.ok(items.every((i) => i.kind === 'prefs' || i.id.includes('demo')));
  const y = see(items, 2026); assert.equal(y.rows.reduce((s, r) => s + r.spent, 0), y.total.spent); assert.equal(Object.values(y.cats).reduce((a, b) => a + b, 0), y.total.spent); assert.ok(y.total.left > 0 && y.prev); for (const d of ['2027-01-01', '2028-02-29', '2027-03-31']) assert.ok(see(demoItems(d), Number(d.slice(0, 4)), d).total.spent >= 0);
});
test('backup vai e volta igual, e não toca no resto do livro', () => {
  const items = [...demoItems(now), it('livro', 'book', { title: 'X' })]; const p = { splitWho: 'Alex', theme: 'dark', phrases: ['oi'] }; const f = D.unpack(JSON.stringify(D.pack(items, p, now))); assert.equal(f.items.length, items.length - 2); assert.deepEqual(f.prefs, { splitWho: 'Alex', phrases: ['oi'] });
  const kindOf = (id) => ({ livro: 'book', velho: 'tx' })[id]; const ops = D.swap([it('velho', 'tx', {})], [...f.items, it('livro', 'tx', { value: 1, date: now })], kindOf); assert.deepEqual(ops[0], { op: 'del', id: 'velho' }); assert.ok(!ops.some((o) => o.id === 'livro')); assert.equal(D.swapPrefs(f.prefs).finTheme, null);
  for (const bad of ['', '{}', '[]', '{"app":"outro","items":[]}', JSON.stringify({ app: 'infinity-book-financas', version: 1, items: [{ id: 'ok', kind: 'book', data: {} }] }), JSON.stringify({ app: 'infinity-book-financas', version: 1, items: [{ id: 'ok', kind: 'tx', data: { value: '10', date: now } }] }), JSON.stringify({ app: 'infinity-book-financas', version: 9, items: [] })]) assert.throws(() => D.unpack(bad));
});
test('planilha: acentos, vírgula, aspas e nada que vire fórmula', () => {
  const t = D.csv([{ date: '2026-12-28', type: 'Despesa', desc: 'Pão; "doce"', cat: 'Alimentação', total: 123456, me: 61728, other: 61728, who: 'Dividido', pay: 'Pix' }, { date: '2026-12-29', type: 'Meta', desc: '=SOMA(A1)', cat: '', total: -5000, me: -5000, other: 0 }]); assert.ok(t.startsWith('\ufeffData;Tipo;')); assert.ok(t.includes('28/12/2026;Despesa;"Pão; ""doce""";Alimentação;1234,56;617,28;617,28;Dividido;Pix;;\r\n')); assert.ok(t.includes(";'=SOMA(A1);;-50,00;"));
});
