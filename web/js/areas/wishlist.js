import { html, useState, Page, Card, Btn, IconBtn, Empty, Photo, Icon, Tabs, cx, openMenu } from '../lib/ui.js';
import { all, get, add, set, prefs, setPrefs } from '../lib/store.js';
import { openForm, removable, MoneyInput } from '../lib/form.js';
import { today, relDay, monthOf } from '../lib/dates.js';
import { money } from '../lib/money.js';
import { EDIT } from '../lib/nav.js';
import { NEED, WANTS, needOf, needRank, wantCat, fits } from '../lib/market.js';
import { skinStep, norm } from '../lib/inbox.js';
import { openTx, month } from './financas.js';
import { openProduct } from './skincare.js';

export const PLACES = ['Shein', 'Shopee', 'Mercado Livre', 'Amazon', 'Renner', 'C&A', 'Riachuelo', 'Sephora', 'O Boticário', 'Natura', 'Farmácia', 'Loja física'];
const catsNow = () => [...new Set([...WANTS.map(([n]) => n), ...all('wish').map((w) => w.cat).filter(Boolean)])];
const placesNow = () => [...new Set([...all('wish').map((w) => w.where).filter(Boolean), ...PLACES])];
export const needField = { k: 'prio', label: 'Quanto eu preciso', type: 'chips', options: NEED };
export const whereField = { k: 'where', label: 'Onde encontro', list: placesNow, placeholder: 'Loja, site, @ da loja' };
const NEW = '+ Outra';
export const openWish = (w = {}) => openForm({
  title: w.id ? 'Editar' : 'Quero comprar', value: { ...w, prio: needOf(w) || undefined, cat: w.cat || wantCat(w.title) },
  fields: [{ k: 'title', label: 'O que é', required: true, placeholder: 'Vestido preto, sérum, tênis…' }, { k: 'cat', label: 'Categoria', type: 'chips', options: () => [...catsNow(), NEW].map((c) => [c, c]) }, { k: 'newcat', label: 'Nome da categoria', max: 30, required: true, when: (v) => v.cat === NEW }, needField, { k: 'price', label: 'Valor', type: 'money', half: true }, { ...whereField, half: true }, { k: 'link', label: 'Link', type: 'url', autocapitalize: 'off', placeholder: 'https://' }, { k: 'photo', label: 'Foto do produto', type: 'photo', half: true }, { k: 'inspo', label: 'Foto de inspiração', type: 'photo', half: true }, { k: 'note', label: 'Anotação', type: 'textarea', rows: 2, placeholder: 'Tamanho, cor, com o que combina' }],
  derive: (v, k) => (k === 'title' && !v.touched && !w.id ? { ...v, cat: wantCat(v.title) || v.cat } : k === 'cat' ? { ...v, touched: true } : v),
  onSave: (v) => { const { newcat, ...data } = v; delete data.touched; if (data.cat === NEW) data.cat = newcat.trim(); if (w.id) set(w.id, { ...data, cat: data.cat || null, prio: data.prio || null }); else add('wish', data); }, onDelete: removable(w, 'Apagado da lista'),
});
EDIT.wish = openWish;
const safe = (l) => { try { const u = new URL(l); return /^https?:$/.test(u.protocol) ? u : null; } catch { return null; } };
// Os produtos marcados como "quero comprar" no Skin care aparecem aqui também, e vice-versa: é uma lista só.
const fromSkin = (p) => ({ ...p, title: p.name, cat: 'Skin care', skin: true });
export const wants = () => [...all('wish').filter((w) => !w.bought), ...all('product').filter((p) => p.status === 'want').map(fromSkin)];
const edit = (w) => (w.skin ? openProduct(get(w.id)) : openWish(w));
const spend = (w) => openTx({ type: 'out', desc: w.title, value: w.price, cat: ['Skin care', 'Makes', 'Cabelo e perfume', 'Beleza'].includes(w.cat) ? 'beleza' : w.cat === 'Livros' ? 'educacao' : 'compras' });
function buy(w) {
  const now = today(); if (w.skin) set(w.id, { status: 'using', opened: now }); else set(w.id, { bought: now });
  const toRoutine = () => { add('product', { name: w.title, price: w.price, photo: w.photo, link: w.link, status: 'using', step: skinStep(norm(w.title)), slots: ['am'], opened: now }); const p = all('product').at(-1); openProduct(p); };
  setTimeout(() => openMenu(`Comprei: ${w.title}`, [{ icon: 'wallet', label: 'Lançar nas finanças', run: () => spend(w) }, !w.skin && w.cat === 'Skin care' && { icon: 'droplet', label: 'Colocar na minha rotina de skin care', run: toRoutine }, { icon: 'undo-2', label: 'Ainda não comprei', run: () => set(w.id, w.skin ? { status: 'want', opened: w.opened || null } : { bought: null }) }]), 40);
}

