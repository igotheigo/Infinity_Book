import { html, useState, useEffect, useLayoutEffect, useRef, Icon, IconBtn, go, cx, openMenu, Tabs, openSheet, SheetHead } from './ui.js';
import { all, get, set, commit, subscribe, uid, del, remove } from './store.js';
import { openForm } from './form.js';
import { toast } from './toast.js';
import { Pad } from './inkpad.js';
import { Chunks, colorsOf, sign, SIZES } from './ink.js';
import { toggleList, enter, tick, nameOf, BOX, DOT } from './note-text.js';

const KEY = 'infinity-caneta';
const mine = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const keep = (patch) => { try { localStorage.setItem(KEY, JSON.stringify({ ...mine(), ...patch })); } catch { /* segue sem lembrar */ } };
const PAPERS = [['pautado', 'Pautado'], ['liso', 'Liso'], ['quadriculado', 'Quadriculado'], ['pontilhado', 'Pontilhado']];
const TEXT = [['p', 'Pequeno'], ['m', 'Médio'], ['g', 'Grande']];
const TOOLS = [[0, 'Caneta', 'pen-tool'], [1, 'Lápis', 'pencil'], [2, 'Marca-texto', 'highlighter'], ['borracha', 'Borracha', 'eraser']];
export const inkOf = (id) => all('ink').filter((c) => c.note === id);
export const folders = () => [...new Set(all('note').map((n) => n.folder).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
export const dropNote = (n) => remove([n.id, ...inkOf(n.id).map((c) => c.id)], 'Anotação apagada');
export const openFolder = (n) => openForm({ title: 'Pasta', value: { folder: n.folder }, fields: [{ k: 'folder', label: 'Nome da pasta', list: folders, max: 40, hint: 'Deixe vazio para tirar da pasta.' }], onSave: (v) => set(n.id, { folder: v.folder?.trim() || null }) });

export function NoteEditor({ id }) {
  const note = get(id); const first = useRef(note).current; const was = useRef(mine()).current;
  const el = { stage: useRef(), scroll: useRef(), paper: useRef(), page: useRef(), tiles: useRef(), live: useRef(), text: useRef(), box: useRef() };
  const pad = useRef(); const ink = useRef(); const past = useRef([]); const future = useRef([]); const wait = useRef(0); const draft = useRef({}); const seen = useRef(''); const own = useRef(false);
  const [mode, setMode] = useState(was.mode === 'draw' ? 'draw' : 'type'); const [tool, setTool] = useState(was.tool ?? 0); const [pick, setPick] = useState({ 0: [0, 1], 1: [0, 1], 2: [0, 1], ...was.pick }); const [finger, setFinger] = useState(was.finger ?? true); const [zoom, setZoom] = useState(1); const [, redraw] = useState(0); const bump = () => redraw((n) => n + 1);

  const save = () => {
    clearTimeout(wait.current); wait.current = 0; const ops = ink.current.take(id); const patch = draft.current; draft.current = {};
    if (!ops.length && !Object.keys(patch).length) return; const data = { ed: Date.now() }; for (const [k, v] of Object.entries(patch)) data[k] = v === '' ? null : v;
    own.current = true; commit([...ops, { op: 'patch', id, data }]); own.current = false; seen.current = sign(inkOf(id));
  };
  const soon = (ms = 700) => { clearTimeout(wait.current); wait.current = setTimeout(save, ms); };
  const write = (patch) => { Object.assign(draft.current, patch); soon(); };
  const store = (c) => { ink.current.apply(c, uid); soon(); };

  useLayoutEffect(() => {
    ink.current = new Chunks(inkOf(id)); seen.current = sign(inkOf(id)); el.text.current.value = first.body || '';
    const p = new Pad({ ...Object.fromEntries(Object.entries(el).map(([k, r]) => [k, r.current])), onZoom: setZoom,
      onInk: (c) => { past.current.push(c); if (past.current.length > 200) past.current.shift(); future.current = []; store(c); bump(); },
      onPen: () => { if (mine().pen) return; keep({ pen: true, finger: false }); setFinger(false); toast('Caneta encontrada: agora só ela escreve, e o dedo move o papel.', { ms: 5000 }); } });
    pad.current = p; p.load(ink.current.strokes()); document.fonts?.load('18px Nunito').then(() => pad.current && p.grow()).catch(() => {});
    // Mudança feita em outro aparelho: entra quando não há nada meu esperando para salvar.
    const off = subscribe(() => {
      if (own.current || wait.current || p.cur || p.cutting) return; const now = sign(inkOf(id)); const n = get(id); if (!n) return;
      if (now !== seen.current) { seen.current = now; ink.current = new Chunks(inkOf(id)); past.current = []; future.current = []; p.load(ink.current.strokes()); }
      if (el.text.current.value !== (n.body || '')) { const a = el.text.current.selectionStart; el.text.current.value = n.body || ''; el.text.current.setSelectionRange(a, a); p.grow(); }
    });
    const hide = () => { if (document.hidden) save(); }; addEventListener('pagehide', save); document.addEventListener('visibilitychange', hide);
    const vv = window.visualViewport; const fit = () => { if (!vv || !el.box.current) return; const low = innerHeight - vv.height - vv.offsetTop; el.box.current.style.bottom = `${low > 60 && vv.scale === 1 ? low : 0}px`; }; vv?.addEventListener('resize', fit); vv?.addEventListener('scroll', fit);
    if (!first.body && !first.title && mode === 'type') el.text.current.focus({ preventScroll: true });
    return () => { off(); removeEventListener('pagehide', save); document.removeEventListener('visibilitychange', hide); vv?.removeEventListener('resize', fit); vv?.removeEventListener('scroll', fit); save(); p.destroy(); pad.current = null; const n = get(id); if (n && !n.title && !(n.body || '').trim() && !inkOf(id).length) del(id); };
  }, []);
  useLayoutEffect(() => { const p = pad.current; p.drawing = mode === 'draw'; p.finger = finger; p.tool = tool === 'borracha' ? { t: tool } : { t: tool, c: pick[tool][0], w: pick[tool][1] }; keep({ mode, tool, pick, finger }); }, [mode, tool, pick, finger]);
  useLayoutEffect(() => { pad.current.grow(); }, [note?.size, note?.paper]);
  useEffect(() => { document.documentElement.classList.add('in-note'); return () => document.documentElement.classList.remove('in-note'); }, []);
  if (!note) return null;

  const step = (from, to) => { const c = from.current.pop(); if (!c) return; const back = { add: c.del, del: c.add }; to.current.push(back); pad.current.change(back); store(back); bump(); };
  const typing = mode === 'type'; const cmd = (c) => { el.text.current.focus({ preventScroll: true }); document.execCommand(c); };
  const edit = (r) => { const t = el.text.current; if (!r) return; t.focus({ preventScroll: true }); t.setSelectionRange(r.from, r.to); const ok = r.text ? document.execCommand('insertText', false, r.text) : r.to > r.from ? document.execCommand('delete') : true; if (!ok) t.setRangeText(r.text, r.from, r.to); t.setSelectionRange(r.at, r.at); changed(); };
  const changed = () => { write({ body: el.text.current.value }); pad.current.grow(); };
  const list = (mark) => { const t = el.text.current; edit(toggleList(t.value, t.selectionStart, t.selectionEnd, mark)); };
  const choose = (k) => { setMode('draw'); setTool(k); };
  const zoomTo = (z) => { const p = pad.current; p.scaleTo(z, el.scroll.current.clientWidth / 2, p.view / 3); p.settle(); };
  const paper = note.paper || 'pautado'; const size = note.size || 'm';
  const look = () => openSheet(({ drag, dismiss }) => { const n = get(id) || {}; const [f, setF] = useState(mine().finger ?? true); const [, again] = useState(0); const put = (v) => { set(id, v); again((x) => x + 1); };
    return html`<${SheetHead} title="Papel e escrita" drag=${drag} right=${html`<${IconBtn} icon="x" label="Fechar" onClick=${dismiss} />`} /><div class="sheet-body note-look"><h3>Papel</h3><div class="papers">${PAPERS.map(([k, l]) => html`<button type="button" class="press" aria-pressed=${(n.paper || 'pautado') === k ? 'true' : 'false'} onClick=${() => put({ paper: k })}><i class="mini-paper" data-paper=${k}></i>${l}</button>`)}</div>
      <h3>Tamanho da letra</h3><${Tabs} label="Tamanho da letra" value=${n.size || 'm'} onChange=${(v) => put({ size: v })} options=${TEXT} />
      <h3>Dedo</h3><${Tabs} label="O que o dedo faz" value=${f ? 'draw' : 'move'} onChange=${(v) => { setF(v === 'draw'); setFinger(v === 'draw'); keep({ finger: v === 'draw' }); }} options=${[['draw', 'Escreve'], ['move', 'Só move o papel']]} /><p class="hint">Use “Só move o papel” se você tem uma caneta. Com dois dedos você sempre move e amplia.</p></div>`; }, { title: 'Papel e escrita' });
  const more = () => openMenu(nameOf({ ...note, ...draft.current }), [
    { icon: 'sticky-note', label: 'Papel e escrita', run: look }, { icon: note.pin ? 'pin-off' : 'pin', label: note.pin ? 'Soltar do topo' : 'Fixar no topo', run: () => set(id, { pin: note.pin ? null : true }) }, { icon: 'folder', label: note.folder ? `Pasta: ${note.folder}` : 'Colocar em uma pasta', run: () => openFolder(get(id)) },
    pad.current.strokes.length > 0 && { icon: 'eraser', label: 'Apagar só os desenhos', run: () => { const c = { add: [], del: pad.current.strokes.slice() }; past.current.push(c); future.current = []; pad.current.change(c); store(c); bump(); toast('Desenhos apagados', { action: 'Desfazer', onAction: () => pad.current && step(past, future) }); } },
    { icon: 'trash-2', label: 'Apagar anotação', danger: true, run: () => { save(); go('notas'); setTimeout(() => dropNote(get(id) || { id }), 60); } }]);
  const colors = tool === 'borracha' ? [] : colorsOf(tool);

  return html`<section class=${cx('note', typing && 'typing')} ref=${el.box} aria-label="Anotação">
    <header class="note-top"><${IconBtn} icon="arrow-left" label="Voltar para as anotações" onClick=${() => go('notas')} /><input class="note-title" aria-label="Título" placeholder="Título" maxlength="120" autocomplete="off" enterkeyhint="next" defaultValue=${first.title || ''} value=${draft.current.title ?? note.title ?? ''} onInput=${(e) => { write({ title: e.target.value }); bump(); }} onKeyDown=${(e) => { if (e.key === 'Enter') { e.preventDefault(); setMode('type'); el.text.current.focus({ preventScroll: true }); } }} />
      <${IconBtn} icon="undo-2" label="Desfazer" disabled=${!typing && !past.current.length} onMouseDown=${(e) => e.preventDefault()} onClick=${() => (typing ? cmd('undo') : step(past, future))} /><${IconBtn} icon="redo-2" label="Refazer" disabled=${!typing && !future.current.length} onMouseDown=${(e) => e.preventDefault()} onClick=${() => (typing ? cmd('redo') : step(future, past))} /><${IconBtn} icon="ellipsis" label="Opções da anotação" onClick=${more} /></header>
    <div class="note-stage" ref=${el.stage}><div class="note-scroll" ref=${el.scroll}><div class="note-paper" ref=${el.paper}><div class="note-page" ref=${el.page} data-paper=${paper} data-size=${size}><textarea ref=${el.text} aria-label="Texto da anotação" placeholder=${typing ? 'Escreva aqui' : ''} maxlength="100000" spellcheck="true" tabindex=${typing ? 0 : -1} readonly=${!typing} onInput=${changed} onClick=${(e) => { const t = e.target; if (t.selectionStart !== t.selectionEnd) return; const box = t.getBoundingClientRect(); const s = pad.current.s; if ((e.clientX - box.left) / s > 46) return; edit(tick(t.value, t.selectionStart)); }} onKeyDown=${(e) => { if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return; const t = e.target; const r = t.selectionStart === t.selectionEnd && enter(t.value, t.selectionStart); if (r) { e.preventDefault(); edit(r); } }}></textarea></div><div class="note-tiles" ref=${el.tiles}></div></div></div><canvas class="note-live" ref=${el.live} aria-hidden="true"></canvas>
      ${zoom > 1.02 && html`<button type="button" class="note-zoom num" onClick=${() => zoomTo(1)}>${Math.round(zoom * 100)}%<${Icon} name="x" size=${14} /></button>`}</div>
    <div class="note-tray" role="toolbar" aria-label="Ferramentas">
      ${!typing && tool !== 'borracha' && html`<div class="note-row note-colors">${colors.map(([name, a, b], i) => html`<button type="button" key=${`${tool}-${i}`} class="ink-dot" aria-label=${name} title=${name} aria-pressed=${pick[tool][0] === i ? 'true' : 'false'} style=${{ '--a': a, '--b': b }} onClick=${() => setPick({ ...pick, [tool]: [i, pick[tool][1]] })}><i></i></button>`)}<span class="note-sep"></span>${SIZES[tool].map((w, i) => html`<button type="button" key=${`w${i}`} class="ink-size" aria-label=${['Fino', 'Médio', 'Grosso'][i]} title=${['Fino', 'Médio', 'Grosso'][i]} aria-pressed=${pick[tool][1] === i ? 'true' : 'false'} onClick=${() => setPick({ ...pick, [tool]: [pick[tool][0], i] })}><i style=${{ height: `${tool === 2 ? 5 + i * 4 : 2 + i * 2.5}px` }}></i></button>`)}</div>`}
      ${!typing && tool === 'borracha' && html`<p class="note-row note-tip">Passe por cima do traço para apagar.</p>`}
      <div class="note-row note-tools"><button type="button" class="note-tool" aria-pressed=${typing ? 'true' : 'false'} onClick=${() => { setMode('type'); setTimeout(() => el.text.current?.focus({ preventScroll: true }), 0); }}><${Icon} name="type" size=${22} /><span>Digitar</span></button><span class="note-sep"></span>
        ${TOOLS.map(([k, l, icon]) => html`<button type="button" class="note-tool" key=${k} aria-pressed=${!typing && tool === k ? 'true' : 'false'} onClick=${() => choose(k)}><${Icon} name=${icon} size=${22} /><span>${l}</span></button>`)}</div>
      ${typing && html`<div class="note-row note-marks"><button type="button" class="filter" onMouseDown=${(e) => e.preventDefault()} onClick=${() => list(BOX)}><${Icon} name="list-todo" size=${17} />Caixinhas</button><button type="button" class="filter" onMouseDown=${(e) => e.preventDefault()} onClick=${() => list(DOT)}><${Icon} name="list" size=${17} />Lista</button><button type="button" class="filter" onClick=${look}><${Icon} name="sticky-note" size=${17} />Papel</button></div>`}</div></section>`;
}
