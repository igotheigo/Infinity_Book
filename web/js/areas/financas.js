import { html, useState, Page, Card, Btn, IconBtn, Empty, Check, Bar, Icon, cx, plural, openMenu } from '../lib/ui.js';
import { all, get, add, set, del, remove, prefs, setPrefs } from '../lib/store.js';
import { openForm, removable } from '../lib/form.js';
import { today, monthOf, addMonths, fmtMonth, fmtDay, monthDiff, MONTHS, MONTHS3, countdown, dayInMonth } from '../lib/dates.js';
import { money, moneyShort, mine, partOf } from '../lib/money.js';
import { billsIn } from '../lib/agenda.js';
import { Donut, Pairs } from '../lib/charts.js';
import { EDIT } from '../lib/nav.js';
import { cats } from '../lib/capture.js';
import { TaskList } from './tarefas.js';
import { toast } from '../lib/toast.js';

const DEFAULT = [['mercado', 'Mercado'], ['alimentacao', 'Alimentação'], ['transporte', 'Transporte'], ['lazer', 'Lazer'], ['moradia', 'Moradia'], ['educacao', 'Educação'], ['saude', 'Saúde'], ['outros', 'Outros']].map(([id, name], color) => ({ id, name, color }));
const finCats = () => prefs().finCats || DEFAULT;
const catOf = (id) => finCats().find((c) => c.id === id) || finCats().at(-1);
const PAY = { pix: 'Pix', debito: 'Débito', credito: 'Crédito', dinheiro: 'Dinheiro', boleto: 'Boleto' };

// Dividir em dois: dois campos iguais em gasto, parcela e conta fixa. O nome fica lembrado para a próxima.
const people = () => [...new Set([...all('tx'), ...all('bill')].map((x) => x.who).filter(Boolean))];
const splitFields = (hint) => [{ k: 'split', label: 'Dividir em dois', type: 'toggle', hint }, { k: 'who', label: 'Com quem', placeholder: 'Nome', max: 40, list: people, when: (v) => v.split }];
const splitStart = (x) => ({ who: prefs().splitWho, ...x });
const splitSave = (v) => { if (v.split && v.who && v.who !== prefs().splitWho) setPrefs({ splitWho: v.who }); return { split: v.split ? true : null, who: v.split ? v.who?.trim() || null : null }; };
const other = (x) => x.who || 'outra pessoa';

// Parcela do cartão: vale para compra nova e para a que já está no meio.
const lastMonth = (t) => addMonths(monthOf(t.date), t.n - 1);
export const openInstallment = (t = {}, ym = monthOf(today())) => {
  const inside = !t.id || (ym >= monthOf(t.date) && ym <= lastMonth(t)); const ref = inside ? ym : monthOf(t.date); const exact = !t.id || t.value % t.n === 0; const sum = (v) => (v.mode === 'total' ? v.value : v.value * v.n);
  openForm({
    title: t.id ? 'Compra parcelada' : 'Nova compra parcelada',
    value: splitStart({ cat: 'outros', ...t, mode: exact ? 'parcela' : 'total', value: t.id ? (exact ? t.value / t.n : t.value) : undefined, k: t.id ? monthDiff(monthOf(t.date), ref) + 1 : 1 }),
    fields: [{ k: 'desc', label: 'O que você comprou', required: true, missing: 'Escreva o que foi.' }, { k: 'mode', label: 'Vou colocar o valor', type: 'chips', required: true, options: [['parcela', 'de cada parcela'], ['total', 'total da compra']] }, { k: 'value', label: 'Valor', type: 'money', required: true, missing: 'Coloque o valor.', check: (x) => (x <= 0 ? 'O valor precisa ser maior que zero.' : null) },
      { k: 'n', label: 'Total de parcelas', type: 'number', min: 2, max: 120, step: 1, half: true, required: true, check: (x) => (x < 2 || x > 120 || x % 1 ? 'De 2 a 120.' : null) }, { k: 'k', label: `Parcela de ${MONTHS[Number(ref.slice(5)) - 1]}`, type: 'number', min: 0, max: 120, step: 1, half: true, required: true, hint: 'Coloque 0 se a primeira é no mês seguinte.', check: (x, v) => (x < 0 || x % 1 || x > v.n ? `De 0 a ${v.n || 120}.` : null) },
      { k: 'card', label: 'Cartão', placeholder: 'Nome do cartão', max: 40, list: () => [...new Set(all('tx').map((x) => x.card).filter(Boolean))] }, { k: 'cat', label: 'Categoria', type: 'chips', required: true, options: finCats().map((c) => [c.id, c.name]) }, ...splitFields('Só a sua metade entra nas somas e no gráfico.')],
    extra: (v) => { if (!(v.value > 0 && v.n >= 2 && v.k >= 0 && v.k <= v.n) || v.k === '') return null; const p = partOf({ value: sum(v), n: v.n, split: v.split, date: `${addMonths(ref, 1 - v.k)}-01` }, addMonths(ref, v.k ? 0 : 1), monthDiff); return html`<p class="hint">${v.split ? 'Sua parte: ' : ''}${money(p.value)} por mês${v.split ? `, de ${money(p.total)}` : ''}. ${v.k ? `Depois desta, ${p.left ? `${p.left === 1 ? 'falta 1' : `faltam ${p.left}`}: ${money(p.leftValue)}` : 'acabou'}` : `A primeira é em ${fmtMonth(addMonths(ref, 1)).toLowerCase()}`}. Última em ${fmtMonth(addMonths(ref, v.n - v.k)).toLowerCase()}.</p>`; },
    onSave: (v) => { const data = { type: 'out', pay: t.pay || 'credito', desc: v.desc, value: sum(v), n: v.n, cat: v.cat, card: v.card?.trim() || null, date: dayInMonth(addMonths(ref, 1 - v.k), Number((t.date || today()).slice(8))), ...splitSave(v) }; if (t.id) set(t.id, data); else add('tx', data); }, onDelete: removable(t, 'Compra apagada de todos os meses'),
  });
};

