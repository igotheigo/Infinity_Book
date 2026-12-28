import { html, useState, useRef, useEffect, Page, Card, Btn, IconBtn, Icon, Empty, Tabs, Bar, cx, openMenu, plural } from '../lib/ui.js';
import { all, get, add, addMany, set, toggle } from '../lib/store.js';
import { openForm, removable } from '../lib/form.js';
import { today, addDays, monday, weekday, WEEK, WEEK3, fmtMonth, addMonths, monthOf, dayInMonth, daysInMonth, MONTHS3, weekStart, weekOfYear, fmtDay } from '../lib/dates.js';
import { EDIT } from '../lib/nav.js';
import { buzz } from '../lib/spring.js';
import { streak, bestStreak } from '../lib/day.js';

export const habitDayId = (habit, date) => `h-${habit}-${date}`;
const did = (h, d) => Boolean(get(habitDayId(h.id, d)));
export const habitsActive = () => all('habit').filter((h) => !h.paused).sort((a, b) => a.at - b.at);
export const habitApplies = (h, d) => !h.days?.length || h.days.includes(weekday(d));
export const habitsToday = () => habitsActive().filter((h) => habitApplies(h, today()));
const born = (h) => today(new Date(h.at));
export const HABIT_AREAS = [['saude', 'Saúde', 3, 'heart'], ['estudos', 'Estudos', 2, 'book-open'], ['mente', 'Mente', 4, 'sparkles'], ['cuidado', 'Autocuidado', 1, 'droplet'], ['casa', 'Casa', 6, 'house'], ['lazer', 'Lazer', 7, 'palette'], ['outro', 'Outros', 0, 'star']];
const areaOf = (h) => HABIT_AREAS.find(([k]) => k === h.area) || HABIT_AREAS[6];
const flip = (h, d) => { if (!did(h, d)) buzz(); toggle('habitday', habitDayId(h.id, d), { habit: h.id, date: d }); };

export const openHabit = (h = {}) => openForm({
  title: h.id ? 'Hábito' : 'Novo hábito', value: { goal: 7, color: all('habit').length % 8, ...h },
  fields: [{ k: 'name', label: 'O que você quer fazer', required: true }, { k: 'area', label: 'Área', type: 'chips', options: HABIT_AREAS }, { k: 'days', label: 'Em quais dias', type: 'days', hint: 'Sem escolher, vale todo dia.' },
    { k: 'goal', label: 'Meta de vezes por semana', type: 'number', min: 1, max: 7, step: 1, half: true, check: (x) => (x < 1 || x > 7 ? 'De 1 a 7.' : null) }, { k: 'color', label: 'Cor', type: 'color' }],
  onSave: (v) => { if (h.id) set(h.id, v); else add('habit', v); }, onDelete: removable(h, 'Hábito apagado'),
});
EDIT.habit = openHabit;

const firstDay = (h) => all('habitday').filter((x) => x.habit === h.id).map((x) => x.date).concat(born(h)).sort()[0];
// Quanto dos dias que valiam foi feito. O dia de hoje só entra na conta depois de feito.
export function rateBetween(from, to, list = habitsActive(), now = today()) {
  let hit = 0; let total = 0; const end = to < now ? to : now;
  for (const h of list) { const first = firstDay(h); for (let d = from > first ? from : first; d <= end; d = addDays(d, 1)) { const ok = did(h, d); if (ok) hit += 1; if (ok || (habitApplies(h, d) && d !== now)) total += 1; } }
  return total ? hit / total : null;
}
export function streaks(h, now = today()) {
  const days = all('habitday').filter((x) => x.habit === h.id).map((x) => x.date).sort(); if (!days.length) return { now: 0, best: 0, rate: 0 };
  let run = 0; let best = 0; // dia que não vale para o hábito não quebra a sequência
  for (let d = days[0]; d <= now; d = addDays(d, 1)) { if (did(h, d)) { run += 1; best = Math.max(best, run); } else if (habitApplies(h, d) && d !== now) run = 0; }
  return { now: run, best, rate: rateBetween(addDays(now, -29), now, [h]) || 0 };
}
// Anel da semana: hoje conta desde cedo, então ele enche ao longo do dia.
export function weekRate(now = today()) { let hit = 0; let total = 0; for (let d = monday(now); d <= now; d = addDays(d, 1)) for (const h of habitsActive()) if (habitApplies(h, d)) { total += 1; if (did(h, d)) hit += 1; } return total ? hit / total : 0; }
export function WeekRing({ value, size = 86, label }) { const C = 2 * Math.PI * 34; const p = value || 0; return html`<span class="week-ring" style=${{ width: `${size}px`, height: `${size}px` }}><svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="34" /><circle class="on" cx="40" cy="40" r="34" stroke-dasharray=${`${C * p} ${C}`} stroke-opacity=${p ? 1 : 0} transform="rotate(-90 40 40)" /></svg><span><b class="num">${Math.round(p * 100)}%</b><small>${label}</small></span></span>`; }

