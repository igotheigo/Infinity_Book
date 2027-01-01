import { html, useEffect, Page, Card, Tabs, Btn, Empty, IconBtn, go, Bar, plural } from '../lib/ui.js';
import { all, add, addMany, set } from '../lib/store.js';
import { openForm, removable } from '../lib/form.js';
import { today, addDays, diffDays, relDay } from '../lib/dates.js';
import { EDIT } from '../lib/nav.js';
import { cats } from '../lib/capture.js';
import { TaskList } from './tarefas.js';
import { toast } from '../lib/toast.js';

export const openChore = (c = {}) => openForm({
  title: c.id ? 'Rotina da casa' : 'Nova rotina', value: { every: 7, ...c },
  fields: [{ k: 'title', label: 'O que fazer', required: true }, { k: 'every', label: 'Repetir a cada', type: 'number', min: 1, step: 1, unit: 'dias', half: true, required: true }, { k: 'last', label: 'Feito por último', type: 'date', half: true }, { k: 'room', label: 'Cômodo', list: ['Cozinha', 'Banheiro', 'Quarto', 'Sala', 'Lavanderia', 'Quintal'] }],
  onSave: (v) => { if (c.id) set(c.id, v); else add('chore', v); }, onDelete: removable(c, 'Rotina apagada'),
});
EDIT.chore = openChore;
export const choreDue = (c) => (c.last ? addDays(c.last, c.every || 7) : today());
const STARTER = [['Trocar a roupa de cama', 14, 'Quarto'], ['Limpar o banheiro', 7, 'Banheiro'], ['Passar pano no chão', 7, 'Sala'], ['Limpar a geladeira', 30, 'Cozinha'], ['Lavar roupa', 4, 'Lavanderia'], ['Tirar o lixo', 2, 'Cozinha']];

function Routine() {
  const now = today(); const list = all('chore').map((c) => ({ ...c, due: choreDue(c) })).sort((a, b) => (a.due < b.due ? -1 : 1));
  if (!list.length) return html`<${Card}><${Empty} icon="brush-cleaning" title="Monte a rotina da casa" text="Diga de quanto em quanto tempo cada coisa se repete e o painel avisa quando chega a vez."><div class="toolbar center"><${Btn} kind="primary" onClick=${() => addMany('chore', STARTER.map(([title, every, room]) => ({ title, every, room })))}>Começar com 6 sugestões<//><${Btn} icon="plus" onClick=${() => openChore()}>Criar a minha<//></div><//><//>`;
  return html`<${Card} title="Quando fazer" action=${html`<${IconBtn} icon="plus" label="Nova rotina" onClick=${() => openChore()} />`}><div class="rows">${list.map((c) => { const left = diffDays(now, c.due); return html`<div class="row" key=${c.id}><button type="button" class="row-main press" onClick=${() => openChore(c)}><strong>${c.title}</strong><small><span class=${left <= 0 ? 'late' : ''}>${!c.last ? 'ainda não feito' : left < 0 ? `atrasado ${plural(-left, 'dia', 'dias')}` : left === 0 ? 'é hoje' : `próxima ${relDay(c.due)}`}</span><span>a cada ${plural(c.every, 'dia', 'dias')}</span>${c.room && html`<span>${c.room}</span>`}</small>
    ${c.last && html`<${Bar} value=${Math.min(1, diffDays(c.last, now) / c.every)} color=${left <= 0 ? 3 : 0} label="Tempo desde a última vez" />`}</button>
    <${Btn} small kind=${left <= 0 ? 'primary' : 'soft'} disabled=${c.last === now} onClick=${() => { const before = c.last || null; set(c.id, { last: now }); toast(`${c.title}: feito`, { action: 'Desfazer', onAction: () => set(c.id, { last: before }) }); }}>${c.last === now ? 'Feito hoje' : 'Fiz'}<//></div>`; })}</div><//>`;
}
export default function Casa({ tab }) {
  const view = tab === 'rotina' ? tab : 'afazeres'; useEffect(() => { if (tab === 'compras') location.replace('#/treino/mercado'); }, [tab]); const cat = cats().find((c) => c.id === 'casa') || cats()[0];
  const late = all('chore').filter((c) => choreDue(c) <= today()).length;
  return html`<${Page} title="Casa">
    <${Tabs} label="Partes da casa" value=${view} onChange=${(v) => go(v === 'afazeres' ? 'casa' : `casa/${v}`)} options=${[['afazeres', 'Afazeres'], ['rotina', 'Rotina', late]]} />
    ${view === 'afazeres' ? html`<div class="cols"><${TaskList} cat=${cat} title="Afazeres" /><${Routine} /></div>` : html`<${Routine} />`}<//>`;
}