export const openTx = (t = {}, ym) => {
  const isIn = t.type === 'in';
  if (t.id && !isIn && t.n > 1) { openInstallment(t, ym); return; }
  openForm({
    title: t.id ? (isIn ? 'Entrada' : 'Gasto') : isIn ? 'Nova entrada' : 'Novo gasto', value: { date: today(), pay: 'pix', cat: isIn ? undefined : 'mercado', n: 1, ...(isIn ? t : splitStart(t)) },
    fields: [
      { k: 'value', label: isIn ? 'Quanto entrou' : 'Quanto foi', type: 'money', required: true, missing: 'Coloque o valor.', check: (x) => (x <= 0 ? 'O valor precisa ser maior que zero.' : null) },
      { k: 'desc', label: 'O que foi', required: true, missing: 'Escreva o que foi.', list: () => [...new Set(all('tx').filter((x) => x.type === (t.type || 'out')).map((x) => x.desc))].slice(-40) },
      ...(isIn ? [] : [{ k: 'cat', label: 'Categoria', type: 'chips', required: true, options: finCats().map((c) => [c.id, c.name]) }]),
      { k: 'date', label: 'Dia', type: 'date', required: true, half: !isIn },
      ...(isIn ? [] : [{ k: 'n', label: 'Parcelas', type: 'number', min: 1, max: 120, step: 1, half: true, check: (x) => (x < 1 || x > 120 || x % 1 ? 'De 1 a 120.' : null) }, { k: 'pay', label: 'Pagamento', type: 'chips', required: true, options: Object.entries(PAY) }, ...splitFields('Só a sua metade entra nas somas e no gráfico.')]),
    ],
    extra: (v) => (v.split && v.value && !(v.n > 1) ? html`<p class="hint">Sua parte: ${money(mine(v.value, true))}.</p>` : v.n > 1 && v.value ? html`<p class="hint">${v.split ? `Sua parte é ${money(mine(v.value, true))}. ` : ''}${v.n} parcelas de ${money(Math.floor(v.value / v.n))}, de ${fmtMonth(monthOf(v.date || today()))} a ${fmtMonth(addMonths(monthOf(v.date || today()), v.n - 1))}. O valor acima é o total da compra.</p>` : null),
    onSave: (v) => { const data = { ...v, type: isIn ? 'in' : 'out', n: isIn ? 1 : v.n || 1, ...(isIn ? {} : splitSave(v)) }; if (t.id) set(t.id, data); else add('tx', data); }, onDelete: removable(t, 'Lançamento apagado'),
  });
};
const openBill = (b = {}, ym = monthOf(today())) => openForm({
  title: b.id ? 'Conta fixa' : 'Nova conta fixa', value: splitStart({ cat: 'moradia', day: 10, from: ym, ...b }),
  fields: [{ k: 'desc', label: 'Conta', required: true, placeholder: 'Internet' }, { k: 'value', label: 'Valor por mês', type: 'money', half: true, hint: 'Vazio se muda todo mês.' }, { k: 'day', label: 'Vence no dia', type: 'number', min: 1, max: 31, step: 1, half: true, required: true, check: (x) => (x < 1 || x > 31 ? 'De 1 a 31.' : null) }, { k: 'cat', label: 'Categoria', type: 'chips', required: true, options: finCats().map((c) => [c.id, c.name]) }, ...splitFields('O valor continua sendo o total. Só a sua metade entra nas somas, em todos os meses desta conta.'), { k: 'note', label: 'Anotação', type: 'textarea', rows: 2 }],
  extra: (v, change, close) => html`${v.split && v.value ? html`<p class="hint">Sua parte: ${money(mine(v.value, true))} por mês.</p>` : null}${b.id && html`<${Btn} cls="form-extra" onClick=${() => { const before = b.until || null; set(b.id, { until: addMonths(ym, -1) }); close(); toast(`${b.desc} para de aparecer em ${fmtMonth(ym)}`, { action: 'Desfazer', onAction: () => set(b.id, { until: before }) }); }}>Encerrar a partir de ${fmtMonth(ym).toLowerCase()}<//>`}`,
  onSave: (v) => { const data = { desc: v.desc, value: v.value || 0, day: v.day, cat: v.cat, note: v.note, from: v.from, until: v.until, ...splitSave(v) }; if (b.id) set(b.id, data); else add('bill', data); }, onDelete: removable(b, 'Conta apagada de todos os meses'),
});
EDIT.tx = (t) => openTx(t); EDIT.bill = (b) => openBill(get(b.id) || b, b.date ? monthOf(b.date) : undefined);