export function WantCard({ w, state, bare }) {
  const link = safe(w.link); const need = needOf(w); const main = w.photo || w.inspo;
  return html`<article class=${cx('card wish', main && 'has-photo')}><button type="button" class="press wish-open" onClick=${() => edit(w)}>${main && html`<span class="wish-pics"><${Photo} id=${main} />${w.photo && w.inspo && html`<${Photo} id=${w.inspo} cls="inspo" alt="Inspiração" />`}${!w.photo && html`<i>inspiração</i>`}</span>`}
      ${!w.bought && !bare && need && html`<span class=${`need need-${need}`}>${NEED.find(([k]) => k === need)[1]}</span>`}<strong>${w.title}</strong>${w.price ? html`<b class="num">${money(w.price)}</b>` : null}
      <small class="meta">${w.cat && html`<span>${w.cat}</span>`}${w.where && html`<span>${w.where}</span>`}${w.bought && html`<span>comprado ${relDay(w.bought)}</span>`}</small>${state && html`<small class=${state.ok ? 'can' : 'muted'}>${state.text}</small>`}</button>
    <div class="wish-do">${link ? html`<a class="topic-link" href=${link.href} target="_blank" rel="noreferrer noopener"><${Icon} name="external-link" size=${15} />${link.hostname.replace(/^www\./, '')}</a>` : html`<span></span>`}${w.bought ? html`<${IconBtn} icon="undo-2" label=${`Voltar ${w.title} para a lista`} onClick=${() => set(w.id, { bought: null })} />` : html`<${Btn} small icon="check" onClick=${() => buy(w)}>Comprei<//>`}</div></article>`;
}

function Wallet({ open }) {
  const have = prefs().wishMoney; const free = month(monthOf(today())).free; const total = open.reduce((s, w) => s + (w.price || 0), 0); const bare = open.filter((w) => !w.price).length; const f = have > 0 ? fits(open, have) : null; const [stamp, setStamp] = useState(0);
  return html`<section class="card want-wallet"><div class="want-have"><label for="tenho">Tenho para gastar</label><${MoneyInput} key=${stamp} common=${{ id: 'tenho' }} value=${have} onChange=${(v) => setPrefs({ wishMoney: v || null })} />${free > 0 && free !== have && html`<button type="button" class="link" onClick=${() => { setPrefs({ wishMoney: free }); setStamp(stamp + 1); }}>Usar o que está livre no mês, ${money(free)}</button>`}</div>
    <div class="want-sum"><p><b class="num">${money(total)}</b> para comprar tudo${bare ? html`<small>${bare === 1 ? '1 item está' : `${bare} itens estão`} sem valor</small>` : null}</p>
      ${f && (f.ids.size ? html`<p class="can">Começando pelo mais necessário, dá para levar ${f.ids.size === 1 ? '1 item' : `${f.ids.size} itens`} e ${f.left ? html`sobram <b class="num">${money(f.left)}</b>` : 'não sobra nada'}.</p>` : total > 0 && html`<p>Ainda não dá para nenhum.</p>`)}</div></section>`;
}

