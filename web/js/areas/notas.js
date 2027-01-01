import { html, useState, useEffect, useLayoutEffect, useRef, Page, Card, Btn, IconBtn, Empty, Icon, go, openMenu } from '../lib/ui.js';
import { all, get, add, set } from '../lib/store.js';
import { EDIT } from '../lib/nav.js';
import { today, relDay } from '../lib/dates.js';
import { paintAll, unpack, W } from '../lib/ink.js';
import { isDark } from '../lib/inkpad.js';
import { nameOf } from '../lib/note-text.js';
import { NoteEditor, inkOf, folders, dropNote, openFolder } from '../lib/note-editor.js';

export const newNote = (data = {}) => go(`notas/${add('note', { ed: Date.now(), ...data })}`);
EDIT.note = (n) => n && go(`notas/${n.id}`);
const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const TOP = 620;

// Miniatura: o mesmo papel, reduzido, com o texto e os traços do começo.
function Mini({ n }) {
  const box = useRef(); const page = useRef(); const canvas = useRef(); const list = inkOf(n.id); const key = `${n.ed}-${list.length}`; const theme = isDark();
  useLayoutEffect(() => {
    const draw = () => { const w = box.current?.clientWidth; if (!w) return; const k = w / (list.length ? W : 290); page.current.style.transform = `scale(${k})`; const c = canvas.current; const d = k * Math.min(2, devicePixelRatio || 1); c.width = Math.round(W * d); c.height = Math.round(TOP * d); if (!list.length) return; const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); paintAll(g, list.flatMap((x) => (x.s || []).map(unpack)).sort((a, b) => a.n - b.n), theme, 0, TOP); };
    draw(); const o = new ResizeObserver(draw); o.observe(box.current); return () => o.disconnect();
  }, [key, theme]);
  return html`<span class="note-mini" ref=${box} aria-hidden="true"><span class=${list.length ? "note-page" : "note-page note-short"} ref=${page} data-paper=${n.paper || 'pautado'} data-size=${n.size || 'm'}><span class="note-words">${(n.body || '').slice(0, 900)}</span></span><canvas ref=${canvas}></canvas></span>`;
}
const menu = (n) => openMenu(nameOf(n), [{ icon: n.pin ? 'pin-off' : 'pin', label: n.pin ? 'Soltar do topo' : 'Fixar no topo', run: () => set(n.id, { pin: n.pin ? null : true }) }, { icon: 'folder', label: n.folder ? `Pasta: ${n.folder}` : 'Colocar em uma pasta', run: () => openFolder(n) }, { icon: 'trash-2', label: 'Apagar', danger: true, run: () => dropNote(n) }]);

export default function Notas({ tab }) {
  const [q, setQ] = useState(''); const [dir, setDir] = useState(''); const open = tab && get(tab);
  useEffect(() => { if (tab && !open) location.replace('#/notas'); }, [tab, Boolean(open)]);
  if (open) return html`<${NoteEditor} key=${tab} id=${tab} />`;
  const list = all('note'); const dirs = folders(); const at = dirs.includes(dir) ? dir : ''; const needle = fold(q.trim());
  const shown = list.filter((n) => (!at || n.folder === at) && (!needle || fold(`${n.title || ''} ${n.body || ''} ${n.folder || ''}`).includes(needle))).sort((a, b) => Number(Boolean(b.pin)) - Number(Boolean(a.pin)) || (b.ed || b.at) - (a.ed || a.at));
  const create = () => newNote(at ? { folder: at } : {});
  return html`<${Page} title="Anotações" sub=${list.length ? null : 'Digite, escreva à mão ou desenhe.'} actions=${html`<${Btn} kind="primary" icon="plus" onClick=${create}>Nova anotação<//>`}>
    ${list.length > 0 && html`<div class="note-find"><label class="note-search"><${Icon} name="search" size=${18} /><input type="search" placeholder="Buscar nas anotações" aria-label="Buscar nas anotações" value=${q} onInput=${(e) => setQ(e.target.value)} /></label>${dirs.length > 0 && html`<div class="filters">${['', ...dirs].map((d) => html`<button type="button" class="filter" aria-pressed=${d === at ? 'true' : 'false'} onClick=${() => setDir(d)}>${d || 'Todas'}</button>`)}</div>`}</div>`}
    ${shown.length ? html`<div class="notes">${shown.map((n) => html`<article class="note-card" key=${n.id}><button type="button" class="press" onClick=${() => go(`notas/${n.id}`)}><${Mini} n=${n} /><strong>${n.pin && html`<${Icon} name="pin" size=${14} />`}${nameOf(n)}</strong><small>${relDay(today(new Date(n.ed || n.at)))}${n.folder ? `, ${n.folder}` : ''}</small></button><${IconBtn} icon="ellipsis" label=${`Opções de ${nameOf(n)}`} onClick=${() => menu(n)} /></article>`)}</div>`
    : html`<${Card}>${list.length ? html`<${Empty} icon="search" title="Nenhuma anotação assim" text="A busca olha o título, o texto digitado e a pasta. O que foi escrito à mão não entra." />` : html`<${Empty} icon="pencil-line" title="Sua primeira anotação" text="Tem caneta, lápis, marca-texto e borracha. Dá para digitar e escrever à mão no mesmo papel."><${Btn} kind="primary" icon="plus" onClick=${create}>Nova anotação<//><//>`}<//>`}<//>`;
}