function payBill(b, ym) {
  const id = `bp-${b.id}-${ym}`;
  if (b.paid) { del(id); return; }
  if (b.value) { add('billpaid', { bill: b.id, month: ym, value: b.value }, id); return; }
  openForm({ title: b.desc, saveLabel: 'Paguei', fields: [{ k: 'value', label: 'Quanto veio neste mês', type: 'money', hint: b.split ? 'Coloque o total. O painel conta só a sua metade.' : undefined, required: true, missing: 'Coloque o valor.' }], onSave: (v) => { add('billpaid', { bill: b.id, month: ym, value: v.value }, id); } });
}

export function month(ym) {
  const tx = all('tx').map((t) => ({ ...t, part: partOf(t, ym, monthDiff) })).filter((t) => t.part).sort((a, b) => (a.date < b.date ? 1 : -1));
  const sum = (l) => l.reduce((s, x) => s + x, 0); const ins = tx.filter((t) => t.type === 'in'); const outs = tx.filter((t) => t.type !== 'in');
  const bills = billsIn(ym).map((b) => ({ ...b, total: b.paid ? b.paid.value : b.value || 0 })).map((b) => ({ ...b, now: mine(b.total, b.split) })).sort((a, b) => a.day - b.day);
  const income = sum(ins.map((t) => t.part.value)); const daily = sum(outs.map((t) => t.part.value)); const paid = sum(bills.filter((b) => b.paid).map((b) => b.now)); const toPay = sum(bills.filter((b) => !b.paid).map((b) => b.now));
  const saved = sum(all('savingmove').filter((m) => monthOf(m.date) === ym).map((m) => m.value));
  const byCat = {}; for (const t of outs) byCat[catOf(t.cat).id] = (byCat[catOf(t.cat).id] || 0) + t.part.value; for (const b of bills) if (b.now) byCat[catOf(b.cat).id] = (byCat[catOf(b.cat).id] || 0) + b.now;
  return { ins, outs, bills, income, daily, paid, toPay, saved, spent: daily + paid, balance: income - daily - paid, free: income - daily - paid - toPay - saved, byCat, shared: [...outs.map((t) => ({ who: other(t), total: t.part.total, own: t.part.value, split: t.split })), ...bills.map((b) => ({ who: other(b), total: b.total, own: b.now, split: b.split }))].filter((x) => x.split && x.total) };
}

