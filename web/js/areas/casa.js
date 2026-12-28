import { html, Page, Card, Tabs, Btn, Check, Empty, IconBtn, go, cx, Bar, plural } from '../lib/ui.js';
import { all, add, addMany, set, remove } from '../lib/store.js';
import { openForm, removable } from '../lib/form.js';
import { today, addDays, diffDays, relDay } from '../lib/dates.js';
import { EDIT } from '../lib/nav.js';
import { cats } from '../lib/capture.js';
import { TaskList, AddLine } from './tarefas.js';
import { toast } from '../lib/toast.js';

export const openChore = (c = {}) => openForm({
  title: c.id ? 'Rotina da casa' : 'Nova rotina', value: { every: 7, ...c },
  fields: [{ k: 'title', label: 'O que fazer', required: true }, { k: 'every', label: 'Repetir a cada', type: 'number', min: 1, step: 1, unit: 'dias', half: true, required: true }, { k: 'last', label: 'Feito por último', type: 'date', half: true }, { k: 'room', label: 'Cômodo', list: ['Cozinha', 'Banheiro', 'Quarto', 'Sala', 'Lavanderia', 'Quintal'] }],
  onSave: (v) => { if (c.id) set(c.id, v); else add('chore', v); }, onDelete: removable(c, 'Rotina apagada'),
});
EDIT.chore = openChore;
export const choreDue = (c) => (c.last ? addDays(c.last, c.every || 7) : today());
const openShop = (s = {}) => openForm({ title: 'Item da lista', value: s, fields: [{ k: 'title', label: 'Produto', required: true }, { k: 'qty', label: 'Quantidade', placeholder: '2 pacotes' }, { k: 'where', label: 'Onde comprar', list: ['Mercado', 'Farmácia', 'Feira', 'Padaria', 'Internet'] }], onSave: (v) => { if (s.id) set(s.id, v); else add('shop', v); }, onDelete: removable(s, 'Item apagado') });
EDIT.shop = openShop;

const STARTER = [['Trocar a roupa de cama', 14, 'Quarto'], ['Limpar o banheiro', 7, 'Banheiro'], ['Passar pano no chão', 7, 'Sala'], ['Limpar a geladeira', 30, 'Cozinha'], ['Lavar roupa', 4, 'Lavanderia'], ['Tirar o lixo', 2, 'Cozinha']];

function Routine() {
  const now = today(); const list = all('chore').map((c) => ({ ...c, due: choreDue(c) })).sort((a, b) => (a.due < b.due ? -1 : 1));
  if (!list.length) return html`<${Card}><${Empty} icon="brush-cleaning" title="Monte a rotina da casa" text="Diga de quanto em quanto tempo cada coisa se repete e o painel avisa quando chega a vez."><div class="toolbar center"><${Btn} kind="primary" onClick=${() => addMany('chore', STARTER.map(([title, every, room]) => ({ title, every, room })))}>Começar com 6 sugestões<//><${Btn} icon="plus" onClick=${() => openChore()}>Criar a minha<//></div><//><//>`;
  return html`<${Card} title="Quando fazer" action=${html`<${IconBtn} icon="plus" label="Nova rotina" onClick=${() => openChore()} />`}><div class="rows">${list.map((c) => { const left = diffDays(now, c.due); return html`<div class="row" key=${c.id}><button type="button" class="row-main press" onClick=${() => openChore(c)}><strong>${c.title}</strong><small><span class=${left <= 0 ? 'late' : ''}>${!c.last ? 'ainda não feito' : left < 0 ? `atrasado ${plural(-left, 'dia', 'dias')}` : left === 0 ? 'é hoje' : `próxima ${relDay(c.due)}`}</span><span>a cada ${plural(c.every, 'dia', 'dias')}</span>${c.room && html`<span>${c.room}</span>`}</small>
    ${c.last && html`<${Bar} value=${Math.min(1, diffDays(c.last, now) / c.every)} color=${left <= 0 ? 3 : 0} label="Tempo desde a última vez" />`}</button>
    <${Btn} small kind=${left <= 0 ? 'primary' : 'soft'} disabled=${c.last === now} onClick=${() => { const before = c.last || null; set(c.id, { last: now }); toast(`${c.title}: feito`, { action: 'Desfazer', onAction: () => set(c.id, { last: before }) }); }}>${c.last === now ? 'Feito hoje' : 'Fiz'}<//></div>`; })}</div><//>`;
}
function Shopping() {
  const list = all('shop'); const open = list.filter((s) => !s.done).sort((a, b) => (a.where || '').localeCompare(b.where || '') || a.at - b.at); const done = list.filter((s) => s.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
  const groups = [...new Set(open.map((s) => s.where || ''))];
  const row = (s) => html`<div class=${cx('row', s.done && 'done')} key=${s.id}><${Check} round on=${s.done} label=${`Peguei ${s.title}`} color=${1} onChange=${(v) => set(s.id, { done: v, doneAt: v ? Date.now() : null })} /><button type="button" class="row-main press" onClick=${() => openShop(s)}><strong>${s.title}</strong></button>${s.qty && html`<span class="row-end">${s.qty}</span>`}</div>`;
  return html`<${Card} title="Lista de compras" count=${open.length || null}>
    <${AddLine} placeholder="Adicionar: arroz, feijão, leite" label="Adicionar à lista de compras" onAdd=${(t) => addMany('shop', t.split(/\s*,\s*/).filter(Boolean).map((title) => ({ title: title[0].toUpperCase() + title.slice(1) })))} />
    ${groups.map((g) => html`${groups.length > 1 && html`<h3 class="group-title">${g || 'Sem lugar'}</h3>`}<div class="rows">${open.filter((s) => (s.where || '') === g).map(row)}</div>`)}
    ${!list.length && html`<${Empty} icon="shopping-cart" title="Lista vazia" text="Separe por vírgula para adicionar vários de uma vez." />`}
    ${done.length > 0 && html`<h3 class="group-title">No carrinho</h3><div class="rows">${done.map(row)}</div><div class="more"><${Btn} icon="check" onClick=${() => remove(done.map((s) => s.id), 'Compra encerrada')}>Encerrar compra<//></div>`}<//>`;
}

export default function Casa({ tab }) {
  const view = ['rotina', 'compras'].includes(tab) ? tab : 'afazeres'; const cat = cats().find((c) => c.id === 'casa') || cats()[0];
  const late = all('chore').filter((c) => choreDue(c) <= today()).length;
  return html`<${Page} title="Casa">
    <${Tabs} label="Partes da casa" value=${view} onChange=${(v) => go(v === 'afazeres' ? 'casa' : `casa/${v}`)} options=${[['afazeres', 'Afazeres'], ['rotina', 'Rotina', late], ['compras', 'Compras', all('shop').filter((s) => !s.done).length]]} />
    ${view === 'afazeres' ? html`<div class="cols"><${TaskList} cat=${cat} title="Afazeres" /><${Routine} /></div>` : view === 'rotina' ? html`<${Routine} />` : html`<${Shopping} />`}<//>`;
}
