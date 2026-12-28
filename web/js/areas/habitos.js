import { html, useState, useRef, useEffect, Page, Card, Btn, IconBtn, Empty, Ring, Tabs, cx, openMenu } from '../lib/ui.js';
import { all, get, add, set, toggle } from '../lib/store.js';
import { openForm, removable } from '../lib/form.js';
import { today, addDays, monday, weekday, WEEK, fmtMonth, addMonths, monthOf, dayInMonth, daysInMonth, MONTHS3 } from '../lib/dates.js';
import { EDIT } from '../lib/nav.js';
import { buzz } from '../lib/spring.js';

export const habitDayId = (habit, date) => `h-${habit}-${date}`;
const did = (h, d) => Boolean(get(habitDayId(h.id, d)));
const active = () => all('habit').filter((h) => !h.paused).sort((a, b) => a.at - b.at);
const applies = (h, d) => !h.days?.length || h.days.includes(weekday(d));
export const habitsToday = () => active().filter((h) => applies(h, today()));
const born = (h) => today(new Date(h.at));

export const openHabit = (h = {}) => openForm({
  title: h.id ? 'Hábito' : 'Novo hábito', value: { goal: 7, color: all('habit').length % 8, ...h },
  fields: [{ k: 'name', label: 'O que você quer fazer', required: true }, { k: 'days', label: 'Em quais dias', type: 'days', hint: 'Sem escolher, vale todo dia.' },
    { k: 'goal', label: 'Meta de vezes por semana', type: 'number', min: 1, max: 7, step: 1, half: true, check: (x) => (x < 1 || x > 7 ? 'De 1 a 7.' : null) }, { k: 'color', label: 'Cor', type: 'color' }],
  onSave: (v) => { if (h.id) set(h.id, v); else add('habit', v); }, onDelete: removable(h, 'Hábito apagado'),
});
EDIT.habit = openHabit;

// Dia que não vale para o hábito não quebra a sequência; o dia de hoje só conta depois de feito.
export function streaks(h, now = today()) {
  const days = all('habitday').filter((x) => x.habit === h.id).map((x) => x.date).sort(); if (!days.length) return { now: 0, best: 0, rate: 0 };
  let run = 0; let best = 0;
  for (let d = days[0]; d <= now; d = addDays(d, 1)) { if (did(h, d)) { run += 1; best = Math.max(best, run); } else if (applies(h, d) && d !== now) run = 0; }
  let hit = 0; let total = 0; const from = [born(h), days[0]].sort()[0];
  for (let i = 0; i < 30; i++) { const d = addDays(now, -i); if (d < from) break; if (did(h, d)) { hit += 1; total += 1; } else if (applies(h, d) && d !== now) total += 1; }
  return { now: run, best, rate: total ? hit / total : 0 };
}

