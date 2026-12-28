import { html, useState, useRef, useLayoutEffect, Card, Btn, IconBtn, Icon, Check, Bar, cx, pct } from '../lib/ui.js';
import { all, get, add, set, toggle, commit, putOp } from '../lib/store.js';
import { today, addDays, monday, weekday, WEEK, WEEK3, MONTHS, cap, monthOf, fmtDay, parts, relDay } from '../lib/dates.js';
import { agenda, TYPES } from '../lib/agenda.js';
import { parse, build } from '../lib/inbox.js';
import { read, cats } from '../lib/capture.js';
import { toast } from '../lib/toast.js';
import { EDIT } from '../lib/nav.js';
import { goalsOf, goalState } from './metas.js';
import { habitsActive, habitApplies, habitDayId } from './habitos.js';
import { minutesOf, hours } from '../lib/day.js';

// "dentista ter 16h" entra no horário; sem hora, vira tarefa do dia.
export function quickAdd(text, day) {
  const p = parse(text, today()); const guess = read(text); p.date = p.date || day || today();
  const cat = guess.best?.startsWith('task:') ? guess.best : cats().some((c) => c.id === 'pessoal') ? 'task:pessoal' : `task:${cats()[0].id}`;
  const ops = build(p.time ? 'event' : cat, p, { now: today(), cats: cats() }).map((i) => putOp(i.kind, { ...i.data, order: i.kind === 'task' ? Date.now() : undefined }));
  commit(ops);
  toast(`${ops[0].data.title}: ${relDay(p.date)}${p.time ? ` às ${p.time}` : ''}`, { action: 'Desfazer', onAction: () => commit(ops.map((o) => ({ op: 'del', id: o.id }))) });
}
export function QuickLine({ day, placeholder = 'Escreva: dentista ter 16h' }) {
  const [v, setV] = useState('');
  return html`<form class="quick-line" onSubmit=${(e) => { e.preventDefault(); if (v.trim()) { quickAdd(v.trim(), day); setV(''); } }}><${Icon} name="calendar" size=${20} /><input value=${v} onInput=${(e) => setV(e.target.value)} placeholder=${placeholder} aria-label="Escrever na agenda" enterkeyhint="done" maxlength="300" /><${Btn} small kind="primary" type="submit" disabled=${!v.trim()}>Marcar<//></form>`;
}
const evDone = (a) => `ed-${a.item.id}-${a.date}`;
export function weekItems(from, to) {
  const list = agenda(from, to, { tasks: false }).map((a) => ({ ...a, key: `${a.kind || a.type}-${a.item?.id || a.title}-${a.date}`, tag: TYPES[a.type][0], done: a.kind === 'event' ? Boolean(get(evDone(a))) : a.kind === 'bill' ? a.paid : undefined, flip: a.kind === 'event' ? () => toggle('eventdone', evDone(a), { event: a.item.id, date: a.date }) : null }));
  for (const t of all('task')) if (t.due >= from && t.due <= to) { const c = cats().find((x) => x.id === t.cat); list.push({ key: t.id, date: t.due, time: t.time, title: t.title, type: 'tarefa', kind: 'task', item: t, color: c?.color ?? 0, tag: c?.name || 'Tarefa', done: Boolean(t.done), flip: () => set(t.id, t.done ? { done: false, doneAt: null } : { done: true, doneAt: today() }) }); }
  return list.sort((a, b) => ((a.time || '00') + a.title < (b.time || '00') + b.title ? -1 : 1));
}
function Inline({ value, onSave, placeholder, label }) {
  const [v, setV] = useState(null);
  return html`<textarea class="inline-note" rows="2" aria-label=${label} placeholder=${placeholder} value=${v ?? value ?? ''} onInput=${(e) => setV(e.target.value)} onBlur=${() => { if (v != null && v !== (value || '')) onSave(v.trim()); setV(null); }}></textarea>`;
}