export function HabitHero() {
  const now = today(); const list = habitsToday(); const done = list.filter((h) => did(h, now)).length; const week = Array.from({ length: 7 }, (_, i) => addDays(monday(now), i)); const every = habitsActive();
  const days = [...new Set(all('habitday').map((x) => x.date))]; const run = streak(days); const best = bestStreak(days); const month = rateBetween(`${monthOf(now)}-01`, now);
  const bars = week.map((d) => { const l = every.filter((h) => habitApplies(h, d) || did(h, d)); return l.length ? l.filter((h) => did(h, d)).length / l.length : 0; });
  return html`<section class="hero-habits"><div class="hh-top"><${WeekRing} value=${list.length ? done / list.length : 0} label="feito" /><div><p>Hoje</p><h2>${done} de ${plural(list.length, 'hábito feito', 'hábitos feitos')}</h2><p class="hh-run"><${Icon} name="flame" size=${16} />Sequência de ${plural(run, 'dia', 'dias')}, recorde ${best}</p></div></div>
    <div class="hh-tiles"><span><b class="num">${month == null ? '0%' : `${Math.round(month * 100)}%`}</b>no mês</span><span><b class="num">${bars.reduce((s, b, i) => s + (b === 1 && week[i] <= now ? 1 : 0), 0)}</b>dias completos na semana</span><span><b class="num">${every.length}</b>${every.length === 1 ? 'hábito' : 'hábitos'}</span></div>
    <div class="hh-bars" role="img" aria-label=${week.map((d, i) => `${WEEK[weekday(d)]} ${Math.round(bars[i] * 100)}%`).join(', ')}>${week.map((d, i) => html`<div class=${cx(d === now && 'on')}><i><u style=${{ height: `${bars[i] * 100}%` }}></u></i><span>${WEEK3[weekday(d)]}</span></div>`)}</div></section>`;
}
export function HabitRows({ list = habitsActive() }) {
  const now = today(); const week = Array.from({ length: 7 }, (_, i) => addDays(monday(now), i));
  return html`<div class="habit-rows">${list.map((h) => { const s = streaks(h); const [, area, , icon] = areaOf(h); const on = did(h, now); const count = week.filter((d) => did(h, d)).length; const goal = Math.min(h.goal || 7, h.days?.length || 7); return html`<div class="hrow" key=${h.id} style=${{ '--accent': `var(--c${h.color ?? 0})` }}>
    <button type="button" class="hrow-name press" onClick=${() => openHabit(h)}><span class="hrow-ic"><${Icon} name=${icon} size=${20} /></span><span class="grow"><strong>${h.name}</strong><small>${area}${s.now > 0 && html` <em><${Icon} name="flame" size=${13} />${s.now}</em>`}</small></span></button>
    <div class="hrow-days">${week.map((d) => html`<span><small class=${d === now ? 'on' : ''}>${WEEK3[weekday(d)]}</small><button type="button" class=${cx('hday', did(h, d) && 'on', d === now && 'now', !habitApplies(h, d) && 'free')} disabled=${d > now} aria-pressed=${did(h, d) ? 'true' : 'false'} aria-label=${`${h.name}, ${WEEK[weekday(d)]}`} onClick=${() => flip(h, d)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.500l4 4 8-8.800" /></svg></button></span>`)}</div>
    <div class="hrow-pct"><b class="num">${Math.min(100, Math.round((count / goal) * 100))}%</b><${Bar} value=${count} max=${goal} color=${h.color ?? 0} label=${`Semana de ${h.name}`} /></div>
    <button type="button" class=${cx('hrow-do press', on && 'on')} aria-pressed=${on ? 'true' : 'false'} onClick=${() => flip(h, now)}>${on ? html`<${Icon} name="check" size=${16} />Feito` : 'Marcar'}</button>
    <${IconBtn} icon="ellipsis" label=${`Opções de ${h.name}`} onClick=${() => openMenu(h.name, [{ icon: 'pencil', label: 'Editar', run: () => openHabit(h) }, { icon: 'clock', label: 'Pausar', run: () => set(h.id, { paused: true }) }])} /></div>`; })}</div>`;
}
export function YearWeeks() {
  const now = today(); const [year, setYear] = useState(Number(now.slice(0, 4))); const [on, setOn] = useState(null); const list = habitsActive(); const cur = year === Number(now.slice(0, 4)) ? weekOfYear(now) : year < Number(now.slice(0, 4)) ? 52 : 0;
  const rates = Array.from({ length: 52 }, (_, i) => (i + 1 <= cur ? rateBetween(weekStart(year, i + 1), i === 51 ? `${year}-12-31` : addDays(weekStart(year, i + 2), -1), list) : null)); const pick = on ?? cur;
  return html`<${Card} title="Meu ano em semanas" action=${html`<div class="stepper"><${IconBtn} icon="chevron-left" label="Ano anterior" onClick=${() => { setYear(year - 1); setOn(null); }} /><strong class="range">${year}</strong><${IconBtn} icon="chevron-right" label="Próximo ano" onClick=${() => { setYear(year + 1); setOn(null); }} /></div>`}><div class="weeks yw">${rates.map((r, i) => html`<button type="button" class=${cx('wk', i + 1 === cur && year === Number(now.slice(0, 4)) && 'now')} style=${r ? { background: `color-mix(in srgb, var(--purple) ${Math.round(16 + r * 84)}%, var(--card))`, color: r > 0.45 ? '#fff' : undefined } : undefined} aria-label=${`Semana ${i + 1}: ${r == null ? 'sem dados' : `${Math.round(r * 100)}%`}`} onClick=${() => setOn(i + 1)}>${i + 1}</button>`)}</div><p class="pairs-read">${pick > 0 ? html`<b>Semana ${pick}</b> a partir de ${fmtDay(weekStart(year, pick))}: ${rates[pick - 1] == null ? 'sem marcação' : `${Math.round(rates[pick - 1] * 100)}% dos hábitos feitos`}` : 'Este ano ainda não começou.'}</p><//>`;
}
export function HabitAreas() {
  const now = today(); const rows = HABIT_AREAS.map(([k, l, c]) => { const list = habitsActive().filter((h) => areaOf(h)[0] === k); return { l, c, n: list.length, r: list.length ? rateBetween(addDays(now, -29), now, list) || 0 : 0 }; }).filter((x) => x.n);
  return html`<${Card} title="Por área" hint="Últimos 30 dias."><div class="genres">${rows.map((x) => html`<div><p><span>${x.l} <small class="muted">${plural(x.n, 'hábito', 'hábitos')}</small></span><b class="num">${Math.round(x.r * 100)}%</b></p><${Bar} value=${x.r} color=${x.c} label=${x.l} /></div>`)}</div><//>`;
}
const STARTER = [['Beber água', 'saude'], ['Ler antes de dormir', 'mente'], ['Estudar 30 minutos', 'estudos'], ['Treinar', 'saude'], ['Skin care', 'cuidado']];
export const HabitEmpty = () => html`<${Card}><${Empty} icon="flame" title="Comece com um hábito pequeno" text="Marque o dia e acompanhe a sequência."><div class="toolbar center"><${Btn} kind="primary" icon="plus" onClick=${() => openHabit()}>Criar hábito<//><${Btn} onClick=${() => addMany('habit', STARTER.map(([name, area], i) => ({ name, area, goal: name === 'Treinar' ? 3 : 7, color: i })))}>Usar 5 sugestões<//></div><//><//>`;

