import { html, useState, Page, Card, Btn, IconBtn, Empty, Photo, Icon, Tabs, cx } from '../lib/ui.js';
import { all, add, set } from '../lib/store.js';
import { openForm, removable } from '../lib/form.js';
import { today, relDay } from '../lib/dates.js';
import { money } from '../lib/money.js';
import { EDIT } from '../lib/nav.js';
import { openTx } from './financas.js';
import { toast } from '../lib/toast.js';

const PRIO = [['high', 'Quero muito'], ['mid', 'Quero'], ['low', 'Um dia']];
export const openWish = (w = {}) => openForm({ title: w.id ? 'Desejo' : 'Novo desejo', value: { prio: 'mid', ...w }, fields: [{ k: 'title', label: 'O que você quer', required: true }, { k: 'price', label: 'Preço', type: 'money', half: true }, { k: 'cat', label: 'Categoria', half: true, list: () => [...new Set(['Roupas', 'Casa', 'Tecnologia', 'Livros', 'Beleza', 'Estudo', ...all('wish').map((x) => x.cat).filter(Boolean)])] }, { k: 'prio', label: 'Vontade', type: 'chips', required: true, options: PRIO }, { k: 'link', label: 'Link', type: 'url', autocapitalize: 'off' }, { k: 'note', label: 'Anotação', type: 'textarea', rows: 2, placeholder: 'Tamanho, cor, onde vi…' }, { k: 'photo', label: 'Foto', type: 'photo' }], onSave: (v) => { if (w.id) set(w.id, v); else add('wish', v); }, onDelete: removable(w, 'Desejo apagado') });
EDIT.wish = openWish;
const safe = (l) => { try { const u = new URL(l); return /^https?:$/.test(u.protocol) ? u : null; } catch { return null; } };
const buy = (w) => { set(w.id, { bought: today() }); toast(`${w.title}: comprado`, { action: 'Lançar gasto', onAction: () => openTx({ type: 'out', desc: w.title, value: w.price, cat: 'outros' }) }); };

export default function Wishlist() {
  const [view, setView] = useState('quero'); const [cat, setCat] = useState(''); const list = all('wish'); const open = list.filter((w) => !w.bought); const got = list.filter((w) => w.bought); const base = view === 'quero' ? open : got; const catsList = [...new Set(base.map((w) => w.cat).filter(Boolean))]; const total = open.reduce((s, w) => s + (w.price || 0), 0);
  const shown = base.filter((w) => !cat || w.cat === cat).sort((a, b) => (view === 'quero' ? PRIO.findIndex(([p]) => p === a.prio) - PRIO.findIndex(([p]) => p === b.prio) || b.at - a.at : (b.bought || '').localeCompare(a.bought || '')));
  return html`<${Page} title="Wishlist" sub=${open.length ? `${open.length} na lista${total ? `, somam ${money(total)}` : ''}` : null} actions=${html`<${Btn} kind="primary" icon="plus" onClick=${() => openWish()}>Novo desejo<//>`}>
    <div class="toolbar"><${Tabs} label="Situação" value=${view} onChange=${(v) => { setView(v); setCat(''); }} options=${[['quero', 'Quero', open.length], ['comprei', 'Comprei', got.length]]} />${catsList.length > 1 && html`<div class="filters">${['', ...catsList].map((c) => html`<button type="button" class="filter" aria-pressed=${c === cat ? 'true' : 'false'} onClick=${() => setCat(c)}>${c || 'Tudo'}</button>`)}</div>`}</div>
    ${shown.length ? html`<div class="wishes">${shown.map((w) => { const link = safe(w.link); return html`<article class=${cx('card wish', w.photo && 'has-photo')} key=${w.id}><button type="button" class="press wish-open" onClick=${() => openWish(w)}>${w.photo && html`<${Photo} id=${w.photo} />`}<strong>${w.title}</strong>${w.price ? html`<b class="num">${money(w.price)}</b>` : null}<small class="meta">${w.prio === 'high' && !w.bought && html`<span class="late">quero muito</span>`}${w.cat && html`<span>${w.cat}</span>`}${w.bought && html`<span>${relDay(w.bought)}</span>`}</small></button>
      <div class="wish-do">${link && html`<a class="topic-link" href=${link.href} target="_blank" rel="noreferrer noopener"><${Icon} name="external-link" size=${15} />${link.hostname.replace(/^www\./, '')}</a>`}${view === 'quero' ? html`<${Btn} small icon="check" onClick=${() => buy(w)}>Comprei<//>` : html`<${IconBtn} icon="undo-2" label=${`Voltar ${w.title} para a lista`} onClick=${() => set(w.id, { bought: null })} />`}</div></article>`; })}</div>` : html`<${Card}><${Empty} icon="gift" title=${view === 'quero' ? 'Nada na lista' : 'Nada comprado ainda'} text=${view === 'quero' ? 'Escreva “quero comprar um fone 250 reais” na caixa de entrada.' : 'O que você marcar como comprado fica guardado aqui.'} /><//>`}<//>`;
}
