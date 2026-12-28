// Datas sempre como texto 'AAAA-MM-DD' no fuso de quem está usando.
export const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const MONTHS3 = MONTHS.map((m) => m.slice(0, 3));
export const WEEK = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const WEEK3 = WEEK.map((d) => d.slice(0, 3));
export const WEEK_FROM_MONDAY = [1, 2, 3, 4, 5, 6, 0];

const two = (n) => String(n).padStart(2, '0');
export const iso = (y, m, d) => {
  const t = new Date(Date.UTC(y, m - 1, d));
  return `${t.getUTCFullYear()}-${two(t.getUTCMonth() + 1)}-${two(t.getUTCDate())}`;
};
export const today = (now = new Date()) => `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
export const parts = (s) => s.split('-').map(Number);
const utc = (s) => { const [y, m, d] = parts(s); return Date.UTC(y, m - 1, d); };
export const addDays = (s, n) => { const [y, m, d] = parts(s); return iso(y, m, d + n); };
export const diffDays = (from, to) => Math.round((utc(to) - utc(from)) / 86400e3);
export const weekday = (s) => new Date(utc(s)).getUTCDay();
export const monday = (s) => addDays(s, -((weekday(s) + 6) % 7));
export const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const monthOf = (s) => s.slice(0, 7);
export const addMonths = (ym, n) => { const [y, m] = ym.split('-').map(Number); return iso(y, m + n, 1).slice(0, 7); };
export const monthDiff = (a, b) => { const [y, m] = a.split('-').map(Number); const [Y, M] = b.split('-').map(Number); return (Y - y) * 12 + M - m; };
export const dayInMonth = (ym, day) => { const [y, m] = ym.split('-').map(Number); return iso(y, m, Math.min(day, daysInMonth(y, m))); };
export const dayOfYear = (s) => diffDays(`${s.slice(0, 4)}-01-01`, s) + 1;
export const yearDays = (y) => diffDays(`${y}-01-01`, `${y + 1}-01-01`);
export const isDate = (s) => /^\d{4}-\d\d-\d\d$/.test(s || '') && iso(...parts(s)) === s;
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export const fmtDay = (s, ref = today()) => { const [y, m, d] = parts(s); return `${d} ${MONTHS3[m - 1]}${y === Number(ref.slice(0, 4)) ? '' : ` ${y}`}`; };
export const fmtLong = (s) => { const [y, m, d] = parts(s); return `${WEEK[weekday(s)]}${[1, 2, 3, 4, 5].includes(weekday(s)) ? '-feira' : ''}, ${d} de ${MONTHS[m - 1]} de ${y}`; };
export const fmtMonth = (ym) => { const [y, m] = ym.split('-').map(Number); return `${cap(MONTHS[m - 1])} de ${y}`; };
export function relDay(s, ref = today()) {
  const n = diffDays(ref, s);
  if (n === 0) return 'hoje';
  if (n === 1) return 'amanhã';
  if (n === -1) return 'ontem';
  if (n > 1 && n < 7) return cap(WEEK[weekday(s)]);
  return fmtDay(s, ref);
}
export function countdown(s, ref = today()) {
  const n = diffDays(ref, s);
  if (n === 0) return 'é hoje';
  if (n === 1) return 'é amanhã';
  if (n > 1) return `faltam ${n} dias`;
  return n === -1 ? 'foi ontem' : `há ${-n} dias`;
}
export const greeting = (h = new Date().getHours()) => (h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite');

// Semana do ano em 52 casas: 1 a 7 de janeiro é a semana 1; a última absorve o que sobra.
export const weekOfYear = (s) => Math.min(52, Math.floor((dayOfYear(s) - 1) / 7) + 1);
export const weekStart = (y, w) => addDays(`${y}-01-01`, (w - 1) * 7);

// ---- Feriados nacionais ----
function easter(y) {
  const a = y % 19; const b = Math.floor(y / 100); const c = y % 100; const d = Math.floor(b / 4); const e = b % 4;
  const f = Math.floor((b + 8) / 25); const g = Math.floor((b - f + 1) / 3); const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4); const k = c % 4; const l = (32 + 2 * e + 2 * i - h - k) % 7; const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31); const day = ((h + l - 7 * m + 114) % 31) + 1;
  return iso(y, month, day);
}
const cache = new Map();
export function holidays(y) {
  if (!cache.has(y)) {
    const e = easter(y);
    cache.set(y, [
      [`${y}-01-01`, 'Confraternização Universal'], [addDays(e, -47), 'Carnaval', true], [addDays(e, -2), 'Sexta-feira Santa'], [e, 'Páscoa', true],
      [`${y}-04-21`, 'Tiradentes'], [`${y}-05-01`, 'Dia do Trabalho'], [addDays(e, 60), 'Corpus Christi', true], [`${y}-09-07`, 'Independência do Brasil'],
      [`${y}-10-12`, 'Nossa Senhora Aparecida'], [`${y}-11-02`, 'Finados'], [`${y}-11-15`, 'Proclamação da República'],
      [`${y}-11-20`, 'Consciência Negra'], [`${y}-12-25`, 'Natal'],
    ].map(([date, title, optional]) => ({ date, title, optional: Boolean(optional) })).sort((p, q) => (p.date < q.date ? -1 : 1)));
  }
  return cache.get(y);
}
