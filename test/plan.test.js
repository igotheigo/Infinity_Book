import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../web/js/lib/plan.js';
import { addDays } from '../web/js/lib/dates.js';
import { month } from '../web/js/lib/fin.js';

const now = '2026-12-29'; const mv = (value, date, o = {}) => ({ value, date, at: 0, ...o });
test('ritmo: 90 dias, desde o primeiro valor, mínimo de 30, sem o que já tinha', () => {
  assert.equal(P.pace([], now), 0); assert.equal(P.pace([mv(3000, now)], now), 100); assert.equal(P.pace([mv(6000, addDays(now, -59))], now), 100);
  assert.equal(P.pace([mv(99999, addDays(now, -90)), mv(9000, addDays(now, -89))], now), 100); assert.equal(P.pace([mv(3000, now), mv(-600, now)], now), 80); assert.equal(P.pace([mv(5000, addDays(now, 3))], now), 0);
});
test('para chegar até a data e quando termina no ritmo', () => {
  const f = P.forecast({ left: 100000, date: addDays(now, 100), moves: [mv(60000, now)], now }); assert.deepEqual(f.need, { day: 1000, week: 7000, month: 30440 }); assert.equal(f.perMonth, 60880); assert.equal(f.end, addDays(now, 50)); assert.equal(f.early, 50);
  assert.equal(P.forecast({ left: 100000, date: addDays(now, 10), moves: [mv(60000, now)], now }).early, -40); assert.equal(P.forecast({ left: 100, date: now, moves: [], now }).need, undefined); assert.equal(P.forecast({ left: 0, moves: [], now }).done, true); assert.equal(P.forecast({ left: 5, moves: [mv(-10, now)], now }).end, undefined);
});
test('histórico soma na ordem das datas e fecha com o total', () => { const h = P.history([mv(500, '2026-12-10'), mv(-200, '2026-12-20'), mv(100, '2026-12-01')], 1000); assert.deepEqual(h.map((x) => x.total), [1100, 1600, 1400]); });
test('rendimento = hoje - coloquei + resgatei', () => {
  const inv = { start: 100000, worth: 110000, since: '2026-11-01' }; const m = [mv(50000, '2026-11-10', { type: 'in' }), mv(165000, '2026-11-30', { type: 'value' }), mv(20000, '2026-12-05', { type: 'out' }), mv(150000, '2026-12-20', { type: 'value' })]; const x = P.invested(inv, m);
  assert.deepEqual([x.put, x.out, x.value, x.gain], [150000, 20000, 150000, 20000]); assert.equal(x.pct.toFixed(2), '13.33'); assert.deepEqual(P.growth([{ inv, moves: m }], now).map((g) => [g.ym, g.value]), [['2026-11', 165000], ['2026-12', 150000]]); assert.deepEqual(['2026-11', '2026-12'].map((y) => P.flow(m, y)), [50000, -20000]);
  assert.equal(P.invested({ start: 1000 }, []).gain, 0); assert.equal(P.growth([{ inv: { ...inv, since: '2020-01-01' }, moves: [] }], now).length, 12); assert.deepEqual(P.growth([], now), []);
});
test('livre desconta guardado, investido e dívida; retirada e resgate voltam', () => {
  const db = { tx: [{ id: 'a', type: 'in', value: 300000, n: 1, date: '2026-12-05' }], bill: [], income: [], get: () => null }; assert.equal(month(db, '2026-12', now, { saved: 50000, invested: 30000, debts: 20000 }).free, 200000); assert.equal(month(db, '2026-12', now, { saved: -10000, invested: -5000 }).free, 315000); assert.equal(month(db, '2026-12', now).free, 300000);
});
