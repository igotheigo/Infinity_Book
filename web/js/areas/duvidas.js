import { html, useState, Page, Card, Btn, Empty, Tabs, Chip, Icon } from '../lib/ui.js';
import { all, add, set } from '../lib/store.js';
import { openForm, removable } from '../lib/form.js';
import { today, relDay } from '../lib/dates.js';
import { EDIT } from '../lib/nav.js';
import { AddLine } from './tarefas.js';

export const openDoubt = (d = {}) => openForm({
  title: d.id ? 'Dúvida' : 'Nova dúvida', value: d,
  fields: [{ k: 'title', label: 'O que você quer entender', type: 'textarea', rows: 2, required: true }, { k: 'area', label: 'Assunto', list: () => [...new Set(['Matemática', 'Português', 'História', 'Biologia', 'Física', 'Química', 'Idiomas', 'Vida', ...all('doubt').map((x) => x.area).filter(Boolean)])] }, { k: 'answer', label: 'Resposta', type: 'textarea', rows: 5, hint: 'Ao escrever a resposta, a dúvida passa para Resolvidas.' }, { k: 'link', label: 'Onde achei', type: 'url', autocapitalize: 'off' }],
  onSave: (v) => { const data = { ...v, solved: v.answer?.trim() ? d.solved || today() : null }; if (d.id) set(d.id, data); else add('doubt', data); }, onDelete: removable(d, 'Dúvida apagada'),
});
EDIT.doubt = openDoubt;

export default function Duvidas() {
  const [view, setView] = useState('open'); const [area, setArea] = useState(''); const all_ = all('doubt'); const open = all_.filter((d) => !d.solved); const solved = all_.filter((d) => d.solved);
  const base = view === 'open' ? open : solved; const areas = [...new Set(base.map((d) => d.area).filter(Boolean))]; const list = base.filter((d) => !area || d.area === area).sort((a, b) => (view === 'open' ? a.at - b.at : (b.solved || '').localeCompare(a.solved || '')));
  return html`<${Page} title="Dúvidas" sub="Anote na hora, responda quando descobrir." actions=${html`<${Btn} kind="primary" icon="plus" onClick=${() => openDoubt()}>Nova dúvida<//>`}>
    <div class="toolbar"><${Tabs} label="Situação" value=${view} onChange=${(v) => { setView(v); setArea(''); }} options=${[['open', 'Abertas', open.length], ['solved', 'Resolvidas', solved.length]]} />${areas.length > 1 && html`<div class="filters">${['', ...areas].map((a) => html`<button type="button" class="filter" aria-pressed=${a === area ? 'true' : 'false'} onClick=${() => setArea(a)}>${a || 'Todas'}</button>`)}</div>`}</div>
    <${Card}>${view === 'open' && html`<${AddLine} placeholder="Por que…?" label="Nova dúvida" onAdd=${(t) => add('doubt', { title: t })} />`}
      ${list.length ? html`<div class="rows">${list.map((d) => html`<button type="button" class="row press doubt" key=${d.id} onClick=${() => openDoubt(d)}><span class="tile-icon"><${Icon} name=${d.solved ? 'lightbulb' : 'circle-question-mark'} size=${18} /></span><span class="row-main"><strong>${d.title}</strong>${d.answer && html`<p class="answer">${d.answer}</p>`}<small>${d.area && html`<${Chip}>${d.area}<//>`}<span>${d.solved ? `resolvida ${relDay(d.solved)}` : relDay(today(new Date(d.at)))}</span></small></span></button>`)}</div>` : html`<${Empty} icon="circle-question-mark" title=${view === 'open' ? 'Nenhuma dúvida aberta' : 'Nada resolvido ainda'} text=${view === 'open' ? 'Uma pergunta escrita na caixa de entrada também vem para cá.' : 'Abra uma dúvida e escreva a resposta.'} />`}<//><//>`;
}
