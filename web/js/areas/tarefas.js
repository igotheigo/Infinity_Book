import { html, useState, useRef, Page, Card, Check, IconBtn, Icon, Btn, Empty, cx, plural, openMenu, Tabs } from '../lib/ui.js';
import { all, add, set, setMany, remove, setPrefs } from '../lib/store.js';
import { openForm, removable } from '../lib/form.js';
import { today, relDay, diffDays } from '../lib/dates.js';
import { moneyShort } from '../lib/money.js';
import { cats } from '../lib/capture.js';
import { EDIT } from '../lib/nav.js';
import { Spring, Tracker, buzz } from '../lib/spring.js';
import { toast } from '../lib/toast.js';

export const openTask = (task = {}) => openForm({
  title: task.id ? 'Tarefa' : 'Nova tarefa', value: { cat: 'pessoal', ...task },
  fields: [
    { k: 'title', label: 'O que precisa ser feito', required: true, missing: 'Escreva a tarefa.' },
    { k: 'cat', label: 'Lista', type: 'select', options: cats().map((c) => [c.id, c.name]) },
    { k: 'due', label: 'Para quando', type: 'date', quick: true },
    { k: 'time', label: 'Hora', type: 'time', half: true, when: (v) => v.due },
    { k: 'flag', label: 'Importante', type: 'toggle', hint: 'Fica no topo da lista e do início' },
    { k: 'note', label: 'Anotação', type: 'textarea', rows: 2 },
  ],
  onSave: (v) => { if (task.id) set(task.id, v); else add('task', { ...v, order: Date.now() }); },
  onDelete: removable(task, 'Tarefa apagada'),
});
EDIT.task = openTask;

export const finish = (t, done) => { set(t.id, { done, doneAt: done ? today() : null }); if (done) toast('Feito', { action: 'Desfazer', onAction: () => set(t.id, { done: false, doneAt: null }) }); };
export const byOrder = (a, b) => (b.flag ? 1 : 0) - (a.flag ? 1 : 0) || (a.order ?? a.at) - (b.order ?? b.at);
export const byDue = (a, b) => (b.flag ? 1 : 0) - (a.flag ? 1 : 0) || ((a.due || '9') + (a.time || '')).localeCompare((b.due || '9') + (b.time || ''));

export function TaskRow({ t, showCat, handle, n }) {
  const cat = cats().find((c) => c.id === t.cat); const late = t.due && !t.done && t.due < today();
  return html`<div class=${cx('row', t.done && 'done')}>
    ${n && html`<span class="order num">${n}</span>`}
    <${Check} on=${t.done} color=${cat?.color ?? 0} label=${`Concluir ${t.title}`} onChange=${(v) => finish(t, v)} />
    <button type="button" class="row-main press" onClick=${() => openTask(t)}><strong>${t.title}</strong>
      ${(t.due || showCat || t.value || t.note) && html`<small>${t.due && html`<span class=${late ? 'late' : ''}>${late ? `atrasada, ${relDay(t.due)}` : relDay(t.due)}${t.time ? ` às ${t.time}` : ''}</span>`}${t.value && html`<span>${moneyShort(t.value)}</span>`}${showCat && cat && html`<span>${cat.name}</span>`}${t.note && html`<span>${t.note.slice(0, 60)}</span>`}</small>`}</button>
    ${t.flag && html`<span class="late" title="Importante"><${Icon} name="flag" size=${17} /></span>`}${handle}</div>`;
}

export function AddLine({ placeholder = 'Adicionar', onAdd, label }) {
  const [v, setV] = useState('');
  return html`<form class="add-line" onSubmit=${(e) => { e.preventDefault(); if (v.trim()) { onAdd(v.trim()); setV(''); } }}><input value=${v} onInput=${(e) => setV(e.target.value)} placeholder=${placeholder} aria-label=${label || placeholder} enterkeyhint="done" maxlength="300" />${v.trim() && html`<${IconBtn} icon="plus" label="Adicionar" type="submit" />`}</form>`;
}

