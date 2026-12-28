import { html, useState, useRef, useLayoutEffect, Page, Card, Tabs, Btn, IconBtn, Empty, Chip, Icon, go, cx, plural, Switch } from '../lib/ui.js';
import { all, add, set, prefs, setPrefs } from '../lib/store.js';
import { openForm, removable } from '../lib/form.js';
import { today, addDays, monday, WEEK3, MONTHS, MONTHS3, fmtMonth, addMonths, monthOf, daysInMonth, weekday, cap, countdown, diffDays, fmtDay, parts, relDay } from '../lib/dates.js';
import { agenda, TYPES, EVENT_TYPES, nextBirthday } from '../lib/agenda.js';
import { EDIT } from '../lib/nav.js';
import { AgendaRow } from '../lib/agenda-row.js';
import { buzz } from '../lib/spring.js';
import { Semana, QuickLine } from './semana.js';
import { toast } from '../lib/toast.js';

export const openEvent = (e = {}, occurrence) => openForm({
  title: e.id ? 'Evento' : 'Novo evento', value: { date: today(), type: 'evento', repeat: 'none', ...e },
  fields: [
    { k: 'title', label: 'O que é', required: true, missing: 'Dê um nome ao evento.' },
    { k: 'type', label: 'Tipo', type: 'chips', required: true, options: EVENT_TYPES.map((t) => [t, TYPES[t][0]]) },
    { k: 'date', label: 'Dia', type: 'date', required: true },
    { k: 'time', label: 'Começa', type: 'time', half: true },
    { k: 'end', label: 'Termina', type: 'time', half: true, when: (v) => v.time, check: (x, v) => (x <= v.time ? 'Precisa ser depois do começo.' : null) },
    { k: 'repeat', label: 'Repete', type: 'chips', required: true, options: [['none', 'Não'], ['weekly', 'Toda semana'], ['yearly', 'Todo ano']] },
    { k: 'days', label: 'Dias da semana', type: 'days', when: (v) => v.repeat === 'weekly', hint: 'Sem escolher, vale o dia marcado acima.' },
    { k: 'until', label: 'Até quando', type: 'date', when: (v) => v.repeat === 'weekly', hint: 'Deixe vazio para não ter fim.' },
    { k: 'lastDay', label: 'Último dia', type: 'date', when: (v) => v.repeat === 'none' && !v.time, hint: 'Só se durar mais de um dia.', check: (x, v) => (x < v.date ? 'Precisa ser depois do primeiro dia.' : null) },
    { k: 'note', label: 'Anotação', type: 'textarea', rows: 2 },
  ],
  extra: e.id && e.repeat === 'weekly' && occurrence?.date ? (v, change, close) => html`<${Btn} cls="form-extra" icon="x" onClick=${() => { const before = e.skip || []; set(e.id, { skip: [...before, occurrence.date] }); close(); toast(`${fmtDay(occurrence.date)} pulado`, { action: 'Desfazer', onAction: () => set(e.id, { skip: before }) }); }}>Pular só ${relDay(occurrence.date)}<//>` : null,
  onSave: (v) => { if (e.id) set(e.id, v); else add('event', v); },
  onDelete: removable(e, e.repeat === 'weekly' ? 'Evento apagado de todas as semanas' : 'Evento apagado'),
});
export const openBirthday = (b = {}) => openForm({
  title: b.id ? 'Aniversário' : 'Novo aniversário', value: { ...b, month: b.month ? String(b.month) : String(Number(today().slice(5, 7))) },
  fields: [
    { k: 'name', label: 'De quem', required: true }, { k: 'day', label: 'Dia', type: 'number', min: 1, max: 31, step: 1, half: true, required: true, check: (x, v) => (x < 1 || x > daysInMonth(2028, Number(v.month)) ? 'Esse dia não existe no mês.' : null) },
    { k: 'month', label: 'Mês', type: 'select', half: true, options: MONTHS.map((m, i) => [String(i + 1), cap(m)]) },
    { k: 'year', label: 'Ano em que nasceu', type: 'number', step: 1, hint: 'Opcional, para mostrar a idade.' }, { k: 'note', label: 'Ideias de presente ou recado', type: 'textarea', rows: 2 },
  ],
  onSave: (v) => { const data = { ...v, month: Number(v.month), day: Math.round(v.day) }; if (b.id) set(b.id, data); else add('birthday', data); },
  onDelete: removable(b, 'Aniversário apagado'),
});
EDIT.event = openEvent; EDIT.birthday = openBirthday;

