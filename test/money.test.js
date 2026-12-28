import test from 'node:test';
import assert from 'node:assert/strict';
import { mine, partOf, txInMonth } from '../web/js/lib/money.js';
import { monthDiff, addMonths } from '../web/js/lib/dates.js';

test('metade: o centavo que sobra fica com a pessoa', () => {
  assert.equal(mine(12000, true), 6000); assert.equal(mine(9999, true), 5000); assert.equal(mine(9999, false), 9999); assert.equal(mine(0, true), 0); assert.equal(mine(undefined, true), 0);
});
test('parcelas: soma fecha e o que falta bate com os meses seguintes, inteiro ou dividido', () => {
  for (const value of [10000, 25000, 9999, 101, 119988]) for (const n of [2, 3, 7, 12]) for (const split of [false, true]) {
    const t = { value, n, split, date: '2026-11-20' }; const parts = Array.from({ length: n }, (_, i) => partOf(t, addMonths('2026-11', i), monthDiff));
    assert.equal(parts.reduce((s, p) => s + p.value, 0), mine(value, split)); assert.equal(parts.reduce((s, p) => s + p.total, 0), value);
    parts.forEach((p, i) => { assert.equal(p.k, i + 1); assert.equal(p.left, n - i - 1); assert.equal(p.leftValue, parts.slice(i + 1).reduce((s, x) => s + x.value, 0)); });
    assert.equal(partOf(t, '2026-10', monthDiff), null); assert.equal(partOf(t, addMonths('2026-11', n), monthDiff), null);
  }
});
test('lançamento antigo, sem parcela nem divisão, continua igual', () => {
  const t = { value: 5000, date: '2026-12-01' }; assert.equal(partOf(t, '2026-12', monthDiff).value, txInMonth(t, '2026-12', monthDiff).value); assert.equal(partOf(t, '2026-12', monthDiff).left, 0);
});
