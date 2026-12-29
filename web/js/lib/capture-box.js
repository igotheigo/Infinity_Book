import { html, useState, useRef, useStore, Btn, Icon, IconBtn, openSheet, SheetHead, go } from './ui.js';
import { read, capture, move, discard, fly, destInfo, cats, allDests } from './capture.js';
import { details } from './inbox.js';
import { get, stopDemo } from './store.js';

export function pickDest(title, current, onPick) {
  openSheet(({ close, dismiss, drag }) => html`<${SheetHead} title="Guardar em" drag=${drag} right=${html`<${IconBtn} icon="x" label="Fechar" onClick=${dismiss} />`} />
    <div class="sheet-body stack"><p class="quote">${title}</p>${allDests().map(([group, list]) => html`<div><h3 class="group-title">${group}</h3><div class="chips" role="group" aria-label=${group}>${list.map(([d, l]) => html`<button type="button" aria-pressed=${d === current ? 'true' : 'false'} onClick=${() => { close(); onPick(d); }}>${l}</button>`)}</div></div>`)}</div>`, { title: 'Guardar em' });
}

export function CaptureBox({ autofocus, onSaved }) {
  useStore();
  const [text, setText] = useState('');
  const [chosen, setChosen] = useState(null);
  const [last, setLast] = useState(null);
  const field = useRef();
  const clean = text.trim();
  const guess = clean ? read(clean) : null;
  const dest = chosen || (guess?.sure ? guess.best : null);
  const save = (e, forced) => {
    e?.preventDefault();
    if (!clean) { field.current.focus(); return; }
    const box = field.current.getBoundingClientRect();
    const result = capture(clean, forced || chosen);
    if (result.dest) fly(box, clean, result.dest);
    setLast(result.id); setText(''); setChosen(null);
    field.current.focus({ preventScroll: true });
    onSaved?.(result);
  };
  const done = last && !clean ? get(last) : null;
  const options = guess ? guess.ranking.slice(0, 3).map((r) => r.dest) : [];
  const suggest = done && !done.dest ? read(done.text).ranking.slice(0, 3).map((r) => r.dest) : [];
  const where = (d) => destInfo(d, cats());
  return html`<form class="capture" onSubmit=${save}>
    <div class="capture-line"><${Icon} name="infinity" size=${24} /><input ref=${field} data-autofocus=${autofocus ? '' : undefined} value=${text} onInput=${(e) => { setText(e.target.value); setChosen(null); }} placeholder="O que você quer guardar?" aria-label="O que você quer guardar?" autocomplete="off" enterkeyhint="done" maxlength="500" />
      <${Btn} kind="primary" type="submit" cls=${clean ? '' : 'idle'} disabled=${!clean}>Guardar<//></div>
    <div class="capture-info" aria-live="polite">${clean
      ? dest
        ? html`<span class="goes">Vai para <b>${where(dest).label}</b></span>${details(guess.parsed, dest).map((d) => html`<${'span'} class="chip">${d}<//>`)}<button type="button" class="link" onClick=${() => pickDest(clean, dest, setChosen)}>Mudar</button>`
        : html`<span class="goes">Onde guardo?</span>${options.map((d) => html`<button type="button" class="filter" onClick=${() => save(null, d)}>${where(d).label}</button>`)}<button type="button" class="link" onClick=${() => pickDest(clean, null, (d) => save(null, d))}>Escolher lugar</button>`
      : done
        ? done.dest
          ? html`<${Icon} name="check" size=${16} cls="ok" /><span class="goes">Guardado em <button type="button" class="link strong" onClick=${() => go(where(done.dest).route)}>${where(done.dest).label}</button></span><button type="button" class="link" onClick=${() => pickDest(done.text, done.dest, (d) => move(done.id, d))}>Mudar</button><button type="button" class="link" onClick=${() => { discard(done.id); setText(done.text); setLast(null); field.current.focus(); }}>Desfazer</button>`
          : html`<span class="goes">Ficou na caixa. É para onde?</span>${suggest.map((d) => html`<button type="button" class="filter" onClick=${() => move(done.id, d)}>${where(d).label}</button>`)}<button type="button" class="link" onClick=${() => pickDest(done.text, null, (d) => move(done.id, d))}>Escolher lugar</button>`
        : html`<span>Escreva do seu jeito: “pagar internet dia 5 R$ 100”, “ler Dom Casmurro”, “dentista terça às 14h”.</span>`}</div>
  </form>`;
}
export function openCapture() {
  stopDemo(); // o que se guarda aqui é sempre de verdade, nunca do exemplo
  openSheet(({ dismiss, drag }) => html`<${SheetHead} title="Guardar algo" drag=${drag} right=${html`<${IconBtn} icon="x" label="Fechar" onClick=${dismiss} />`} /><div class="sheet-body"><${CaptureBox} autofocus /></div>`, { title: 'Guardar algo' });
  // No celular o teclado só abre se o foco acontecer dentro do toque.
  requestAnimationFrame(() => document.querySelector('.sheet .capture input')?.focus());
}
