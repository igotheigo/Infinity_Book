import { html, useState, Page, Card, Tabs, Btn, IconBtn, Empty, Check, Photo, Icon, go, cx, openMenu, WeekStrip } from '../lib/ui.js';
import { all, get, add, set, toggle } from '../lib/store.js';
import { openForm, removable } from '../lib/form.js';
import { today, addDays, monday, weekday, WEEK, WEEK3, addMonths, diffDays, fmtDay, cap, monthOf, dayInMonth } from '../lib/dates.js';
import { money } from '../lib/money.js';
import { EDIT } from '../lib/nav.js';
import { toast } from '../lib/toast.js';
import { streak } from '../lib/day.js';
import { needField, whereField, wants, WantCard } from './wishlist.js';
import { needRank } from '../lib/market.js';

// A ordem da lista é a ordem de passar.
export const STEPS = [['limpeza', 'Limpeza'], ['esfoliante', 'Esfoliante'], ['tonico', 'Tônico'], ['serum', 'Sérum'], ['tratamento', 'Tratamento'], ['olhos', 'Área dos olhos'], ['hidratante', 'Hidratante'], ['protetor', 'Protetor solar'], ['labial', 'Labial'], ['mascara', 'Máscara'], ['corpo', 'Corpo']];
const order = (p) => { const i = STEPS.findIndex(([k]) => k === p.step); return i < 0 ? 99 : i; }; const stepName = (p) => STEPS.find(([k]) => k === p.step)?.[1] || 'Outro';
const SLOTS = [['am', 'Manhã', 'sun'], ['pm', 'Noite', 'moon']];
const uses = (p, slot, d) => p.status === 'using' && (p.slots || []).includes(slot) && (!p.days?.length || p.days.includes(weekday(d)));
const doneId = (p, slot, d) => `sk-${p.id}-${slot}-${d}`;
const expires = (p) => (p.opened && p.months ? dayInMonth(addMonths(monthOf(p.opened), p.months), Number(p.opened.slice(8))) : null);
export const openProduct = (p = {}) => openForm({
  title: p.id ? 'Produto' : 'Novo produto', value: { status: 'using', step: 'hidratante', slots: ['am'], ...p, am: (p.slots || ['am']).includes('am'), pm: (p.slots || []).includes('pm') },
  fields: [{ k: 'name', label: 'Nome', required: true }, { k: 'brand', label: 'Marca', half: true, list: () => [...new Set(all('product').map((x) => x.brand).filter(Boolean))] }, { k: 'price', label: 'Preço', type: 'money', half: true }, { k: 'step', label: 'Etapa', type: 'chips', required: true, options: STEPS }, { k: 'status', label: 'Situação', type: 'chips', required: true, options: [['using', 'Uso'], ['want', 'Quero comprar'], ['done', 'Acabou']] }, { ...needField, when: (v) => v.status === 'want' }, { ...whereField, when: (v) => v.status === 'want' },
    { k: 'am', label: 'Usar de manhã', type: 'toggle' }, { k: 'pm', label: 'Usar à noite', type: 'toggle' }, { k: 'days', label: 'Em quais dias', type: 'days', hint: 'Sem escolher, vale todo dia.' }, { k: 'opened', label: 'Aberto em', type: 'date', half: true, when: (v) => v.status === 'using' }, { k: 'months', label: 'Dura depois de aberto', type: 'number', unit: 'meses', min: 1, step: 1, half: true, when: (v) => v.status === 'using', hint: 'O número no potinho da embalagem.' }, { k: 'link', label: 'Link', type: 'url', autocapitalize: 'off' }, { k: 'note', label: 'Como usar, o que achei', type: 'textarea', rows: 3 }, { k: 'photo', label: 'Foto', type: 'photo' }],
  onSave: (v) => { const { am, pm, ...rest } = v; const data = { ...rest, slots: [am && 'am', pm && 'pm'].filter(Boolean) }; if (p.id) set(p.id, data); else add('product', data); }, onDelete: removable(p, 'Produto apagado'),
});
EDIT.product = openProduct;
const using = () => all('product').filter((p) => p.status === 'using').sort((a, b) => order(a) - order(b) || a.at - b.at);
const wanted = () => wants().filter((w) => w.cat === 'Skin care').sort((a, b) => needRank(a) - needRank(b) || b.at - a.at);