// Arrastar pela alça: a linha segue o dedo 1:1, as outras abrem espaço, e ao soltar ela
// continua na velocidade do gesto até encaixar.
export function SortRows({ items, render, onOrder }) {
  const box = useRef();
  const start = (e, index) => {
    if (e.button) return;
    e.preventDefault();
    const rows = [...box.current.children]; const row = rows[index]; const tops = rows.map((r) => r.offsetTop); const h = row.offsetHeight;
    const handle = e.currentTarget; handle.setPointerCapture(e.pointerId); buzz();
    const y0 = e.clientY; const scroll0 = scrollY; const track = new Tracker(); let to = index; let dy = 0;
    row.classList.add('lifted'); box.current.classList.add('sorting');
    const place = () => {
      row.style.transform = `translateY(${dy}px)`;
      const mid = tops[index] + dy + h / 2; to = index;
      rows.forEach((r, i) => { if (i === index) return; const c = tops[i] + r.offsetHeight / 2; if (i < index && mid < c) to = Math.min(to, i); if (i > index && mid > c) to = Math.max(to, i); });
      rows.forEach((r, i) => { if (i !== index) r.style.transform = i > index && i <= to ? `translateY(${-h}px)` : i < index && i >= to ? `translateY(${h}px)` : ''; });
    };
    const move = (ev) => { track.add(0, ev.clientY); dy = ev.clientY - y0 + scrollY - scroll0; if (ev.clientY > innerHeight - 90) scrollBy(0, 9); else if (ev.clientY < 90) scrollBy(0, -9); place(); };
    const up = () => {
      handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', up); handle.removeEventListener('pointercancel', up);
      const rest = to > index ? rows.slice(index + 1, to + 1).reduce((s, r) => s + r.offsetHeight, 0) : to < index ? -rows.slice(to, index).reduce((s, r) => s + r.offsetHeight, 0) : 0;
      const s = new Spring(dy, (v) => { row.style.transform = `translateY(${v}px)`; });
      s.to(rest, { velocity: track.velocity()[1], damping: 0.9, response: 0.3, onRest: () => {
        rows.forEach((r) => { r.style.transform = ''; }); row.classList.remove('lifted'); box.current?.classList.remove('sorting');
        if (to !== index) { const next = [...items]; next.splice(to, 0, next.splice(index, 1)[0]); onOrder(next); }
      } });
    };
    handle.addEventListener('pointermove', move); handle.addEventListener('pointerup', up); handle.addEventListener('pointercancel', up);
  };
  const nudge = (e, i) => { const step = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!step || !items[i + step]) return; e.preventDefault(); const next = [...items]; next.splice(i + step, 0, next.splice(i, 1)[0]); onOrder(next); };
  return html`<div class="rows sort" ref=${box}>${items.map((it, i) => html`<div key=${it.id} class="sort-row">${render(it, i, items.length > 1 ? html`<button type="button" class="handle" aria-label="Mover (setas para cima e para baixo)" onPointerDown=${(e) => start(e, i)} onKeyDown=${(e) => nudge(e, i)}><${Icon} name="grip-vertical" size=${18} /></button>` : null)}</div>`)}</div>`;
}
export const saveOrder = (list) => setMany(list.map((t, i) => [t.id, { order: i + 1 }]));

// "Para fazer" de uma lista, usado também em Casa, Finanças e CNH.
export function TaskList({ cat, title = 'Para fazer', accent }) {
  const [showDone, setShowDone] = useState(false);
  const list = all('task').filter((t) => (t.cat || 'pessoal') === cat.id); const open = list.filter((t) => !t.done).sort(byOrder); const done = list.filter((t) => t.done).sort((a, b) => ((b.doneAt || '') < (a.doneAt || '') ? -1 : 1));
  const planned = open.filter((t) => t.due).length;
  return html`<${Card} title=${title} count=${open.length || null} accent=${accent ?? cat.color} note=${planned ? plural(planned, 'com data', 'com data') : null}>
    <${AddLine} placeholder="Adicionar" label=${`Adicionar em ${cat.name}`} onAdd=${(t) => add('task', { title: t, cat: cat.id, order: Date.now() })} />
    ${open.length ? html`<${SortRows} items=${open} onOrder=${saveOrder} render=${(t, i, handle) => html`<${TaskRow} t=${t} n=${i + 1} handle=${handle} />`} />` : html`<p class="nothing">Nada por aqui.</p>`}
    ${done.length > 0 && html`<button type="button" class="link small" aria-expanded=${showDone} onClick=${() => setShowDone(!showDone)}>${showDone ? 'Esconder feitas' : `Ver feitas (${done.length})`}</button>
      ${showDone && html`<div class="rows">${done.slice(0, 40).map((t) => html`<${TaskRow} key=${t.id} t=${t} />`)}</div><button type="button" class="link small" onClick=${() => remove(done.map((t) => t.id), 'Feitas apagadas')}>Limpar feitas</button>`}`}
  <//>`;
}