function MonthGrid({ list }) {
  const now = today(); const [ym, setYm] = useState(monthOf(now)); const grid = useRef(); useEffect(() => { const on = grid.current?.querySelector('.hg-day.on'); if (on) grid.current.scrollLeft = on.offsetLeft - grid.current.clientWidth + on.offsetWidth + 24; }, [ym]);
  const [y, m] = ym.split('-').map(Number); const days = Array.from({ length: daysInMonth(y, m) }, (_, i) => dayInMonth(ym, i + 1));
  const months = Array.from({ length: 6 }, (_, i) => addMonths(monthOf(now), i - 5)).map((mm) => ({ mm, rate: rateBetween(`${mm}-01`, dayInMonth(mm, 31), list) }));
  return html`<${Card}><div class="stepper"><${IconBtn} icon="chevron-left" label="Mês anterior" onClick=${() => setYm(addMonths(ym, -1))} /><strong class="range">${fmtMonth(ym)}</strong><${IconBtn} icon="chevron-right" label="Próximo mês" disabled=${ym >= monthOf(now)} onClick=${() => setYm(addMonths(ym, 1))} /></div>
      <div class="habit-scroll" ref=${grid}><div class="habit-grid" style=${{ gridTemplateColumns: `minmax(6.5rem, 10rem) repeat(${days.length}, minmax(1.9rem, 1fr))` }}><span class="hg-name"></span>${days.map((d) => html`<span class=${cx('hg-day', d === now && 'on')}>${WEEK[weekday(d)][0].toUpperCase()}<b>${Number(d.slice(8))}</b></span>`)}
        ${list.map((h) => html`<span class="hg-name">${h.name}</span>${days.map((d) => { const on = did(h, d); return html`<button type="button" key=${h.id + d} class=${cx('hg-cell', on && 'on', !habitApplies(h, d) && 'free')} style=${{ '--accent': `var(--c${h.color ?? 0})` }} disabled=${d > now} aria-pressed=${on ? 'true' : 'false'} aria-label=${`${h.name}, dia ${Number(d.slice(8))}`} onClick=${() => flip(h, d)}></button>`; })}`)}</div></div><//>
    <${Card} title="Constância" hint="Quanto dos dias marcados foi feito, por mês."><div class="columns" role="img" aria-label=${months.map((x) => `${MONTHS3[Number(x.mm.slice(5)) - 1]} ${x.rate == null ? 'sem dados' : `${Math.round(x.rate * 100)}%`}`).join(', ')}>${months.map((x) => html`<div><em>${x.rate == null ? '' : `${Math.round(x.rate * 100)}%`}</em><i style=${{ height: `${Math.max(x.rate ? 3 : 0, (x.rate || 0) * 100)}%` }}></i><span>${MONTHS3[Number(x.mm.slice(5)) - 1]}</span></div>`)}</div><//>`;
}
export default function Habitos() {
  const [view, setView] = useState('lista'); const [area, setArea] = useState(''); const list = habitsActive(); const paused = all('habit').filter((h) => h.paused); const areas = HABIT_AREAS.filter(([k]) => list.some((h) => areaOf(h)[0] === k)); const shown = list.filter((h) => !area || areaOf(h)[0] === area);
  return html`<${Page} title="Hábitos" sub="Pequenas ações, um dia de cada vez." actions=${html`<${Btn} kind="primary" icon="plus" onClick=${() => openHabit()}>Novo hábito<//>`}>
    ${!list.length ? html`<${HabitEmpty} />` : html`<${HabitHero} />
    <div class="toolbar"><${Tabs} label="Ver" value=${view} onChange=${setView} options=${[['lista', 'Semana'], ['mes', 'Calendário'], ['ano', 'Ano']]} />${areas.length > 1 && view !== 'ano' && html`<div class="filters">${[['', 'Todos'], ...areas].map(([k, l]) => html`<button type="button" class="filter" aria-pressed=${k === area ? 'true' : 'false'} onClick=${() => setArea(k)}>${l}</button>`)}</div>`}</div>
    ${view === 'lista' ? html`<${HabitRows} list=${shown} />` : view === 'mes' ? html`<${MonthGrid} list=${shown} />` : html`<${YearWeeks} /><${HabitAreas} />`}`}
    ${paused.length > 0 && html`<${Card} title="Pausados"><div class="rows">${paused.map((h) => html`<div class="row"><button type="button" class="row-main press" onClick=${() => openHabit(h)}><strong>${h.name}</strong></button><${Btn} small icon="play" onClick=${() => set(h.id, { paused: null })}>Retomar<//></div>`)}</div><//>`}<//>`;
}