export default function Habitos() {
  const now = today(); const [ym, setYm] = useState(monthOf(now)); const [view, setView] = useState('mes');
  const grid = useRef(); useEffect(() => { const on = grid.current?.querySelector('.hg-day.on'); if (on) grid.current.scrollLeft = on.offsetLeft - grid.current.clientWidth + on.offsetWidth + 24; }, [ym, view]);
  const list = active(); const paused = all('habit').filter((h) => h.paused);
  const [y, m] = ym.split('-').map(Number); const count = daysInMonth(y, m); const days = view === 'mes' ? Array.from({ length: count }, (_, i) => dayInMonth(ym, i + 1)) : Array.from({ length: 7 }, (_, i) => addDays(monday(now), i));
  const months = Array.from({ length: 6 }, (_, i) => addMonths(monthOf(now), i - 5)).map((mm) => {
    let hit = 0; let total = 0; const [Y, M] = mm.split('-').map(Number);
    for (const h of list) { const first = all('habitday').filter((x) => x.habit === h.id).map((x) => x.date).concat(born(h)).sort()[0]; for (let i = 1; i <= daysInMonth(Y, M); i++) { const d = dayInMonth(mm, i); if (d > now || d < first || !applies(h, d)) continue; total += 1; if (did(h, d)) hit += 1; } }
    return { mm, rate: total ? hit / total : null };
  });
  return html`<${Page} title="Hábitos" sub="Um quadradinho por dia. Nenhum é obrigatório: pause ou apague quando quiser." actions=${html`<${Btn} kind="primary" icon="plus" onClick=${() => openHabit()}>Novo hábito<//>`}>
    ${!list.length ? html`<${Card}><${Empty} icon="flame" title="Comece com um hábito pequeno" text="Beber água, ler dez páginas, estudar inglês. Marque o dia e acompanhe a sequência."><${Btn} icon="plus" onClick=${() => openHabit()}>Criar hábito<//><//><//>` : html`
    <div class="cols cols-3 tight">${list.map((h) => { const s = streaks(h); const week = Array.from({ length: 7 }, (_, i) => addDays(monday(now), i)).filter((d) => did(h, d)).length; return html`<div class="card habit-card" key=${h.id}><button type="button" class="press habit-open" onClick=${() => openHabit(h)}><${Ring} value=${s.rate} color=${h.color ?? 0} /><span class="row-main"><strong>${h.name}</strong><small><span>${s.now === 1 ? '1 dia seguido' : `${s.now} dias seguidos`}</span><span>recorde ${s.best}</span><span>${week}/${h.goal || 7} na semana</span></small></span></button>
      <${IconBtn} icon="ellipsis" label=${`Opções de ${h.name}`} onClick=${() => openMenu(h.name, [{ icon: 'pencil', label: 'Editar', run: () => openHabit(h) }, { icon: 'clock', label: 'Pausar', run: () => set(h.id, { paused: true }) }])} /></div>`; })}</div>
    <${Card}><div class="toolbar"><div class="stepper">${view === 'mes' ? html`<${IconBtn} icon="chevron-left" label="Mês anterior" onClick=${() => setYm(addMonths(ym, -1))} /><strong class="range">${fmtMonth(ym)}</strong><${IconBtn} icon="chevron-right" label="Próximo mês" disabled=${ym >= monthOf(now)} onClick=${() => setYm(addMonths(ym, 1))} />` : html`<strong class="range">Esta semana</strong>`}</div><div class="push"><${Tabs} label="Período" value=${view} onChange=${setView} options=${[['semana', 'Semana'], ['mes', 'Mês']]} /></div></div>
      <div class="habit-scroll" ref=${grid}><div class="habit-grid" style=${{ gridTemplateColumns: `minmax(6.5rem, 10rem) repeat(${days.length}, minmax(1.9rem, 1fr))` }}>
        <span class="hg-name"></span>${days.map((d) => html`<span class=${cx('hg-day', d === now && 'on')}>${WEEK[weekday(d)][0].toUpperCase()}<b>${Number(d.slice(8))}</b></span>`)}
        ${list.map((h) => html`<span class="hg-name">${h.name}</span>${days.map((d) => { const on = did(h, d); return html`<button type="button" key=${h.id + d} class=${cx('hg-cell', on && 'on', !applies(h, d) && 'free')} style=${{ '--accent': `var(--c${h.color ?? 0})` }} disabled=${d > now} aria-pressed=${on ? 'true' : 'false'} aria-label=${`${h.name}, dia ${Number(d.slice(8))}`} onClick=${() => { if (!on) buzz(); toggle('habitday', habitDayId(h.id, d), { habit: h.id, date: d }); }}></button>`; })}`)}</div></div><//>
    <${Card} title="Constância" hint="Quanto dos dias marcados foi feito, por mês."><div class="columns" role="img" aria-label=${months.map((x) => `${MONTHS3[Number(x.mm.slice(5)) - 1]} ${x.rate == null ? 'sem dados' : `${Math.round(x.rate * 100)}%`}`).join(', ')}>${months.map((x) => html`<div><em>${x.rate == null ? '' : `${Math.round(x.rate * 100)}%`}</em><i style=${{ height: `${Math.max(x.rate ? 3 : 0, (x.rate || 0) * 100)}%` }}></i><span>${MONTHS3[Number(x.mm.slice(5)) - 1]}</span></div>`)}</div><//>`}
    ${paused.length > 0 && html`<${Card} title="Pausados"><div class="rows">${paused.map((h) => html`<div class="row"><button type="button" class="row-main press" onClick=${() => openHabit(h)}><strong>${h.name}</strong></button><${Btn} small icon="play" onClick=${() => set(h.id, { paused: null })}>Retomar<//></div>`)}</div><//>`}
  <//>`;
}