export default function Wishlist() {
  const [view, setView] = useState('quero'); const [cat, setCat] = useState(''); const [by, setBy] = useState('need'); const open = wants(); const got = all('wish').filter((w) => w.bought); const base = view === 'quero' ? open : got;
  const have = [...new Set(base.map((w) => w.cat).filter(Boolean))].sort((a, b) => { const i = (x) => { const n = WANTS.findIndex(([k]) => k === x); return n < 0 ? 99 : n; }; return i(a) - i(b) || a.localeCompare(b); }); const now = have.includes(cat) ? cat : ''; const list = base.filter((w) => !now || w.cat === now);
  const cash = prefs().wishMoney; const f = cash > 0 ? fits(open, cash) : null; const state = (w) => (!f || !w.price ? null : f.ids.has(w.id) ? { ok: true, text: 'dá para comprar agora' } : { text: w.price > cash ? `faltam ${money(w.price - cash)}` : 'cabe, mas tem coisa mais necessária antes' });
  const sort = (l) => l.slice().sort((a, b) => needRank(a) - needRank(b) || (a.price || Infinity) - (b.price || Infinity) || b.at - a.at); const grid = (l) => html`<div class="wishes">${l.map((w) => html`<${WantCard} key=${w.id} w=${w} state=${view === 'quero' ? state(w) : null} bare=${by === 'need'} />`)}</div>`;
  const groups = by === 'need' ? [...NEED.map(([k, l], i) => [l, list.filter((w) => needRank(w) === i), k]), ['Sem importância marcada', list.filter((w) => !needOf(w)), '']] : [...have, ''].map((c) => [c || 'Sem categoria', list.filter((w) => (w.cat || '') === c), '']);
  const tiles = html`<div class="want-cats">${WANTS.slice(0, 4).map(([n, icon]) => html`<button type="button" class="press" key=${n} onClick=${() => openWish({ cat: n })}><span><${Icon} name=${icon} size=${24} /></span>${n}</button>`)}</div>`;
  return html`<${Page} title="Quero comprar" sub="Skin care, roupas, makes, calçados e o que mais você estiver de olho." actions=${html`<${Btn} kind="primary" icon="plus" onClick=${() => openWish(now ? { cat: now } : {})}>Adicionar<//>`}>
    ${open.length > 0 && view === 'quero' && html`<${Wallet} open=${open} />`}
    ${(open.length > 0 || got.length > 0) && html`<div class="toolbar"><${Tabs} label="Situação" value=${view} onChange=${(v) => { setView(v); setCat(''); }} options=${[['quero', 'Quero', open.length], ['comprei', 'Comprei', got.length]]} />${view === 'quero' && open.length > 1 && html`<${Tabs} label="Organizar por" value=${by} onChange=${setBy} options=${[['need', 'Importância'], ['cat', 'Categoria']]} />`}</div>`}
    ${have.length > 1 && html`<div class="filters">${['', ...have].map((c) => html`<button type="button" class="filter" key=${c} aria-pressed=${c === now ? 'true' : 'false'} onClick=${() => setCat(c)}>${c || 'Tudo'}</button>`)}</div>`}
    ${!list.length ? html`<${Card}><${Empty} icon="shopping-bag" title=${view === 'quero' ? 'O que você quer comprar?' : 'Nada comprado ainda'} text=${view === 'quero' ? 'Guarde a foto, o valor, onde encontrou e o quanto você precisa. Quando tiver o dinheiro, é só olhar o que vem primeiro.' : 'O que você marcar como comprado fica guardado aqui.'}>${view === 'quero' && tiles}<//><//>`
    : view === 'comprei' ? grid(list.slice().sort((a, b) => b.bought.localeCompare(a.bought))) : groups.filter(([, l]) => l.length).map(([l, items, k]) => html`<section class="want-group" key=${l}><h2 class=${k ? `need-t need-${k}` : ''}>${l}<span class="count">${items.length}</span></h2>${grid(sort(items))}</section>`)}<//>`;
}
