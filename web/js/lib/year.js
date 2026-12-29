// O ano em números, sem tela. `monthFn(ym)` devolve o mês pronto (lib/fin.js) e `view` diz de quem são os gastos.
import { monthOf, weekday } from './dates.js';
import { sum, byCat, shareOf, cut } from './fin.js';

const FIELDS = ['income', 'spent', 'saved', 'invested', 'debts', 'left'];
function rowsOf(monthFn, y, last, view) {
  return Array.from({ length: 12 }, (_, i) => {
    const ym = `${y}-${String(i + 1).padStart(2, '0')}`; if (i >= last) return { ym, off: true, income: 0, spent: 0, saved: 0, invested: 0, debts: 0, left: 0, cats: {}, outs: [] };
    const m = monthFn(ym); const mine = view === 'me'; const spent = sum(m.outs, view); const r = { ym, income: mine ? m.income : 0, spent, saved: mine ? m.saved : 0, invested: mine ? m.invested : 0, debts: mine ? m.debts : 0, cats: byCat(m.outs, view), outs: m.outs }; return { ...r, left: r.income - r.spent - r.saved - r.invested - r.debts };
  });
}
const add = (rows) => Object.fromEntries(FIELDS.map((k) => [k, rows.reduce((s, r) => s + r[k], 0)]));
const used = (r) => r.income || r.spent || r.saved || r.invested || r.debts;

export function yearView(monthFn, y, now, view, tx) {
  const cur = Number(now.slice(0, 4)); const last = y < cur ? 12 : y === cur ? Number(now.slice(5, 7)) : 0; const rows = rowsOf(monthFn, y, last, view); const on = rows.filter((r) => !r.off); const total = add(on); const first = on.findIndex(used); const empty = first < 0;
  // O ano anterior entra até o mesmo mês, para a comparação ser justa.
  const before = rowsOf(monthFn, y - 1, last, view); const from = before.findIndex(used); const prev = from >= 0 ? add(before) : null; const uneven = prev && from !== first ? { ym: before[from].ym, now: first >= 0 ? rows[first].ym : null } : null;
  let run = 0; for (const r of rows) { run += r.left; r.run = run; }
  const cats = {}; for (const r of on) for (const [c, v] of Object.entries(r.cats)) cats[c] = (cats[c] || 0) + v; const top = (l, f) => l.reduce((a, b) => (a && f(a) >= f(b) ? a : b), null);
  const spentMonths = on.filter((r) => r.spent > 0); const leftMonths = on.filter((r) => used(r)); const buys = tx.filter((t) => t.type !== 'in' && t.date.startsWith(`${y}-`) && t.date <= now).map((t) => ({ t, v: view === 'all' ? t.value : cut(t.value, shareOf(t))[view] })).filter((x) => x.v > 0);
  const week = Array(7).fill(0); for (const r of on) for (const x of r.outs) if (x.kind === 'tx' && x.k === 1 && x.date <= now) week[weekday(x.date)] += view === 'all' ? x.total : x[view]; const wd = week.indexOf(Math.max(...week));
  return { y, last, rows, total, prev, uneven, empty, avg: empty ? 0 : Math.round(total.spent / (last - first)), cats, months: last - Math.max(0, first), high: { most: top(spentMonths, (r) => r.spent), best: view === 'me' ? top(leftMonths, (r) => r.left) : null, buy: top(buys, (x) => x.v), day: week[wd] > 0 ? { d: wd, v: week[wd] } : null } };
}
export const inYear = (ym, now) => ym <= monthOf(now);
