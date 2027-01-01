import { html, useState, useMedia, Card, Btn, IconBtn, Check, Icon, Tabs, cx, go, openMenu, openSheet, SheetHead, plural } from '../lib/ui.js';
import { all, get, prefs, setPrefs, commit, putOp, addMany } from '../lib/store.js';
import { openForm } from '../lib/form.js';
import { today, weekday, WEEK, WEEK3, WEEK_FROM_MONDAY, cap } from '../lib/dates.js';
import { mate, openMate } from '../lib/fin-forms.js';
import { SLOTS, mateMeal, needs, keyOf, sectionFor, sectionsOf } from '../lib/market.js';
import { toast } from '../lib/toast.js';

const mealId = (d, slot) => `m-${d}-${slot}`;
const week = () => WEEK_FROM_MONDAY.flatMap((d) => SLOTS.map(([s]) => get(mealId(d, s)))).filter(Boolean);
// O cardápio da outra pessoa aparece quando já existe um nome, ou quando a pessoa liga.
export const duo = () => prefs().menuDuo ?? Boolean(mate() || all('meal').some((m) => m.his));
const mateOf = () => mate() || 'Outra pessoa';

function openMeal(d, slot, side) {
  const m = get(mealId(d, slot)); const two = duo(); const name = mateOf(); const recipes = () => all('recipe').map((r) => r.title);
  const mine = { k: 'text', label: two ? 'Para mim' : 'O que vai ter', list: recipes, hint: two ? undefined : 'Escreva livre ou escolha uma receita.' };
  const his = [{ k: 'his', label: `Para ${name}`, type: 'chips', required: true, options: [['same', 'Igual à minha'], ['diff', 'Outra comida'], ['none', 'Não vai comer']] }, { k: 'other', label: `O que ${name} vai comer`, list: recipes, when: (v) => v.his === 'diff' }];
  openForm({
    title: `${SLOTS.find(([s]) => s === slot)[1]}, ${WEEK[d]}`, value: { text: m?.text, his: m?.his || (side === 'mate' && !m?.text ? 'diff' : 'same'), other: m?.other, days: [] },
    fields: [...(!two ? [mine] : side === 'mate' ? [...his, mine] : [mine, ...his]), { k: 'days', label: 'Repetir em outros dias', type: 'days' }],
    onSave: (v) => {
      const data = { text: v.text?.trim() || null, his: two && v.his !== 'same' ? v.his : null, other: two && v.his === 'diff' ? v.other?.trim() || null : null };
      if (!two && m) { data.his = m.his || null; data.other = m.other || null; }
      const empty = !data.text && !data.other; const ops = [];
      for (const day of new Set([d, ...(v.days || [])])) { const id = mealId(day, slot); const has = get(id); if (empty) { if (has) ops.push({ op: 'del', id }); } else ops.push(has ? { op: 'patch', id, data } : putOp('meal', data, id)); }
      commit(ops);
    },
  });
}

