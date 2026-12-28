// O registro de cada dia: humor, água, sono, passos e diário. Uma linha por data.
import { all, get, add, set, prefs } from './store.js';
import { today, addDays, diffDays, weekday, WEEK, parts, daysInMonth, dayInMonth } from './dates.js';
import { GROUPS } from '../data/questions.js';
import { agenda } from './agenda.js';

export const dayId = (d) => `d-${d}`;
export const dayOf = (d) => get(dayId(d)) || { date: d };
export const setDay = (d, patch) => (get(dayId(d)) ? set(dayId(d), patch) : add('day', { date: d, ...patch }, dayId(d)));
export const questions = (d) => { const n = diffDays('2026-01-01', d); return GROUPS.map((g, i) => g[(((n * (i * 2 + 1) + i * 5) % g.length) + g.length) % g.length]); };
export const wrote = (x) => Boolean(x.a1?.trim() || x.a2?.trim() || x.a3?.trim());
export const MOODS = ['Muito mal', 'Mal', 'Mais ou menos', 'Bem', 'Muito bem'];

export const waterPrefs = () => ({ goal: 2000, cup: 250, bottle: 500, ...prefs().water });
export const stepGoal = () => prefs().stepGoal || 8000;
export const sleepGoal = () => prefs().sleepGoal || 480;
export const focusGoal = () => prefs().focusGoal || 50;
export const minutesOf = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const slept = (x) => (x.bed && x.wake ? (minutesOf(x.wake) - minutesOf(x.bed) + 1440) % 1440 : 0);
export const hours = (min) => (min > 0 && min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`);
export const focusOn = (d) => all('focus').filter((f) => f.date === d).reduce((s, f) => s + f.min, 0);

// Dias seguidos até hoje. Hoje ainda vazio não quebra a sequência.
export function streak(dates, now = today()) {
  const have = new Set(dates); let d = have.has(now) ? now : addDays(now, -1); let n = 0;
  while (have.has(d)) { n += 1; d = addDays(d, -1); }
  return n;
}
export function bestStreak(dates) {
  let best = 0; let run = 0; let last = '';
  for (const d of [...new Set(dates)].sort()) { run = last && addDays(last, 1) === d ? run + 1 : 1; best = Math.max(best, run); last = d; }
  return best;
}
const dates = (test) => all('day').filter(test).map((x) => x.date);
export const journalDates = () => dates(wrote);

export function medals() {
  const w = waterPrefs(); const habit = Math.max(0, ...all('habit').map((h) => bestStreak(all('habitday').filter((x) => x.habit === h.id).map((x) => x.date))));
  const read = all('book').filter((b) => b.status === 'done').length; const focus = all('focus'); const away = all('nerdtime').reduce((s, x) => s + x.min, 0);
  return [
    ['Primeira página', 'Escreva no diário', 'book-open', journalDates().length, 1], ['Semana escrita', '7 dias seguidos de diário', 'pencil', bestStreak(journalDates()), 7],
    ['Copo cheio', 'Bata a meta de água', 'droplet', dates((x) => x.water >= w.goal).length, 1], ['Semana na água', '7 dias seguidos na meta', 'droplets', bestStreak(dates((x) => x.water >= w.goal)), 7],
    ['Noite boa', '5 noites na meta de sono', 'moon', dates((x) => slept(x) >= sleepGoal()).length, 5], ['Pé na rua', 'Bata a meta de passos', 'footprints', dates((x) => x.steps >= stepGoal()).length, 1],
    ['Primeiro foco', 'Termine um bloco de foco', 'clock', focus.length, 1], ['Dez horas de foco', 'Some 10 horas', 'target', Math.floor(focus.reduce((s, f) => s + f.min, 0) / 60), 10],
    ['Pegou o ritmo', 'Um hábito por 7 dias', 'flame', habit, 7], ['Virou rotina', 'Um hábito por 30 dias', 'trophy', habit, 30],
    ['Leitor', 'Termine um livro', 'book-open', read, 1], ['Longe das telas', '5 horas no Nerd out', 'sparkles', Math.floor(away / 60), 5],
  ].map(([name, text, icon, have, need]) => ({ name, text, icon, have: Math.min(have, need), need, won: have >= need }));
}

const STOP = new Set('para como mais muito porque quando onde estava estou esta este isso aquilo tudo nada hoje amanha ontem fazer feito fiquei ficou depois antes ainda também tambem sobre entre pela pelo mesmo mesma minha minhas meus você voce dele dela eles elas nosso nossa coisa coisas foram tinha tive teve tenho seria poder consegui conseguir gente cada outra outro algum alguma sempre nunca menos melhor pior quero queria acho mesma assim agora então entao sem com que uma uns umas dos das nos nas aos dia dias bem mal ser ter vou vai foi fui era são sao está pouco pouca todos todas todo toda aqui lá ali'.split(' '));
export function themes(list, max = 7) {
  const count = {};
  for (const x of list) for (const w of new Set(`${x.a1 || ''} ${x.a2 || ''} ${x.a3 || ''}`.toLowerCase().split(/[^\p{L}]+/u))) if (w.length > 3 && !STOP.has(w)) count[w] = (count[w] || 0) + 1;
  return Object.entries(count).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, max);
}
const mean = (l) => l.reduce((s, x) => s + x.mood, 0) / l.length;
// Compara o humor dos dias com e sem cada coisa. Mostra só diferença grande, com dias suficientes dos dois lados.
export function insight(list) {
  const days = list.filter((x) => x.mood); if (days.length < 7) return null;
  const last = days.map((x) => x.date).sort(); const events = agenda(last[0], last.at(-1), { tasks: false, bills: false }).filter((a) => a.kind === 'event' && a.time);
  const late = new Set(events.filter((a) => a.time >= '18:00').map((a) => a.date)); const w = waterPrefs(); const tests = [
    ['com compromisso depois das 18h', (x) => late.has(x.date)], ['depois de dormir menos que a sua meta', (x) => slept(x) > 0 && slept(x) < sleepGoal(), (x) => slept(x) > 0], ['em que você bateu a meta de água', (x) => x.water >= w.goal], ['com pelo menos um bloco de foco', (x) => focusOn(x.date) > 0],
    ...all('habit').map((h) => [`em que você marcou “${h.name}”`, (x) => Boolean(get(`h-${h.id}-${x.date}`))]), ...[0, 1, 2, 3, 4, 5, 6].map((d) => [`de ${WEEK[d]}`, (x) => weekday(x.date) === d]),
  ];
  let best = null;
  for (const [label, test, known] of tests) {
    const pool = known ? days.filter(known) : days; const yes = pool.filter(test); const no = pool.filter((x) => !test(x));
    if (yes.length < 3 || no.length < 3) continue;
    const diff = mean(yes) - mean(no); if (Math.abs(diff) >= 0.6 && (!best || Math.abs(diff) > Math.abs(best.diff))) best = { label, diff, a: mean(yes), b: mean(no) };
  }
  return best;
}
export const monthDays = (ym) => { const [y, m] = parts(`${ym}-01`); return Array.from({ length: daysInMonth(y, m) }, (_, i) => dayOf(dayInMonth(ym, i + 1))); };
// Vários dias seguidos muito difíceis pedem mais do que um gráfico.
export const heavyWeek = (now = today()) => Array.from({ length: 7 }, (_, i) => dayOf(addDays(now, -i))).filter((x) => x.mood && x.mood <= 2).length >= 5;
