// Junta em uma linha do tempo tudo o que tem data: eventos, feriados, aniversários, tarefas, contas e viagens.
import { all, prefs, get } from './store.js';
import { addDays, weekday, holidays, iso, parts, daysInMonth, dayInMonth, monthOf, addMonths, today } from './dates.js';
import { careNext, careDated } from './care.js';

export const TYPES = {
  evento: ['Evento', 0], estudo: ['Estudo', 2], prova: ['Prova', 3], saude: ['Saúde', 5], festa: ['Festa e encontro', 1], casa: ['Casa', 6], rotina: ['Rotina', 4],
  feriado: ['Feriado', 7], aniversario: ['Aniversário', 1], conta: ['Conta', 5], tarefa: ['Tarefa', 0], viagem: ['Viagem', 6], cuidado: ['Autocuidado', 4],
};
export const EVENT_TYPES = ['evento', 'estudo', 'prova', 'saude', 'festa', 'casa', 'rotina'];

export const onDay = (e, day) => {
  if (day < e.date || (e.until && day > e.until) || e.skip?.includes(day)) return false;
  if (e.repeat === 'weekly') return (e.days?.length ? e.days : [weekday(e.date)]).includes(weekday(day));
  if (e.repeat === 'yearly') { const [y, m, d] = parts(day); const [, em, ed] = parts(e.date); return m === em && d === Math.min(ed, daysInMonth(y, m)); }
  return e.lastDay ? day <= e.lastDay : day === e.date;
};
export const birthdayIn = (b, year) => iso(year, b.month, Math.min(b.day, daysInMonth(year, b.month)));
export const nextBirthday = (b, ref = today()) => { const y = Number(ref.slice(0, 4)); const d = birthdayIn(b, y); return d >= ref ? d : birthdayIn(b, y + 1); };
export const billsIn = (ym) => all('bill').filter((b) => (!b.from || b.from <= ym) && (!b.until || b.until >= ym)).map((b) => ({ ...b, date: dayInMonth(ym, b.day), paid: get(`bp-${b.id}-${ym}`) }));

export function agenda(from, to, { routine = true, tasks = true, bills = true, spans = true } = {}) {
  const out = [];
  const push = (date, type, title, extra) => { if (date >= from && date <= to) out.push({ date, type, title, color: TYPES[type][1], ...extra }); };
  for (let y = Number(from.slice(0, 4)); y <= Number(to.slice(0, 4)); y++) {
    for (const h of holidays(y)) push(h.date, 'feriado', h.title, { optional: h.optional });
    for (const b of all('birthday')) push(birthdayIn(b, y), 'aniversario', b.name, { kind: 'birthday', item: b, age: b.year ? y - b.year : null });
  }
  for (const e of all('event')) {
    if (!routine && e.repeat === 'weekly') continue;
    if (!spans && e.lastDay && e.repeat !== 'weekly' && e.repeat !== 'yearly') { if (e.lastDay >= from && e.date <= to) push(e.date < from ? from : e.date, TYPES[e.type] ? e.type : 'evento', e.title, { kind: 'event', item: e, last: e.lastDay }); continue; }
    const last = e.repeat && e.repeat !== 'none' ? (e.until && e.until < to ? e.until : to) : e.lastDay || e.date;
    for (let d = e.date > from ? e.date : from; d <= to && d <= last; d = addDays(d, 1)) if (onDay(e, d)) push(d, TYPES[e.type] ? e.type : 'evento', e.title, { kind: 'event', item: e, time: e.time, end: e.end });
  }
  if (tasks) for (const t of all('task')) if (t.due && !t.done) push(t.due, 'tarefa', t.title, { kind: 'task', item: t, time: t.time });
  if (bills) for (let m = monthOf(from); m <= monthOf(to); m = addMonths(m, 1)) for (const b of billsIn(m)) push(b.date, 'conta', b.desc, { kind: 'bill', item: b, paid: Boolean(b.paid) });
  for (const t of all('trip')) if (t.start) push(t.start, 'viagem', t.title, { kind: 'trip', item: t });
  const now = today();
  for (const c of all('care')) if (!c.paused && careDated(c)) { const d = careNext(c, now); push(d < now ? now : d, 'cuidado', c.title, { kind: 'care', item: c, time: c.next ? c.time : undefined }); }
  const exam = prefs().examDate;
  if (exam) push(exam, 'prova', 'ENEM', { kind: 'exam' });
  return out.sort((a, b) => (a.date + (a.time || '')) < (b.date + (b.time || '')) ? -1 : 1);
}