const openSaving = (s = {}) => openForm({ title: s.id ? 'Reserva' : 'Nova reserva', value: s, fields: [{ k: 'name', label: 'Para quê', required: true, placeholder: 'Reserva de emergência' }, { k: 'target', label: 'Quanto quer juntar', type: 'money' }, { k: 'date', label: 'Até quando', type: 'date' }, { k: 'color', label: 'Cor', type: 'color' }], onSave: (v) => { if (s.id) set(s.id, v); else add('saving', v); }, onDelete: s.id ? () => remove([s.id, ...all('savingmove').filter((m) => m.saving === s.id).map((m) => m.id)], 'Reserva apagada') : undefined });
const openMove = (s, sign, total) => openForm({ title: sign > 0 ? `Guardar em ${s.name}` : `Retirar de ${s.name}`, saveLabel: sign > 0 ? 'Guardar' : 'Retirar', value: { date: today() }, fields: [{ k: 'value', label: 'Valor', type: 'money', required: true, missing: 'Coloque o valor.', check: (x) => (x <= 0 ? 'O valor precisa ser maior que zero.' : sign < 0 && x > total ? `Há ${money(total)} guardados.` : null) }, { k: 'date', label: 'Dia', type: 'date', required: true }], onSave: (v) => { add('savingmove', { saving: s.id, value: v.value * sign, date: v.date }); } });
EDIT.saving = openSaving;

function Savings() {
  const list = all('saving');
  return html`<${Card} title="Guardado" action=${html`<${IconBtn} icon="plus" label="Nova reserva" onClick=${() => openSaving()} />`}>${list.length ? html`<div class="rows">${list.map((s) => { const total = all('savingmove').filter((m) => m.saving === s.id).reduce((a, m) => a + m.value, 0); return html`<div class="saving" key=${s.id}><button type="button" class="row-main press" onClick=${() => openSaving(s)}><strong>${s.name}</strong><small><span>${money(total)}${s.target ? ` de ${moneyShort(s.target)}` : ''}</span>${s.date && html`<span>${countdown(s.date)}</span>`}</small></button>
    <div class="saving-do"><${Btn} small onClick=${() => openMove(s, 1, total)}>Guardar<//><${IconBtn} icon="ellipsis" label=${`Opções de ${s.name}`} onClick=${() => openMenu(s.name, [total > 0 && { icon: 'arrow-up-right', label: 'Retirar', run: () => openMove(s, -1, total) }, { icon: 'pencil', label: 'Editar', run: () => openSaving(s) }])} /></div>${s.target ? html`<${Bar} value=${total} max=${s.target} color=${s.color ?? 0} label=${`Guardado para ${s.name}`} />` : null}</div>`; })}</div>` : html`<p class="nothing">Crie uma reserva para acompanhar quanto já juntou.</p>`}<//>`;
}

function Budgets({ data }) {
  const caps = prefs().budgets || {}; const rows = finCats().filter((c) => caps[c.id]);
  const edit = () => openForm({ title: 'Teto por categoria', value: caps, fields: finCats().map((c) => ({ k: c.id, label: c.name, type: 'money', half: true })), onSave: (v) => { setPrefs({ budgets: Object.fromEntries(Object.entries(v).filter(([, x]) => x > 0)) }); } });
  return html`<${Card} title="Planejado e real" action=${html`<${IconBtn} icon="pencil" label="Definir tetos" onClick=${edit} />`}>${rows.length ? html`<div class="budgets">${rows.map((c) => { const spent = data.byCat[c.id] || 0; const over = spent - caps[c.id]; return html`<div key=${c.id}><p><span>${c.name}</span><span class="num"><b>${money(spent)}</b> de ${moneyShort(caps[c.id])}</span></p><${Bar} value=${spent} max=${caps[c.id]} color=${over > 0 ? 3 : 0} label=${`Gasto em ${c.name}`} /><small class=${over > 0 ? 'late' : 'muted'}>${over > 0 ? `passou ${money(over)}` : `sobram ${money(-over)}`}</small></div>`; })}</div>` : html`<${Empty} icon="target" title="Defina um teto por categoria" text="O painel compara o que você planejou com o que gastou de verdade."><${Btn} onClick=${edit}>Definir tetos<//><//>`}<//>`;
}

