import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../web/js/lib/fin.js';
import { addMonths } from '../web/js/lib/dates.js';

const DB = (o) => { const docs = o.docs || {}; return { tx: o.tx || [], bill: o.bill || [], income: o.income || [], get: (id) => docs[id] || null }; };
const tx = (id, value, o = {}) => ({ id, type: 'out', value, n: 1, cat: 'mercado', date: '2026-12-10', pay: 'pix', ...o });

test('meu, dividido e da outra pessoa: as três visões fecham', () => {
  const db = DB({ tx: [tx('a', 10000), tx('b', 9999, { split: true }), tx('c', 5000, { share: 'other' }), tx('d', 300000, { type: 'in' })] }); const m = F.month(db, '2026-12', '2026-12-29');
  assert.equal(m.spent, 10000 + 5000); assert.equal(F.sum(m.outs, 'other'), 4999 + 5000); assert.equal(F.sum(m.outs, 'all'), 24999); assert.equal(m.free, 285000); assert.equal(m.perDay, 95000);
});
test('fatura paga pela outra pessoa vale só para aquele cartão e aquele mês', () => {
  const t = [tx('a', 30000, { pay: 'credito', card: 'Nubank', n: 3 }), tx('b', 2000, { card: 'nubank', pay: 'credito' }), tx('c', 700, { card: 'Inter', pay: 'credito' })]; const db = DB({ tx: t, docs: { [F.cardId('NUBANK', '2026-12')]: { share: 'other' } } });
  const dez = F.month(db, '2026-12', '2026-12-29'); assert.equal(dez.spent, 700); assert.equal(F.sum(dez.outs, 'other'), 12000); assert.equal(F.month(db, '2027-01', '2027-01-05').spent, 10000);
  assert.deepEqual(F.cards(dez.outs).map((c) => [c.key, c.n, c.total, c.me]), [['nubank', 2, 12000, 0], ['inter', 1, 700, 700]]);
});
test('conta fixa: a pagar, atrasada, paga e o combinado de um mês', () => {
  const bill = [{ id: 'al', desc: 'Aluguel', value: 120000, day: 10, cat: 'moradia', split: true }, { id: 'lz', desc: 'Luz', value: 0, day: 31, cat: 'moradia' }]; const income = [{ id: 'sa', desc: 'Salário', value: 300000, day: 5 }];
  let m = F.month(DB({ bill, income }), '2026-12', '2026-12-29'); assert.deepEqual(m.bills.map((b) => b.state), ['late', 'pay']); assert.deepEqual([m.toPay, m.toCome, m.spent, m.free], [60000, 300000, 0, -60000]);
  const docs = { 'bp-al-2026-12': { value: 120000 }, 'ii-sa-2026-12': { value: 310000, date: '2026-12-04' }, 'bp-lz-2026-12': { value: 15001, date: '2026-12-28' } }; m = F.month(DB({ bill, income, docs }), '2026-12', '2026-12-29'); assert.deepEqual([m.toPay, m.toCome, m.spent, m.income, m.free], [0, 0, 75001, 310000, 234999]); assert.equal(m.list.find((x) => x.desc === 'Aluguel').date, '2026-12-10');
  m = F.month(DB({ bill, income, docs: { ...docs, 'fw-b-al-2026-12': { share: 'other' } } }), '2026-12', '2026-12-29'); assert.equal(m.spent, 15001); assert.equal(F.sum(m.outs, 'other'), 120000);
  assert.equal(F.month(DB({ bill }), '2027-02', '2027-01-01').bills[1].date, '2027-02-28');
});
test('previsão do mês não estica conta fixa nem parcela', () => {
  const db = DB({ tx: [tx('a', 10000, { date: '2027-01-05' }), tx('b', 60000, { n: 2, date: '2027-01-02' })], bill: [{ id: 'x', desc: 'X', value: 5000, day: 20, cat: 'outros' }] }); const c = F.compare(db, '2027-01', '2027-01-10', 'me'); assert.equal(c.close, 30000 + 5000 + 31000); assert.equal(F.compare(db, '2027-01', '2027-01-02', 'me').close, null);
});
test('limite vale para a frente e não mexe no passado', () => {
  let p = { budgets: { mercado: 50000 } }; assert.equal(F.limitOf(p, 'mercado', '2026-01'), 50000); p = { ...p, budgetLog: { mercado: F.setLimit(p, 'mercado', '2026-12', 40000) } }; assert.deepEqual(['2026-11', '2026-12', '2027-05'].map((m) => F.limitOf(p, 'mercado', m)), [50000, 40000, 40000]); p.budgetLog.mercado = F.setLimit(p, 'mercado', '2027-03', 0); assert.deepEqual(['2027-02', '2027-03'].map((m) => F.limitOf(p, 'mercado', m)), [40000, 0]);
  assert.deepEqual([F.limitState(8499, 10000), F.limitState(8500, 10000), F.limitState(10000, 10000), F.limitState(10001, 10000)], ['ok', 'near', 'near', 'over']);
});
test('sorteio: visões, categorias e dias sempre somam o mesmo', () => {
  let r = 5; const rnd = (n) => (r = (r * 16807) % 2147483647) % n; const S = ['me', 'half', 'other'];
  for (let k = 0; k < 150; k++) { const ym = addMonths('2025-01', k % 30); const db = DB({ tx: Array.from({ length: 40 }, (_, i) => tx(`t${i}`, 1 + rnd(90000), { n: 1 + rnd(5), share: S[rnd(3)], cat: `c${rnd(4)}`, date: `${addMonths(ym, -rnd(4))}-${String(1 + rnd(28)).padStart(2, '0')}`, pay: rnd(2) ? 'credito' : 'pix', card: rnd(2) ? 'A' : '' })), docs: rnd(2) ? { [F.cardId('A', ym)]: { share: S[rnd(3)] } } : {} }); const m = F.month(db, ym, '2030-01-01');
    assert.equal(F.sum(m.outs, 'me') + F.sum(m.outs, 'other'), F.sum(m.outs, 'all')); for (const v of ['me', 'other', 'all']) { assert.equal(Object.values(F.byCat(m.outs, v)).reduce((a, b) => a + b, 0), F.sum(m.outs, v)); assert.equal(F.byDay(m.outs, v, m.last).reduce((a, b) => a + b, 0), F.sum(m.outs, v)); } }
});