const mins = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const clock = (n) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
const HOUR = 46;
let dropped = -1e9; // soltar um bloco também dispara um clique; ele não deve abrir nada
const fresh = () => performance.now() - dropped > 350;

function lanes(list) {
  const out = []; let group = []; let end = -1;
  const close = () => { const n = Math.max(1, ...group.map((g) => g.lane + 1)); group.forEach((g) => { g.of = n; }); out.push(...group); group = []; };
  for (const a of [...list].sort((x, y) => mins(x.time) - mins(y.time))) {
    const s = mins(a.time); const e = Math.max(s + 25, a.end ? mins(a.end) : s + 60);
    if (group.length && s >= end) { close(); end = -1; }
    let lane = 0; while (group.some((g) => g.lane === lane && g.e > s)) lane += 1;
    group.push({ a, s, e, lane }); end = Math.max(end, e);
  }
  if (group.length) close();
  return out;
}

function Week() {
  const [start, setStart] = useState(monday(today())); const box = useRef(); const now = today();
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i)); const list = agenda(start, days[6]);
  const timed = list.filter((a) => a.time); const from = Math.min(6, ...timed.map((a) => Math.floor(mins(a.time) / 60)));
  const allDay = days.map((d) => list.filter((a) => a.date === d && !a.time)); const loose = all('task').filter((t) => !t.done && !t.due);
  useLayoutEffect(() => {
    const el = box.current; const i = days.indexOf(now); const col = el.querySelector('.wk-col');
    el.scrollLeft = i > 0 && el.scrollWidth > el.clientWidth ? i * col.offsetWidth - 8 : 0;
    el.scrollTop = Math.max(0, (7 - from) * HOUR - 12);
  }, [start]);
  const create = (e, day) => { if (e.target !== e.currentTarget || !fresh()) return; const y = e.clientY - e.currentTarget.getBoundingClientRect().top; const m = Math.max(0, Math.min(23 * 60, Math.floor((y / HOUR) * 2) * 30 + from * 60)); openEvent({ date: day, time: clock(m), end: clock(Math.min(1439, m + 60)) }); };
  // Mouse: arrasta direto. Dedo: segura um instante e então arrasta, para não brigar com a rolagem.
  const lift = (e, a) => {
    if (a.kind !== 'event' || e.button) return;
    const el = e.currentTarget; const x0 = e.clientX; const y0 = e.clientY; const col = el.closest('.wk-col'); const cw = col.offsetWidth; const i0 = days.indexOf(a.date);
    const s0 = mins(a.time); const len = (a.end ? mins(a.end) : s0 + 60) - s0; const scroll0 = [box.current.scrollLeft, box.current.scrollTop];
    let on = false; let dx = 0; let dy = 0; let timer = 0;
    const block = (ev) => { if (on) ev.preventDefault(); };
    const begin = () => { on = true; el.classList.add('lifted'); el.setPointerCapture(e.pointerId); buzz(); };
    if (e.pointerType !== 'mouse') timer = setTimeout(begin, 320);
    const label = el.querySelector('small');
    const spot = () => ({ day: Math.max(0, Math.min(6, i0 + Math.round(dx / cw))), at: Math.max(0, Math.min(1439 - len, s0 + Math.round(((dy / HOUR) * 60) / 15) * 15)) });
    const move = (ev) => {
      const mx = ev.clientX - x0; const my = ev.clientY - y0;
      if (!on) { if (Math.hypot(mx, my) > 5) { if (e.pointerType === 'mouse') begin(); else end(); } if (!on) return; }
      dx = mx + box.current.scrollLeft - scroll0[0]; dy = my + box.current.scrollTop - scroll0[1];
      el.style.transform = `translate(${dx}px, ${dy}px)`; if (label) label.textContent = `${WEEK3[weekday(days[spot().day])]} ${clock(spot().at)}`;
    };
    const end = () => { clearTimeout(timer); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', end); removeEventListener('touchmove', block); el.classList.remove('lifted'); if (on) el.style.transform = ''; };
    const up = () => {
      const was = on; const { day, at } = spot(); end();
      if (!was) return;
      dropped = performance.now();
      if (day === i0 && at === s0) { if (label) label.textContent = `${a.time}${a.end ? ` às ${a.end}` : ''}`; return; }
      const before = { date: a.item.date, time: a.item.time, end: a.item.end || null, days: a.item.days || null }; const patch = { time: clock(at), end: clock(at + len) };
      if (a.item.repeat === 'weekly') { const w = a.item.days?.length ? a.item.days : [weekday(a.item.date)]; patch.days = [...new Set(w.map((x) => (x === weekday(a.date) ? weekday(days[day]) : x)))]; if (days[day] < a.item.date) patch.date = days[day]; } else patch.date = addDays(a.item.date, day - i0);
      set(a.item.id, patch);
      toast(`${a.title}: ${WEEK3[weekday(days[day])]} às ${clock(at)}`, { action: 'Desfazer', onAction: () => set(a.item.id, before) });
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', end); addEventListener('touchmove', block, { passive: false });
  };
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  return html`<div class="toolbar"><div class="stepper"><${IconBtn} icon="chevron-left" label="Semana anterior" onClick=${() => setStart(addDays(start, -7))} /><${Btn} small onClick=${() => setStart(monday(now))} disabled=${start === monday(now)}>Esta semana<//><${IconBtn} icon="chevron-right" label="Próxima semana" onClick=${() => setStart(addDays(start, 7))} /></div><strong class="range">${fmtDay(start)} a ${fmtDay(days[6])}</strong></div>
    <div class="card week" ref=${box}><div class="wk-grid" style=${{ '--h': `${HOUR}px` }}>
      <div class="wk-corner"></div>${days.map((d) => html`<div class=${cx('wk-head', d === now && 'on')}><small>${WEEK3[weekday(d)]}</small><b>${Number(d.slice(8))}</b></div>`)}
      <div class="wk-corner wk-all"></div>${days.map((d, i) => html`<div class="wk-all">${allDay[i].slice(0, 3).map((a) => html`<button type="button" class="wk-chip" title=${a.title} style=${{ '--accent': `var(--c${a.color})` }} disabled=${!a.item} onClick=${() => EDIT[a.kind]?.(a.item, a)}>${a.title}</button>`)}${allDay[i].length > 3 && html`<button type="button" class="link small" onClick=${() => go('calendario/mes')}>+${allDay[i].length - 3}</button>`}</div>`)}
      <div class="wk-hours">${Array.from({ length: 24 - from }, (_, i) => html`<span>${String(from + i).padStart(2, '0')}:00</span>`)}</div>
      ${days.map((d) => html`<div class=${cx('wk-col', (weekday(d) === 0 || weekday(d) === 6) && 'weekend')} style=${{ height: `${(24 - from) * HOUR}px` }} onClick=${(e) => create(e, d)}>
        ${lanes(timed.filter((a) => a.date === d)).map(({ a, s, e, lane, of }) => html`<button type="button" key=${`${a.kind}-${a.item.id}-${d}`} class=${cx('wk-block', e - s < 45 && 'short')} style=${{ '--accent': `var(--c${a.color})`, top: `${((s - from * 60) / 60) * HOUR}px`, height: `${((e - s) / 60) * HOUR - 2}px`, left: `calc(${(lane / of) * 100}% + 1px)`, width: `calc(${100 / of}% - 3px)` }} onPointerDown=${(ev) => lift(ev, a)} onClick=${() => fresh() && EDIT[a.kind](a.item, a)}><strong>${a.title}</strong><small>${a.time}${a.end ? ` às ${a.end}` : ''}</small></button>`)}
        ${d === now && nowMin >= from * 60 && html`<i class="wk-now" style=${{ top: `${((nowMin - from * 60) / 60) * HOUR}px` }}></i>`}</div>`)}
    </div></div>
    ${loose.length > 0 && html`<${Card} title="Tarefas sem dia" count=${loose.length} hint="Escolha o dia para mandar para a semana."><div class="rows">${loose.slice(0, 12).map((t) => html`<div class="row row-wrap" key=${t.id}><button type="button" class="row-main press" onClick=${() => EDIT.task(t)}><strong>${t.title}</strong></button><div class="mini-days" role="group" aria-label=${`Dia para ${t.title}`}>${days.map((d) => html`<button type="button" aria-label=${relDay(d)} disabled=${d < now} onClick=${() => { set(t.id, { due: d }); toast(`${t.title}: ${relDay(d)}`, { action: 'Desfazer', onAction: () => set(t.id, { due: null }) }); }}>${WEEK3[weekday(d)][0].toUpperCase()}</button>`)}</div></div>`)}</div><//>`}`;
}

function Month() {
  const now = today(); const [ym, setYm] = useState(monthOf(now)); const [day, setDay] = useState(now); const routine = Boolean(prefs().showRoutine);
  const [y, m] = parts(`${ym}-01`); const first = `${ym}-01`; const start = monday(first); const weeks = Math.ceil((diffDays(start, first) + daysInMonth(y, m)) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i)); const list = agenda(days[0], days.at(-1), { routine }); const by = (d) => list.filter((a) => a.date === d);
  const move = (n) => { const next = addMonths(ym, n); setYm(next); setDay(next === monthOf(now) ? now : `${next}-01`); };
  const chosen = by(day);
  return html`<div class="toolbar"><div class="stepper"><${IconBtn} icon="chevron-left" label="Mês anterior" onClick=${() => move(-1)} /><${Btn} small disabled=${ym === monthOf(now)} onClick=${() => { setYm(monthOf(now)); setDay(now); }}>Este mês<//><${IconBtn} icon="chevron-right" label="Próximo mês" onClick=${() => move(1)} /></div><strong class="range">${fmtMonth(ym)}</strong><label class="push inline-switch"><span>Mostrar rotina</span><${Switch} label="Mostrar rotina fixa" on=${routine} onChange=${(v) => setPrefs({ showRoutine: v })} /></label></div>
    <div class="cols cols-side"><div class="card month" role="grid" aria-label=${fmtMonth(ym)}>
      ${['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map((d) => html`<span class="mo-week">${d}</span>`)}
      ${days.map((d) => { const l = by(d); const off = monthOf(d) !== ym; const holiday = l.find((a) => a.type === 'feriado'); return html`<button type="button" role="gridcell" key=${d} class=${cx('mo-day', off && 'off', d === now && 'now', d === day && 'sel', (weekday(d) === 0 || weekday(d) === 6) && 'weekend', holiday && 'holiday')} aria-label=${`${fmtDay(d)}, ${plural(l.length, 'item', 'itens')}`} aria-selected=${d === day ? 'true' : 'false'} onClick=${() => { setDay(d); if (off) setYm(monthOf(d)); }}><b>${Number(d.slice(8))}</b>
        <span class="mo-items">${l.slice(0, 3).map((a) => html`<i class=${cx(a.paid && 'paid')} style=${{ '--accent': `var(--c${a.color})` }}>${a.title}</i>`)}${l.length > 3 && html`<em>+${l.length - 3}</em>`}</span></button>`; })}</div>
      <${Card} title=${cap(relDay(day))} note=${fmtDay(day)} action=${html`<${IconBtn} icon="plus" label="Novo evento neste dia" onClick=${() => openEvent({ date: day })} />`}>${chosen.length ? html`<div class="rows">${chosen.map((a) => html`<${AgendaRow} a=${a} />`)}</div>` : html`<p class="nothing">Dia livre.</p>`}<//></div>`;
}