export function SkinDay({ date }) {
  const list = using();
  return html`<div class="cols">${SLOTS.map(([slot, label, icon]) => { const l = list.filter((p) => uses(p, slot, date)); const done = l.filter((p) => get(doneId(p, slot, date))).length; return html`<section key=${slot} class=${`card skin-${slot}`}><header class="card-head"><h2><${Icon} name=${icon} size=${20} />${label}</h2>${l.length > 0 && html`<span class="card-note">${done === l.length ? 'completa' : `${done} de ${l.length}`}</span>`}</header>${l.length ? html`<ol class="rows">${l.map((p, i) => { const on = Boolean(get(doneId(p, slot, date))); return html`<li class=${cx('row', on && 'done')} key=${p.id}><span class="order num">${i + 1}</span>${p.photo && html`<${Photo} id=${p.photo} cls="thumb" />`}<button type="button" class="row-main press" onClick=${() => openProduct(p)}><strong>${p.name}</strong><small><span>${stepName(p)}</span>${p.brand && html`<span>${p.brand}</span>`}</small></button><${Check} round on=${on} color=${slot === 'am' ? 1 : 0} label=${`Usei ${p.name}`} onChange=${() => toggle('skindone', doneId(p, slot, date), { product: p.id, slot, date })} /></li>`; })}</ol>` : html`<p class="nothing">Nenhum produto para ${WEEK[weekday(date)]} ${slot === 'am' ? 'de manhã' : 'à noite'}.</p>`}</section>`; })}</div>`;
}
function Week() {
  const list = using(); const days = [1, 2, 3, 4, 5, 6, 0]; const wd = weekday(today());
  const flip = (p, d) => { const have = p.days?.length ? p.days : days; const next = have.includes(d) ? have.filter((x) => x !== d) : [...have, d]; if (!next.length) { toast('O produto precisa de pelo menos um dia. Para parar de usar, marque como Acabou.'); return; } set(p.id, { days: next.length === 7 ? null : next }); };
  return html`<${Card} title="Agenda da semana" hint="Toque para mudar os dias de cada produto."><div class="table-wrap"><div class="skin-grid"><span></span>${days.map((d) => html`<b class=${d === wd ? 'on' : ''}>${WEEK3[d]}</b>`)}${SLOTS.map(([slot, label]) => { const l = list.filter((p) => p.slots?.includes(slot)); return l.length ? html`<h3 class="skin-slot">${label}</h3>${l.map((p) => html`<button type="button" class="care-name press" onClick=${() => openProduct(p)}>${p.name}<small>${stepName(p)}</small></button>${days.map((d) => { const on = !p.days?.length || p.days.includes(d); return html`<button type="button" class=${cx('skin-cell', on && 'on', slot)} aria-pressed=${on ? 'true' : 'false'} aria-label=${`${p.name}, ${label}, ${WEEK[d]}`} onClick=${() => flip(p, d)}></button>`; })}`)}` : null; })}</div></div><//>`;
}
function Shelf({ status }) {
  const now = today(); const list = all('product').filter((p) => (p.status || 'using') === status).sort((a, b) => order(a) - order(b));
  if (!list.length) return html`<${Card}><${Empty} icon="droplet" title="Nenhum produto" text="Cadastre o que você já tem em casa."><${Btn} icon="plus" onClick=${() => openProduct({ status })}>Adicionar produto<//><//><//>`;
  return html`<div class="wishes">${list.map((p) => { const end = expires(p); const left = end && diffDays(now, end); return html`<article class="card wish" key=${p.id}><button type="button" class="press wish-open" onClick=${() => openProduct(p)}>${p.photo && html`<${Photo} id=${p.photo} />`}<strong>${p.name}</strong><small class="meta"><span>${stepName(p)}</span>${p.brand && html`<span>${p.brand}</span>`}</small>${end && status === 'using' && html`<small class=${left <= 30 ? 'late' : 'muted'}>${left < 0 ? `venceu em ${fmtDay(end)}` : `usar até ${fmtDay(end)}`}</small>`}</button>
    <div class="wish-do">${status === 'using' ? html`<${Btn} small onClick=${() => { set(p.id, { status: 'done' }); toast(`${p.name} acabou`, { action: 'Comprar de novo', onAction: () => set(p.id, { status: 'want' }) }); }}>Acabou<//>` : html`<${Btn} small onClick=${() => set(p.id, { status: 'want' })}>Comprar de novo<//>`}<${IconBtn} icon="ellipsis" label=${`Opções de ${p.name}`} onClick=${() => openMenu(p.name, [{ icon: 'pencil', label: 'Editar', run: () => openProduct(p) }, p.link && /^https?:/.test(p.link) && { icon: 'external-link', label: 'Abrir link', run: () => window.open(p.link, '_blank', 'noopener') }])} /></div></article>`; })}</div>`;
}
function Want() {
  const list = wanted(); const total = list.reduce((s, p) => s + (p.price || 0), 0);
  if (!list.length) return html`<${Card}><${Empty} icon="droplet" title="Nada na lista" text="Escreva “comprar protetor solar 60 reais” na caixa de entrada ou adicione aqui."><${Btn} icon="plus" onClick=${() => openProduct({ status: 'want' })}>Adicionar produto<//><//><//>`;
  return html`<p class="lead">${total > 0 && html`<b>${money(total)}</b> somando a lista. `}<a href="#/wishlist">Ver tudo o que quero comprar</a></p><div class="wishes">${list.map((w) => html`<${WantCard} key=${w.id} w=${w} />`)}</div>`;
}
export default function Skincare({ tab }) {
  const view = ['semana', 'produtos', 'comprar', 'acabou'].includes(tab) ? tab : 'hoje'; const now = today(); const [date, setDate] = useState(now); const run = streak(all('skindone').map((x) => x.date)); const soon = using().filter((p) => { const e = expires(p); return e && diffDays(now, e) <= 30; });
  return html`<${Page} title="Skin care" sub=${run > 1 ? `${run} dias seguidos cuidando da pele.` : 'Seus produtos na ordem e no dia certo.'} actions=${html`<${Btn} kind="primary" icon="plus" onClick=${() => openProduct(view === 'comprar' ? { status: 'want' } : {})}>Novo produto<//>`}>
    <${Tabs} label="Partes" value=${view} onChange=${(v) => go(v === 'hoje' ? 'skincare' : `skincare/${v}`)} options=${[['hoje', 'Rotina'], ['semana', 'Semana'], ['produtos', 'Produtos', using().length], ['comprar', 'Quero comprar', wanted().length], ['acabou', 'Acabou']]} />
    ${view === 'hoje' ? (using().length ? html`<${WeekStrip} days=${Array.from({ length: 7 }, (_, i) => addDays(monday(now), i))} value=${date} now=${now} onChange=${setDate} label=${(d) => cap(WEEK3[weekday(d)])} mark=${(d) => { const need = using().flatMap((p) => SLOTS.filter(([s]) => uses(p, s, d)).map(([s]) => doneId(p, s, d))); return need.length ? need.filter((id) => get(id)).length / need.length : 0; }} />${soon.length > 0 && html`<p class="care-note">${soon.map((p) => p.name).join(', ')}: perto do prazo depois de aberto.</p>`}<${SkinDay} date=${date} />` : html`<${Card}><${Empty} icon="droplet" title="Monte a sua rotina" text="Cadastre os produtos com a etapa, o horário e os dias. O painel põe na ordem de passar."><${Btn} kind="primary" icon="plus" onClick=${() => openProduct()}>Adicionar produto<//><//><//>`)
      : view === 'semana' ? (using().length ? html`<${Week} />` : html`<${Shelf} status="using" />`) : view === 'comprar' ? html`<${Want} />` : html`<${Shelf} key=${view} status=${{ produtos: 'using', acabou: 'done' }[view]} />`}<//>`;
}