const Split = ({ x, total }) => (x.split ? html`<span>${x.who ? `dividido com ${x.who}` : 'dividido em dois'}${total ? `, total ${money(total)}` : ''}</span>` : null);
function Installments({ ym, outs }) {
  const now = outs.filter((t) => t.part.n > 1).sort((a, b) => a.part.left - b.part.left || b.part.value - a.part.value); const soon = all('tx').filter((t) => t.type !== 'in' && t.n > 1 && monthOf(t.date) > ym).sort((a, b) => (a.date < b.date ? -1 : 1));
  const later = soon.reduce((s, t) => s + mine(t.value, t.split), 0); const left = now.reduce((s, t) => s + t.part.leftValue, 0) + later; const ends = [...now, ...soon].map(lastMonth).sort().at(-1);
  return html`<${Card} title="Parcelas do cartão" count=${now.length || null} action=${html`<${IconBtn} icon="plus" label="Nova compra parcelada" onClick=${() => openInstallment({}, ym)} />`}>${now.length || soon.length ? html`<div class="stat-line"><div class="stat"><b>${money(now.reduce((s, t) => s + t.part.value, 0))}</b><span>em ${MONTHS[Number(ym.slice(5)) - 1]}</span></div><div class="stat"><b>${money(left)}</b><span>${left ? `ainda faltam, até ${fmtMonth(ends).toLowerCase()}` : 'faltando depois deste mês'}</span></div></div>
    <div class="rows">${now.map((t) => html`<button type="button" class="row press parc" key=${t.id} onClick=${() => openInstallment(get(t.id), ym)}><span class="row-main"><strong>${t.desc}</strong><small><span>parcela ${t.part.k} de ${t.part.n}</span>${t.card && html`<span>${t.card}</span>`}<${Split} x=${t} total=${t.part.total} /></small><${Bar} value=${t.part.k} max=${t.part.n} color=${catOf(t.cat).color} label=${`Parcelas de ${t.desc}`} /><small><span>${t.part.left ? `${t.part.left === 1 ? 'falta 1' : `faltam ${t.part.left}`}, ${money(t.part.leftValue)}` : 'última parcela'}</span>${t.part.left > 0 && html`<span>até ${fmtMonth(lastMonth(t)).toLowerCase()}</span>`}</small></span><b class="num value">${money(t.part.value)}</b></button>`)}
      ${soon.map((t) => { const p = partOf(t, monthOf(t.date), monthDiff); return html`<button type="button" class="row press parc" key=${t.id} onClick=${() => openInstallment(get(t.id), ym)}><span class="row-main"><strong>${t.desc}</strong><small><span>${t.n} parcelas, começa em ${fmtMonth(monthOf(t.date)).toLowerCase()}</span>${t.card && html`<span>${t.card}</span>`}<${Split} x=${t} total=${p.total} /></small></span><b class="num value muted">${money(p.value)}</b></button>`; })}</div>` : html`<p class="nothing">Anote uma compra parcelada, mesmo que já esteja no meio, para ver quantas parcelas faltam e quanto.</p>`}<//>`;
}
function Shared({ list }) {
  if (!list.length) return null; const by = {}; for (const x of list) { const g = by[x.who] ||= { n: 0, total: 0, own: 0 }; g.n += 1; g.total += x.total; g.own += x.own; }
  return html`<${Card} title="Dividido em dois" hint="O que cada um paga neste mês.">${Object.entries(by).map(([who, g]) => html`<div class="shared" key=${who}><p class="muted">${plural(g.n, 'conta', 'contas')}, ${money(g.total)} no total</p><div class="stat-line"><div class="stat"><b>${money(g.own)}</b><span>sua parte</span></div><div class="stat"><b>${money(g.total - g.own)}</b><span>${who === 'outra pessoa' ? 'da outra pessoa' : `parte de ${who}`}</span></div></div></div>`)}<//>`;
}

