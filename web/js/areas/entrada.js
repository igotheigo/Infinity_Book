import { html, Page, Card, Empty, IconBtn, openMenu, go, plural } from '../lib/ui.js';
import { all, del } from '../lib/store.js';
import { CaptureBox, pickDest } from '../lib/capture-box.js';
import { pending, destInfo, cats, move, discard, read } from '../lib/capture.js';
import { today, relDay, cap } from '../lib/dates.js';

const when = (at) => cap(relDay(today(new Date(at))));
export default function Entrada() {
  const wait = pending(); const done = all('capture').filter((c) => c.dest).sort((a, b) => b.at - a.at).slice(0, 60);
  return html`<${Page} title="Caixa de entrada" sub="Escreva uma frase e ela vai para o lugar certo. Quando você muda o lugar, a caixa aprende para a próxima.">
    <${CaptureBox} />
    ${wait.length > 0 && html`<${Card} title="Para decidir" count=${wait.length}><div class="rows">${wait.map((c) => html`<div class="row row-wrap" key=${c.id}><div class="row-main"><strong>${c.text}</strong><small>${when(c.at)}</small></div>
      <div class="decide">${read(c.text).ranking.slice(0, 2).map((r) => html`<button type="button" class="filter" onClick=${() => move(c.id, r.dest)}>${destInfo(r.dest, cats()).label}</button>`)}<button type="button" class="filter" onClick=${() => pickDest(c.text, null, (d) => move(c.id, d))}>Escolher lugar</button><${IconBtn} icon="trash-2" label="Descartar" onClick=${() => discard(c.id)} /></div></div>`)}</div><//>`}
    <${Card} title="Já guardado" note=${done.length ? plural(done.length, 'frase', 'frases') : null}>${done.length ? html`<div class="rows">${done.map((c) => { const to = destInfo(c.dest, cats()); return html`<div class="row" key=${c.id}><button type="button" class="row-main press" onClick=${() => go(to.route)}><strong>${c.text}</strong><small><span>${to.label}</span><span>${when(c.at)}</span></small></button>
      <${IconBtn} icon="ellipsis" label="Opções" onClick=${() => openMenu(c.text, [{ icon: 'inbox', label: 'Mudar de lugar', run: () => pickDest(c.text, c.dest, (d) => move(c.id, d)) }, { icon: 'x', label: 'Tirar só do histórico', run: () => del(c.id) }, { icon: 'trash-2', label: 'Apagar o que foi guardado', danger: true, run: () => discard(c.id) }])} /></div>`; })}</div>` : html`<${Empty} icon="inbox" title="Nada guardado por aqui ainda" text="Experimente “comprar arroz, feijão e leite” ou “aniversário da avó 28/12”." />`}<//>
  <//>`;
}