const editCat = (cat) => openForm({
  title: cat ? 'Lista' : 'Nova lista', value: cat || { color: 1 },
  fields: [{ k: 'name', label: 'Nome', required: true }, { k: 'color', label: 'Cor', type: 'color' }],
  onSave: (v) => { const list = cats(); setPrefs({ cats: cat ? list.map((c) => (c.id === cat.id ? { ...c, name: v.name, color: v.color ?? 0 } : c)) : [...list, { id: `l${Date.now().toString(36)}`, name: v.name, color: v.color ?? 0 }] }); },
  onDelete: cat && cats().length > 1 ? () => {
    const target = cats().find((c) => c.id !== cat.id && c.id === 'pessoal') || cats().find((c) => c.id !== cat.id); const moved = all('task').filter((t) => (t.cat || 'pessoal') === cat.id); const before = cats();
    setPrefs({ cats: before.filter((c) => c.id !== cat.id) }); if (moved.length) setMany(moved.map((t) => [t.id, { cat: target.id }]));
    toast(moved.length ? `Tarefas movidas para ${target.name}` : 'Lista apagada', { action: 'Desfazer', onAction: () => { setPrefs({ cats: before }); if (moved.length) setMany(moved.map((t) => [t.id, { cat: cat.id }])); } });
  } : undefined,
});

export default function Tarefas() {
  const [view, setView] = useState('listas');
  const open = all('task').filter((t) => !t.done); const now = today();
  const groups = [['Atrasadas', (t) => t.due && t.due < now], ['Hoje', (t) => t.due === now], ['Próximos 7 dias', (t) => t.due > now && diffDays(now, t.due) <= 7], ['Mais para a frente', (t) => t.due && diffDays(now, t.due) > 7], ['Sem data', (t) => !t.due]];
  return html`<${Page} title="Tarefas" sub=${open.length ? `${plural(open.length, 'pendente', 'pendentes')}, ${open.filter((t) => t.due && t.due <= now).length} para hoje` : 'Tudo em dia.'} actions=${html`<${Btn} kind="primary" icon="plus" onClick=${() => openTask()}>Nova tarefa<//>`}>
    <div class="toolbar"><${Tabs} label="Ver por" value=${view} onChange=${setView} options=${[['listas', 'Por lista'], ['data', 'Por data']]} />
      ${view === 'listas' && html`<div class="push"><${Btn} icon="settings" small onClick=${() => openMenu('Listas', [...cats().map((c) => ({ icon: 'pencil', label: c.name, run: () => editCat(c) })), { icon: 'plus', label: 'Nova lista', run: () => editCat() }])}>Listas<//></div>`}</div>
    ${view === 'listas' ? html`<div class="cols masonry">${cats().map((c) => html`<${TaskList} key=${c.id} cat=${c} title=${c.name} />`)}</div>`
      : open.length ? groups.map(([name, test]) => { const list = open.filter(test).sort(byDue); return list.length ? html`<${Card} key=${name} title=${name} count=${list.length}><div class="rows">${list.map((t) => html`<${TaskRow} key=${t.id} t=${t} showCat />`)}</div><//>` : null; }) : html`<${Card}><${Empty} icon="square-check-big" title="Nenhuma tarefa pendente" text="O que você anotar com data aparece aqui e no calendário." /><//>`}
  <//>`;
}