// Ingredientes do cardápio que ainda não estão na lista, com escolha do que levar.
export function openNeeds() {
  const have = new Set(all('shop').filter((s) => !s.done).map((s) => keyOf(s.title))); const found = needs(week(), all('recipe')); const list = found.filter((i) => !have.has(keyOf(i.title)));
  if (!week().length) { toast('O cardápio está vazio.', { action: 'Abrir cardápio', onAction: () => go('treino/cardapio') }); return; }
  if (!list.length) { toast(found.length ? 'Tudo do cardápio já está na lista.' : 'Não reconheci ingredientes no cardápio. Cadastre a receita para eles entrarem.'); return; }
  openSheet(({ close, dismiss, drag }) => {
    const [off, setOff] = useState(() => new Set()); const p = prefs(); const chosen = list.filter((i) => !off.has(i.title)); const flip = (t) => { const n = new Set(off); if (n.has(t)) n.delete(t); else n.add(t); setOff(n); };
    return html`<${SheetHead} title="Do cardápio para o mercado" drag=${drag} left=${html`<${Btn} kind="plain" onClick=${dismiss}>Cancelar<//>`} right=${html`<${Btn} kind="primary" small disabled=${!chosen.length} onClick=${() => { addMany('shop', chosen.map(({ title }) => ({ title }))); close(); toast(`${plural(chosen.length, 'item foi', 'itens foram')} para o mercado`, { action: 'Ver lista', onAction: () => go('treino/mercado') }); }}>Levar ${chosen.length}<//>`} />
      <div class="sheet-body"><p class="hint">Desmarque o que você já tem em casa.</p>${sectionsOf(p).map((s) => { const l = list.filter((i) => sectionFor(i, p) === s.id); return l.length ? html`<h3 class="group-title"><${Icon} name=${s.icon} size=${17} />${s.name}</h3><div class="rows">${l.map((i) => html`<div class="row" key=${i.title}><${Check} round on=${!off.has(i.title)} color=${1} label=${`Levar ${i.title}`} onChange=${() => flip(i.title)} /><button type="button" class="row-main press" onClick=${() => flip(i.title)}><strong>${i.title}</strong>${i.from && html`<small><span>${i.from}</span></small>`}</button></div>`)}</div>` : null; })}</div>`;
  }, { title: 'Do cardápio para o mercado' });
}

const MealText = ({ m, view, two }) => {
  const his = m?.his; const name = mateOf().split(' ')[0];
  if (!two || view === 'me') return m?.text ? html`<span>${m.text}</span>` : null;
  if (view === 'mate') { const t = mateMeal(m); return t ? html`<span>${t}${!his && html`<em>igual à minha</em>`}</span>` : his === 'none' ? html`<em>não vai comer</em>` : null; }
  if (!m || (!m.text && !m.other)) return null;
  if (!his) return html`<span>${m.text}</span>`;
  return html`<span class="meal-two"><span><i>Eu</i>${m.text || html`<em>a decidir</em>`}</span><span class="his"><i>${name}</i>${his === 'none' ? html`<em>não vai comer</em>` : m.other || html`<em>a decidir</em>`}</span></span>`;
};

export function Menu() {
  const wd = weekday(today()); const two = duo(); const name = mateOf(); const wide = useMedia('(min-width: 60rem)'); const [side, setSide] = useState('both'); const [day, setDay] = useState(wd); const view = two ? side : 'me';
  const cell = (d, s, l) => { const m = get(mealId(d, s)); const body = MealText({ m, view, two }); return { m, body, open: () => openMeal(d, s, view), label: `${l} de ${WEEK[d]}` }; };
  const options = openOptions(two, name);
  return html`${two && html`<div class="toolbar"><${Tabs} label="De quem é o cardápio" value=${side} onChange=${setSide} options=${[['both', 'Nós dois'], ['me', 'Eu'], ['mate', name]]} /><${IconBtn} icon="ellipsis" label="Opções do cardápio" onClick=${options} /></div>`}
    <${Card} title=${view === 'mate' ? `Cardápio de ${name}` : 'Cardápio da semana'} action=${html`<${Btn} small icon="shopping-basket" onClick=${openNeeds}>Mandar para o mercado<//>`}>
      ${wide ? html`<div class="table-wrap"><div class="menu-grid"><span></span>${WEEK_FROM_MONDAY.map((d) => html`<b class=${d === wd ? 'on' : ''}>${cap(WEEK[d])}</b>`)}${SLOTS.map(([s, l]) => html`<span class="menu-slot">${l}</span>${WEEK_FROM_MONDAY.map((d) => { const c = cell(d, s, l); return html`<button type="button" key=${`${d}${s}`} class=${cx('menu-cell press', !c.body && 'none')} aria-label=${c.body ? undefined : `${c.label}: vazio`} title=${c.label} onClick=${c.open}>${c.body || html`<${Icon} name="plus" size=${16} />`}</button>`; })}`)}</div></div>`
    : html`<div class="menu-days" role="group" aria-label="Dia da semana">${WEEK_FROM_MONDAY.map((d) => { const n = SLOTS.filter(([s]) => get(mealId(d, s))).length; return html`<button type="button" class=${cx('press', d === wd && 'now')} aria-pressed=${d === day ? 'true' : 'false'} aria-label=${WEEK[d]} onClick=${() => setDay(d)}>${cap(WEEK3[d])}<i><u style=${{ transform: `scaleX(${n / SLOTS.length})` }}></u></i></button>`; })}</div>
      <div class="rows meals">${SLOTS.map(([s, l]) => { const c = cell(day, s, l); return html`<button type="button" class="row press" key=${s} onClick=${c.open}><span class="row-main"><small class="meal-slot">${l}</small>${c.body || html`<span class="muted">Adicionar</span>`}</span><${Icon} name=${c.body ? 'pencil' : 'plus'} size=${18} /></button>`; })}</div>`}
      ${two && view === 'both' && html`<p class="hint menu-hint">Onde aparece uma comida só, é a mesma para os dois.</p>`}
      ${!two && html`<div class="menu-invite"><p>Cozinha para mais alguém? Dá para ter a parte dessa pessoa separada da sua.</p><${Btn} small icon="users" onClick=${() => { setPrefs({ menuDuo: null }); if (!mate()) openMate(); }}>Separar a comida de outra pessoa<//></div>`}<//>`;
}
const openOptions = (two, name) => () => openMenu('Cardápio', [{ icon: 'pencil', label: mate() ? `Mudar o nome (${name})` : 'Colocar o nome da outra pessoa', run: openMate }, { icon: 'eye-off', label: `Esconder a parte de ${name}`, run: () => { setPrefs({ menuDuo: false }); toast('Cardápio só seu. O que você anotou continua guardado.', { action: 'Desfazer', onAction: () => setPrefs({ menuDuo: null }) }); } }]);
