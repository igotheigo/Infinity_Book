// Metas, investimentos e dívidas: contas sem tela.
import { addDays, diffDays, monthOf, addMonths } from './dates.js';

export const byDate = (l) => [...l].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.at || 0) - (b.at || 0)));
export const total = (l) => l.reduce((s, m) => s + m.value, 0);
// Histórico com o total depois de cada movimento. `start` é o que já existia antes de usar o painel.
export function history(moves, start = 0) { let t = start || 0; return byDate(moves).map((m) => { t += m.value; return { ...m, total: t }; }); }

// Ritmo: média por dia dos últimos 90 dias, ou desde o primeiro valor, com no mínimo 30 dias.
export function pace(moves, now) {
  const past = moves.filter((m) => m.date <= now); if (!past.length) return 0;
  const first = byDate(past)[0].date; const days = Math.min(90, Math.max(30, diffDays(first, now) + 1));
  return total(past.filter((m) => m.date > addDays(now, -90))) / days;
}
export const WEEK = 7; export const MONTH = 30.44;
// Quanto falta, quanto separar até a data e quando termina no ritmo de hoje.
export function forecast({ left, date, moves, now }) {
  const rate = pace(moves, now); const out = { left, rate, perMonth: Math.round(rate * MONTH) }; if (left <= 0) return { ...out, done: true };
  if (date) { const days = diffDays(now, date); out.days = days; if (days > 0) { const d = left / days; out.need = { day: Math.ceil(d), week: Math.ceil(d * WEEK), month: Math.ceil(d * MONTH) }; } }
  if (rate > 0) { const n = Math.ceil(left / rate); if (n <= 36525) { out.end = addDays(now, n); if (date) out.early = diffDays(out.end, date); } }
  return out;
}

// Investimento: valor de hoje = o último valor informado, mais o que entrou e menos o que saiu depois dele.
export function invested(inv, moves, until = '9999-12-31') {
  const begun = !inv.since || inv.since <= until; let put = begun ? inv.start || 0 : 0; let out = 0; let value = begun ? inv.worth ?? inv.start ?? 0 : 0;
  const steps = byDate(moves).filter((m) => m.date <= until).map((m) => { if (m.type === 'in') { put += m.value; value += m.value; } else if (m.type === 'out') { out += m.value; value = Math.max(0, value - m.value); } else value = m.value; return { ...m, total: value }; });
  const gain = value - put + out; return { put, out, value, gain, pct: put ? (gain / put) * 100 : 0, steps };
}
export function together(list) { const s = list.reduce((a, x) => ({ put: a.put + x.put, out: a.out + x.out, value: a.value + x.value, gain: a.gain + x.gain }), { put: 0, out: 0, value: 0, gain: 0 }); return { ...s, pct: s.put ? (s.gain / s.put) * 100 : 0 }; }
// Valor de tudo no fim de cada mês, do primeiro registro até hoje (no máximo 12 meses).
export function growth(items, now) {
  const dates = items.flatMap(({ inv, moves }) => [inv.since, ...moves.map((m) => m.date)]).filter((d) => d && d <= now).sort(); if (!dates.length) return [];
  const last = monthOf(now); const floor = addMonths(last, -11); let ym = monthOf(dates[0]); if (ym < floor) ym = floor; const out = [];
  for (; ym <= last; ym = addMonths(ym, 1)) out.push({ ym, ...together(items.map(({ inv, moves }) => invested(inv, moves, ym === last ? now : `${ym}-31`))) }); return out;
}
// O que saiu do livre no mês: investido menos resgatado.
export const flow = (moves, ym) => moves.filter((m) => monthOf(m.date) === ym).reduce((s, m) => s + (m.type === 'in' ? m.value : m.type === 'out' ? -m.value : 0), 0);
