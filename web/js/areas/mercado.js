import { html, useState, Card, Btn, IconBtn, Check, Empty, Icon, cx, openMenu, openSheet, SheetHead } from '../lib/ui.js';
import { all, add, addMany, set, del, remove, prefs, setPrefs } from '../lib/store.js';
import { openForm, removable } from '../lib/form.js';
import { today } from '../lib/dates.js';
import { money } from '../lib/money.js';
import { EDIT } from '../lib/nav.js';
import { sectionsOf, sectionFor, keyOf, fresh } from '../lib/market.js';
import { AddLine } from './tarefas.js';
import { openTx } from './financas.js';
import { openNeeds } from './cardapio.js';
import { toast } from '../lib/toast.js';

const learn = (title, sec) => { const p = prefs(); if (sectionFor({ title }, p) !== sec) setPrefs({ shopWords: { ...p.shopWords, [keyOf(title)]: sec } }); };
export const openShop = (s = {}) => openForm({
  title: s.id ? 'Item do mercado' : 'Novo item', value: { ...s, sec: s.id ? sectionFor(s, prefs()) : s.sec || 'outros' },
  fields: [{ k: 'title', label: 'Produto', required: true }, { k: 'qty', label: 'Quantidade', placeholder: '2 pacotes', half: true }, { k: 'price', label: 'Valor', type: 'money', half: true }, { k: 'sec', label: 'Seção', type: 'chips', required: true, options: () => sectionsOf(prefs()).map((x) => [x.id, x.name]) }, { k: 'where', label: 'Onde comprar', list: ['Mercado', 'Feira', 'Açougue', 'Padaria', 'Farmácia', 'Internet'] }],
  onSave: (v) => { learn(v.title, v.sec); if (s.id) set(s.id, v); else add('shop', v); }, onDelete: removable(s, 'Item apagado'),
});
EDIT.shop = openShop;
const openSection = () => openForm({ title: 'Nova seção', value: {}, fields: [{ k: 'name', label: 'Nome', required: true, max: 30, placeholder: 'Congelados', check: (x) => (sectionsOf(prefs()).some((s) => keyOf(s.name) === keyOf(x)) ? 'Essa seção já existe.' : null) }], onSave: (v) => setPrefs({ shopSecs: [...(prefs().shopSecs || []), v.name.trim()] }) });