export default function Financas() {
  const now = monthOf(today()); const [ym, setYm] = useState(now); const d = month(ym); const single = d.outs.filter((t) => t.part.n === 1);
  const parts = finCats().map((c) => ({ id: c.id, label: c.name, color: c.color, value: d.byCat[c.id] || 0 })).filter((p) => p.value > 0).sort((a, b) => b.value - a.value);
  const six = Array.from({ length: 6 }, (_, i) => addMonths(ym, i - 5)).map((m) => { const x = m === ym ? d : month(m); return { label: MONTHS3[Number(m.slice(5)) - 1], values: [x.income, x.spent + (m >= now ? x.toPay : 0)] }; });
  const cat = cats().find((c) => c.id === 'financas');
  const tile = (label, value, hint, tone) => html`<div class=${cx('money-tile', tone)}><span>${label}</span><b>${money(value)}</b>${hint && html`<small>${hint}</small>`}</div>`;
  const list = (l, empty) => (l.length ? html`<div class="rows">${l.map((t) => html`<button type="button" class="row press" key=${t.id} onClick=${() => openTx(get(t.id), ym)}>${t.type === 'in' ? html`<span class="tile-icon"><${Icon} name="arrow-down-left" size=${18} /></span>` : html`<i class="line" style=${{ '--accent': `var(--c${catOf(t.cat).color})` }}></i>`}<span class="row-main"><strong>${t.desc}</strong><small><span>${fmtDay(t.date)}</span>${t.type !== 'in' && html`<span>${catOf(t.cat).name}</span><span>${PAY[t.pay] || 'Pix'}</span>`}<${Split} x=${t} total=${t.part.total} /></small></span><b class="num value">${money(t.part.value)}</b></button>`)}</div>` : html`<p class="nothing">${empty}</p>`);
  return html`<${Page} title="Finanças" actions=${html`<${Btn} icon="arrow-down-left" onClick=${() => openTx({ type: 'in' })}>Entrada<//><${Btn} icon="credit-card" onClick=${() => openInstallment({}, ym)}>Parcela<//><${Btn} kind="primary" icon="plus" onClick=${() => openTx({ type: 'out' })}>Gasto<//>`}>
    <div class="stepper"><${IconBtn} icon="chevron-left" label="Mês anterior" onClick=${() => setYm(addMonths(ym, -1))} /><strong class="range">${fmtMonth(ym)}</strong><${IconBtn} icon="chevron-right" label="Próximo mês" onClick=${() => setYm(addMonths(ym, 1))} />${ym !== now && html`<${Btn} small onClick=${() => setYm(now)}>Voltar para este mês<//>`}</div>
    <div class="money-tiles">${tile('Livre para gastar', d.free, 'depois das contas a pagar e do que foi guardado', cx('main', d.free < 0 && 'neg'))}${tile('Entradas', d.income)}${tile('Saídas', d.spent, d.toPay ? `faltam pagar ${money(d.toPay)}` : null)}${tile('Saldo do mês', d.balance, null, d.balance < 0 && 'neg')}${tile('Guardado no mês', d.saved)}</div>
    <div class="cols"><div class="stack">
      <${Card} title="Contas fixas" note=${d.bills.length ? (d.bills.some((b) => !b.paid) ? plural(d.bills.filter((b) => !b.paid).length, 'a pagar', 'a pagar') : 'tudo pago') : null} action=${html`<${IconBtn} icon="plus" label="Nova conta fixa" onClick=${() => openBill({}, ym)} />`}>${d.bills.length ? html`<div class="rows">${d.bills.map((b) => html`<div class=${cx('row', b.paid && 'done')} key=${b.id}><${Check} on=${Boolean(b.paid)} color=${1} label=${`Paguei ${b.desc}`} onChange=${() => payBill(b, ym)} /><button type="button" class="row-main press" onClick=${() => openBill(get(b.id), ym)}><strong>${b.desc}</strong><small><span class=${!b.paid && b.date <= today() ? 'late' : ''}>${b.paid ? 'paga' : `vence ${b.date === today() ? 'hoje' : fmtDay(b.date)}`}</span><span>${catOf(b.cat).name}</span><${Split} x=${b} total=${b.total} /></small></button><b class="num value">${b.now ? money(b.now) : 'a definir'}</b></div>`)}</div>` : html`<p class="nothing">Aluguel, internet, academia: o que se repete todo mês.</p>`}<//>
      <${Installments} ym=${ym} outs=${d.outs} />
      <${Card} title="Gastos do dia a dia" note=${single.length ? money(single.reduce((s, t) => s + t.part.value, 0)) : null} action=${html`<${IconBtn} icon="plus" label="Novo gasto" onClick=${() => openTx({ type: 'out' })} />`}>${list(single, 'Nenhum gasto neste mês.')}<//>
      <${Card} title="Entradas" note=${d.income ? money(d.income) : null} action=${html`<${IconBtn} icon="plus" label="Nova entrada" onClick=${() => openTx({ type: 'in' })} />`}>${list(d.ins, 'Nenhuma entrada neste mês.')}<//>
    </div><div class="stack">
      <${Card} title="Onde estou gastando mais">${parts.length ? html`<${Donut} parts=${parts} format=${money} label="Gastos por categoria" />` : html`<p class="nothing">O gráfico aparece com o primeiro gasto.</p>`}<//>
      <${Shared} list=${d.shared} />
      <${Budgets} data=${d} />
      <${Savings} />
      ${six.some((r) => r.values.some(Boolean)) && html`<${Card} title="Seis meses"><${Pairs} rows=${six} series=${[{ label: 'Entradas', color: 0 }, { label: 'Saídas', color: 1 }]} format=${money} label="Entradas e saídas por mês" /><//>`}
      ${cat && html`<${TaskList} cat=${cat} />`}
    </div></div><//>`;
}