function Events() {
  const now = today(); const [past, setPast] = useState(false); const [type, setType] = useState('');
  const list = agenda(past ? addDays(now, -365) : now, addDays(now, 550), { routine: false, tasks: false, bills: false, spans: false }).filter((a) => a.type !== 'aniversario' && (!past || a.date < now)); if (past) list.reverse();
  const types = [...new Set(list.map((a) => a.type))]; const shown = list.filter((a) => !type || a.type === type); const years = [...new Set(shown.map((a) => a.date.slice(0, 4)))];
  return html`<div class="toolbar"><div class="filters">${[['', 'Todos'], ...types.map((t) => [t, TYPES[t][0]])].map(([t, l]) => html`<button type="button" class="filter" aria-pressed=${t === type ? 'true' : 'false'} onClick=${() => setType(t)}>${l}</button>`)}</div><label class="push inline-switch"><span>Passados</span><${Switch} label="Mostrar passados" on=${past} onChange=${setPast} /></label></div>
    ${years.length ? years.map((y) => { const inYear = shown.filter((a) => a.date.startsWith(y)); return html`<${Card} key=${y} cls="year-card"><header class="year-head"><b>${y}</b><span>${plural(inYear.length, 'data', 'datas')}</span></header>
      ${[...new Set(inYear.map((a) => a.date.slice(0, 7)))].map((mm) => html`<h3 class="group-title">${cap(MONTHS[Number(mm.slice(5)) - 1])}</h3><div class="rows">${inYear.filter((a) => a.date.startsWith(mm)).map((a) => html`<button type="button" class="row press" disabled=${!a.item} onClick=${() => EDIT[a.kind]?.(a.item, a)}><span class="date-tile" style=${{ '--accent': `var(--c${a.color})` }}><b>${Number(a.date.slice(8))}</b><small>${MONTHS3[Number(mm.slice(5)) - 1]}</small></span><span class="row-main"><strong>${a.title}</strong><small><span>${countdown(a.date)}</span>${a.last && html`<span>até ${fmtDay(a.last)}</span>`}${a.time && html`<span>${a.time}</span>`}${a.optional && html`<span>ponto facultativo</span>`}</small></span><${Chip} color=${a.color}>${TYPES[a.type][0]}<//></button>`)}</div>`)}<//>`; })
      : html`<${Card}><${Empty} icon="calendar" title="Nada por aqui" text="Crie um evento ou escreva na caixa de entrada com a data." /><//>`}`;
}

function Birthdays() {
  const now = today(); const list = all('birthday').map((b) => ({ ...b, next: nextBirthday(b, now) })); const soon = [...list].sort((a, b) => (a.next < b.next ? -1 : 1))[0];
  if (!list.length) return html`<${Card}><${Empty} icon="cake" title="Nenhum aniversário guardado" text="Escreva “aniversário da avó 28/12” na caixa de entrada ou adicione por aqui."><${Btn} icon="plus" onClick=${() => openBirthday()}>Adicionar aniversário<//><//><//>`;
  const m0 = Number(now.slice(5, 7)); const months = Array.from({ length: 12 }, (_, i) => ((m0 - 1 + i) % 12) + 1).filter((m) => list.some((b) => b.month === m));
  return html`<div class="banner"><span class="tile-icon"><${Icon} name="cake" /></span><div class="grow"><strong>${soon.name}</strong><p>${fmtDay(soon.next)}, ${countdown(soon.next)}</p></div><${Btn} icon="plus" onClick=${() => openBirthday()}>Adicionar<//></div>
    <div class="cols cols-3">${months.map((m) => html`<${Card} key=${m} title=${cap(MONTHS[m - 1])}><div class="rows">${list.filter((b) => b.month === m).sort((a, b) => a.day - b.day).map((b) => { const age = b.year ? Number(b.next.slice(0, 4)) - b.year : null; return html`<button type="button" class="row press" onClick=${() => openBirthday(b)}><b class="day-n num">${b.day}</b><span class="row-main"><strong>${b.name}</strong>${age != null && html`<small>faz ${age} anos</small>`}</span><span class=${cx('row-end', diffDays(now, b.next) <= 7 && 'late')}>${countdown(b.next)}</span></button>`; })}</div><//>`)}</div>`;
}
export default function Calendario({ tab }) {
  const view = ['semana', 'horarios', 'mes', 'eventos', 'aniversarios'].includes(tab) ? tab : 'semana';
  return html`<${Page} title="Calendário" cls="calendar" actions=${html`<${Btn} kind="primary" icon="plus" onClick=${() => (view === 'aniversarios' ? openBirthday() : openEvent())}>${view === 'aniversarios' ? 'Novo aniversário' : 'Novo evento'}<//>`}>
    <${Tabs} label="Tipo de calendário" value=${view} onChange=${(v) => go(`calendario/${v}`)} options=${[['semana', 'Minha semana'], ['horarios', 'Horários'], ['mes', 'Mês'], ['eventos', 'Eventos'], ['aniversarios', 'Aniversários']]} />
    ${view === 'semana' ? html`<${Semana} />` : view === 'horarios' ? html`<${QuickLine} /><${Week} />` : view === 'mes' ? html`<${Month} />` : view === 'eventos' ? html`<${Events} />` : html`<${Birthdays} />`}<//>`;
}