// Escolha rápida: toque no que falta, uma seção de cada vez.
function openPick(start) {
  openSheet(({ dismiss, drag }) => {
    const [sec, setSec] = useState(start); const [, again] = useState(0); const p = prefs(); const secs = sectionsOf(p); const now = secs.find((s) => s.id === sec) || secs[0]; const open = all('shop').filter((s) => !s.done);
    const seen = Object.values(p.shopSeen || {}).filter(([t]) => sectionFor({ title: t }, p) === now.id).sort((a, b) => b[1] - a[1]).map(([t]) => t); const mine = open.filter((s) => sectionFor(s, p) === now.id).map((s) => s.title); const ideas = [...new Map([...seen, ...now.ideas, ...mine].map((t) => [keyOf(t), t])).values()];
    const flip = (t) => { const it = open.find((s) => keyOf(s.title) === keyOf(t)); if (it) del(it.id); else add('shop', { title: t, sec: now.id }); again((n) => n + 1); };
    const put = (t) => { const list = fresh(t, open); if (list.length) { const words = Object.fromEntries(list.filter((x) => sectionFor({ title: x }, p) !== now.id).map((x) => [keyOf(x), now.id])); if (Object.keys(words).length) setPrefs({ shopWords: { ...p.shopWords, ...words } }); addMany('shop', list.map((title) => ({ title, sec: now.id }))); } again((n) => n + 1); };
    return html`<${SheetHead} title="O que falta?" drag=${drag} right=${html`<${Btn} kind="primary" small onClick=${dismiss}>Pronto<//>`} /><div class="sheet-body shop-pick"><div class="filters">${secs.map((s) => html`<button type="button" class="filter" key=${s.id} aria-pressed=${s.id === now.id ? 'true' : 'false'} onClick=${() => setSec(s.id)}>${s.name}</button>`)}</div>
      <h3><${Icon} name=${now.icon} />${now.name}</h3>${ideas.length > 0 && html`<div class="chips">${ideas.map((t) => { const on = open.some((s) => keyOf(s.title) === keyOf(t)); return html`<button type="button" key=${t} aria-pressed=${on ? 'true' : 'false'} onClick=${() => flip(t)}>${on && html`<${Icon} name="check" size=${15} />`}${t}</button>`; })}</div>`}
      <${AddLine} key=${now.id} placeholder=${`Outro item de ${now.name.toLowerCase()}`} label=${`Adicionar em ${now.name}`} onAdd=${put} /></div>`;
  }, { title: 'O que falta?' });
}
function finish(done) {
  const sum = done.reduce((s, x) => s + (x.price || 0), 0);
  openForm({ title: 'Encerrar compra', saveLabel: 'Encerrar', value: { total: sum || undefined, launch: true }, fields: [{ k: 'total', label: 'Quanto deu', type: 'money', hint: 'Pode deixar vazio.' }, { k: 'launch', label: 'Lançar nas finanças', type: 'toggle', hint: 'Abre o gasto pronto para conferir.', when: (v) => v.total > 0 }],
    onSave: (v) => { const seen = { ...prefs().shopSeen }; for (const s of done) { const k = keyOf(s.title); seen[k] = [s.title, (seen[k]?.[1] || 0) + 1]; } setPrefs({ shopSeen: Object.fromEntries(Object.entries(seen).sort((a, b) => b[1][1] - a[1][1]).slice(0, 250)) }); remove(done.map((s) => s.id), 'Compra encerrada'); if (v.launch && v.total) setTimeout(() => openTx({ type: 'out', desc: 'Mercado', value: v.total, cat: 'mercado', date: today() }), 260); } });
}

export function Market() {
  const p = prefs(); const secs = sectionsOf(p); const list = all('shop'); const open = list.filter((s) => !s.done).sort((a, b) => a.at - b.at); const done = list.filter((s) => s.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0)); const inSec = new Map(secs.map((s) => [s.id, []])); for (const s of open) inSec.get(sectionFor(s, p)).push(s); const total = list.reduce((n, s) => n + (s.price || 0), 0);
  const row = (s) => html`<div class=${cx('row', s.done && 'done')} key=${s.id}><${Check} round on=${s.done} label=${`Peguei ${s.title}`} color=${1} onChange=${(v) => set(s.id, { done: v, doneAt: v ? Date.now() : null })} /><button type="button" class="row-main press" onClick=${() => openShop(s)}><strong>${s.title}</strong>${s.where && s.where !== 'Mercado' && html`<small><span>${s.where}</span></small>`}</button>${(s.qty || s.price) && html`<span class="row-end num">${[s.qty, s.price && money(s.price)].filter(Boolean).join(', ')}</span>`}</div>`;
  const more = () => openMenu('Mercado', [{ icon: 'plus', label: 'Criar uma seção', run: openSection }, ...(p.shopSecs || []).map((n) => ({ icon: 'trash-2', label: `Apagar a seção ${n}`, danger: true, run: () => { const old = p.shopSecs; setPrefs({ shopSecs: old.filter((x) => x !== n) }); toast(`Seção ${n} apagada. Os itens voltaram para as outras.`, { action: 'Desfazer', onAction: () => setPrefs({ shopSecs: old }) }); } }))]);
  const tiles = html`<div class="shop-secs">${secs.map((s) => { const n = inSec.get(s.id).length; return html`<button type="button" class=${cx('press', n && 'has')} key=${s.id} onClick=${() => openPick(s.id)}><span><${Icon} name=${s.icon} size=${22} /></span>${s.name}${n ? html`<b class="num">${n}</b>` : null}</button>`; })}</div>`;
  return html`<${Card} title="O que falta?" action=${html`<${IconBtn} icon="ellipsis" label="Opções do mercado" onClick=${more} />`}>
      <${AddLine} placeholder="Escreva: arroz, tomate, ovos" label="Adicionar ao mercado" onAdd=${(t) => { const l = fresh(t, open); if (l.length) addMany('shop', l.map((title) => ({ title }))); else toast('Isso já está na lista.'); }} />${tiles}
      <div class="shop-from"><${Btn} icon="utensils" onClick=${openNeeds}>Puxar do cardápio<//></div><//>
    <${Card} title="Lista do mercado" count=${open.length || null} note=${total ? `${money(total)} até agora` : null}>
      ${open.length ? html`<div class="shop-groups">${secs.filter((s) => inSec.get(s.id).length).map((s) => html`<section key=${s.id}><h3 class="group-title"><${Icon} name=${s.icon} size=${17} />${s.name}</h3><div class="rows">${inSec.get(s.id).map(row)}</div></section>`)}</div>` : html`<${Empty} icon="shopping-basket" title=${done.length ? 'Pegou tudo' : 'Lista vazia'} text=${done.length ? 'Encerre a compra para começar outra lista.' : 'Toque em uma seção, escreva o que falta ou puxe do cardápio.'} />`}
      ${done.length > 0 && html`<h3 class="group-title">No carrinho</h3><div class="rows">${done.map(row)}</div><div class="more"><${Btn} kind=${open.length ? 'soft' : 'primary'} icon="check" onClick=${() => finish(done)}>Encerrar compra<//></div>`}<//>`;
}