function DayAdd({ day, onClose }) {
  const [text, setText] = useState(''); const input = useRef(); useLayoutEffect(() => input.current.focus(), []);
  return html`<form onSubmit=${(e) => { e.preventDefault(); if (text.trim()) quickAdd(text.trim(), day); setText(''); }}><input class="mw-add" ref=${input} value=${text} placeholder="16h dentista" aria-label=${`Adicionar em ${WEEK[weekday(day)]}`} onInput=${(e) => setText(e.target.value)} onBlur=${() => { if (!text.trim()) onClose(); }} enterkeyhint="done" /></form>`;
}
export function Semana() {
  const now = today(); const [start, setStart] = useState(monday(now)); const days = Array.from({ length: 7 }, (_, i) => addDays(start, i)); const list = weekItems(start, days[6]); const [adding, setAdding] = useState(null);
  const id = `wk-${start}`; const wk = get(id) || {}; const save = (patch) => (get(id) ? set(id, patch) : add('week', { start, ...patch }, id));
  const tasks = list.filter((a) => a.kind === 'task'); const events = list.filter((a) => a.kind === 'event'); const doable = [...tasks, ...events]; const ym = monthOf(days[3]); const goals = goalsOf(ym);
  const meets = events.filter((a) => a.item.repeat !== 'weekly').length + list.filter((a) => a.kind === 'care').length; const bdays = all('birthday').filter((b) => b.month === Number(ym.slice(5))).length;
  const time = {}; for (const a of events) if (a.time) time[a.type] = (time[a.type] || 0) + Math.max(0, (a.end ? minutesOf(a.end) : minutesOf(a.time) + 60) - minutesOf(a.time)); const spent = Object.entries(time).sort((a, b) => b[1] - a[1]); const max = spent[0]?.[1] || 1;
  const habits = habitsActive(); const [, m, d] = parts(days[3]); const n = Math.ceil((d + ((weekday(`${ym}-01`) + 6) % 7)) / 7);
  const tiles = [[html`${tasks.filter((a) => a.done).length}<small>/${tasks.length}</small>`, 'tarefas concluídas'], [`${pct(doable.filter((a) => a.done).length, doable.length)}%`, 'da semana cumprida', 'pink'], [html`${goals.filter((g) => goalState(g).done).length}<small>/${goals.length}</small>`, 'metas do mês'], [meets, meets === 1 ? 'compromisso' : 'compromissos'], [bdays, bdays === 1 ? 'aniversário no mês' : 'aniversários no mês', 'deep']];
  return html`<div class="myweek"><header class="mw-head"><div><p class="muted">${cap(MONTHS[m - 1])}, semana ${n}</p><div class="stepper"><${IconBtn} icon="chevron-left" label="Semana anterior" onClick=${() => setStart(addDays(start, -7))} /><strong class="range">${fmtDay(start)} a ${fmtDay(days[6])}</strong><${IconBtn} icon="chevron-right" label="Próxima semana" onClick=${() => setStart(addDays(start, 7))} />${start !== monday(now) && html`<${Btn} small onClick=${() => setStart(monday(now))}>Hoje<//>`}</div></div>
      <label class="mw-focus"><span>Foco da semana</span><${Inline} label="Foco da semana" placeholder="O que não pode faltar nesta semana?" value=${wk.focus} onSave=${(focus) => save({ focus })} /></label></header>
    <div class="mw-tiles">${tiles.map(([b, l, tone]) => html`<div class=${cx('mw-tile', tone)}><b class="num">${b}</b><span>${l}</span></div>`)}</div>
    <${QuickLine} />
    <div class="mw-body"><div class="mw-cols" ref=${(el) => { if (el && el.dataset.week !== start) { el.dataset.week = start; requestAnimationFrame(() => { const on = el.querySelector('.now'); el.scrollLeft = on ? on.offsetLeft - el.offsetLeft - 8 : 0; }); } }}>${days.map((day) => html`<section key=${day} class=${cx('mw-day', day === now && 'now')} aria-label=${`${WEEK[weekday(day)]}, ${fmtDay(day)}`}><header><span>${WEEK3[weekday(day)]}${day === now ? ', hoje' : ''}</span><b class="num">${Number(day.slice(8))}</b></header>
        ${list.filter((a) => a.date === day).map((a) => html`<div key=${a.key} class=${cx('mw-item', a.done && 'done')} style=${{ '--accent': `var(--c${a.color})` }}><button type="button" class="press" disabled=${!a.item} onClick=${() => EDIT[a.kind]?.(a.item, a)}>${a.time && html`<time>${a.time.replace(':', 'h')}</time>`}<strong>${a.title}</strong><small>${a.tag}</small></button>${a.flip && html`<${Check} on=${a.done} color=${a.color} label=${`Feito: ${a.title}`} onChange=${a.flip} />`}</div>`)}
        ${adding === day ? html`<${DayAdd} day=${day} onClose=${() => setAdding(null)} />` : html`<button type="button" class="mw-plus" aria-label=${`Adicionar em ${WEEK[weekday(day)]}`} onClick=${() => setAdding(day)}><${Icon} name="plus" size=${17} /></button>`}</section>`)}</div>
      <aside class="mw-side"><${Card} title="Tempo por área">${spent.length ? html`<div class="genres">${spent.map(([t, min]) => html`<div><p><span>${TYPES[t][0]}</span><b class="num">${hours(min)}</b></p><${Bar} value=${min} max=${max} color=${TYPES[t][1]} label=${TYPES[t][0]} /></div>`)}</div>` : html`<p class="nothing">Conta os eventos com hora.</p>`}<//>
        <${Card} title="Hábitos">${habits.length ? habits.slice(0, 8).map((h) => html`<div class="mw-habit"><span>${h.name}</span><span class="mw-dots">${days.map((x) => { const on = Boolean(get(habitDayId(h.id, x))); return html`<button type="button" class=${cx(on && 'on', !habitApplies(h, x) && 'free')} style=${{ '--accent': `var(--c${h.color ?? 0})` }} disabled=${x > now} aria-pressed=${on ? 'true' : 'false'} aria-label=${`${h.name}, ${WEEK[weekday(x)]}`} onClick=${() => toggle('habitday', habitDayId(h.id, x), { habit: h.id, date: x })}></button>`; })}</span></div>`) : html`<p class="nothing">Nenhum hábito ainda.</p>`}<//>
        <label class="mw-note"><span>Lembrete</span><${Inline} label="Lembrete da semana" placeholder="Algo para não esquecer" value=${wk.reminder} onSave=${(reminder) => save({ reminder })} /></label></aside></div></div>`;
}
