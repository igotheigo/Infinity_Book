// Planejar: orçamento, metas, investimentos e dívidas.
import { html, useState, Card, Btn, IconBtn, Empty, cx, plural, openMenu } from '../lib/ui.js';
import { all, get, add, remove, prefs, set } from '../lib/store.js';
import { openForm } from '../lib/form.js';
import { today, monthOf, addMonths, fmtDay, fmtMonth, MONTHS, MONTHS3, isDate, addDays } from '../lib/dates.js';
import { money, moneyShort } from '../lib/money.js';
import * as F from '../lib/fin.js';
import * as P from '../lib/plan.js';
import { catsOf, catOf, openLimits, create, change, lastMonth } from '../lib/fin-forms.js';
import { show, isHidden, Pic, Count, Values } from '../lib/fin-ui.js';
import { EDIT } from '../lib/nav.js';
import { cats } from '../lib/capture.js';
import { TaskList } from './tarefas.js';

const mName = (ym) => MONTHS[Number(ym.slice(5)) - 1];
const movesOf = (kind, key, id) => all(kind).filter((m) => m[key] === id);
export const savedIn = (ym) => all('savingmove').filter((m) => monthOf(m.date) === ym).reduce((s, m) => s + m.value, 0);
export const investedIn = (ym) => P.flow(all('investmove'), ym);
export const debtsIn = (ym) => all('debtpay').filter((m) => monthOf(m.date) === ym).reduce((s, m) => s + m.value, 0);
export const portfolio = () => all('invest').map((inv) => { const moves = movesOf('investmove', 'invest', inv.id); return { inv, moves, ...P.invested(inv, moves) }; });
const above = (x) => (x <= 0 ? 'O valor precisa ser maior que zero.' : null);
const past = (x) => (x > today() ? 'Use uma data até hoje.' : null);
const date = (value) => ({ k: 'date', label: 'Dia', type: 'date', required: true, check: past, ...value });

/* orçamento */
const LIMIT = { ok: 'dentro do limite', near: 'quase no limite', over: 'passou do limite' };
export const Limit = ({ c, v, lim, s }) => html`<div class=${cx('fn-limit', s)}><${Pic} c=${c} small /><div class="grow"><p><strong>${c.name}</strong><span class="num"><b>${show(v)}</b> de ${isHidden() ? 'R$ ••••' : moneyShort(lim)}</span></p><div class="fn-track"><i style=${{ '--w': `${Math.min(100, (v / lim) * 100)}%` }}></i></div><small>${LIMIT[s]}${v > lim ? `, ${show(v - lim)} a mais` : `, sobram ${show(lim - v)}`}</small></div></div>`;
export const limits = (m, ym) => { const p = prefs(); return catsOf('out').map((c) => { const lim = F.limitOf(p, c.id, ym); const v = m.outs.filter((x) => catOf('out', x.cat).id === c.id).reduce((s, x) => s + x.me, 0); return { c, lim, v, s: lim && F.limitState(v, lim) }; }).filter((x) => x.lim); };
export function Orcamento({ m, ym }) {
  const rows = limits(m, ym); const cat = cats().find((c) => c.id === 'financas'); const sum = (k) => rows.reduce((s, r) => s + r[k], 0);
  return html`<div class="cols"><${Card} title=${`Orçamento de ${mName(ym)}`} action=${html`<${IconBtn} icon="pencil" label="Definir limites" onClick=${() => openLimits(ym)} />`}>${rows.length ? html`<p class="muted fn-total">Você usou <b class="num">${show(sum('v'))}</b> de <b class="num">${show(sum('lim'))}</b>, contando só a sua parte.</p>${rows.map((r) => html`<${Limit} key=${r.c.id} ...${r} />`)}` : html`<${Empty} icon="target" title="Defina um limite por categoria" text="Ele vale para os meses seguintes, até você mudar."><${Btn} onClick=${() => openLimits(ym)}>Definir limites<//><//>`}<//>${cat && html`<${TaskList} cat=${cat} />`}</div>`;
}

/* metas e dívidas usam a mesma conta: o que falta, até quando e em que ritmo */
const GOAL = { kind: 'saving', move: 'savingmove', key: 'saving', plus: 'Guardar', minus: 'Retirar', verb: 'guarde', had: 'já tinha antes' };
const DEBT = { kind: 'debt', move: 'debtpay', key: 'debt', plus: 'Pagar', verb: 'pague', had: 'já tinha pago antes' };
const stateOf = (K, x) => { const moves = movesOf(K.move, K.key, x.id); const done = (x.start || 0) + P.total(moves); return { moves, done, left: Math.max(0, (x.target || 0) - done) }; };
function openMove(K, x, sign, m) {
  const { done } = stateOf(K, x); const free = done - (m ? m.value : 0); const edit = Boolean(m);
  openForm({ title: edit ? 'Corrigir valor' : `${sign > 0 ? K.plus : K.minus}: ${x.name}`, saveLabel: edit ? 'Salvar' : sign > 0 ? K.plus : K.minus, value: { value: m ? Math.abs(m.value) : undefined, date: m?.date || today() },
    fields: [{ k: 'value', label: 'Valor', type: 'money', required: true, missing: 'Coloque o valor.', check: (v) => above(v) || (free + v * sign < 0 ? `Só há ${money(Math.max(0, free))} guardados.` : K === DEBT && x.target && free + v > x.target ? `Faltam só ${money(x.target - free)}.` : null) }, date()],
    onSave: (v) => { const data = { value: v.value * sign, date: v.date }; if (edit) change(m.id, data, 'Valor corrigido'); else create(K.move, { [K.key]: x.id, ...data }, `${sign > 0 ? K.plus : K.minus}: ${money(v.value)}`); }, onDelete: edit ? () => remove(m.id, 'Valor excluído') : undefined });
}
const openGoal = (s = {}) => openForm({ title: s.id ? 'Meta' : 'Nova meta', value: s, fields: [{ k: 'name', label: 'Para quê', required: true, placeholder: 'Reserva de emergência' }, { k: 'target', label: 'Quanto quer juntar', type: 'money', required: true, missing: 'Coloque o valor da meta.', check: above }, { k: 'start', label: 'Quanto já tem guardado', type: 'money', hint: 'O que você já tinha não sai do mês nem conta no ritmo.' }, { k: 'date', label: 'Até quando', type: 'date', hint: 'Se quiser. Dá para mudar depois.' }], onSave: (v) => { if (s.id) change(s.id, { name: v.name, target: v.target, start: v.start || null, date: v.date || null }, 'Alteração salva'); else add('saving', v); }, onDelete: s.id ? () => remove([s.id, ...movesOf('savingmove', 'saving', s.id).map((m) => m.id)], 'Meta apagada') : undefined });
const openDebt = (s = {}) => openForm({ title: s.id ? 'Dívida' : 'Nova dívida', value: s, fields: [{ k: 'name', label: 'Qual dívida', required: true, placeholder: 'Empréstimo' }, { k: 'target', label: 'Valor total', type: 'money', required: true, missing: 'Coloque o valor total.', check: above, hint: 'Se tiver juros, coloque o total com eles.' }, { k: 'start', label: 'Quanto já pagou', type: 'money', hint: 'O que você pagou antes não sai do mês nem conta no ritmo.' }, { k: 'date', label: 'Quitar até', type: 'date', hint: 'Se quiser. Dá para mudar depois.' }], onSave: (v) => { if (s.id) change(s.id, { name: v.name, target: v.target, start: v.start || null, date: v.date || null }, 'Alteração salva'); else add('debt', v); }, onDelete: s.id ? () => remove([s.id, ...movesOf('debtpay', 'debt', s.id).map((m) => m.id)], 'Dívida apagada') : undefined });

const fmtFull = (d) => fmtDay(d, '0000-01-01');
function Forecast({ K, x, f }) {
  const now = today(); const pay = K === DEBT; if (!x.target) return html`<p class="muted small">Coloque o valor para ver quanto falta e quando você chega lá.</p>`; if (f.done) return html`<p class="fn-ok">${pay ? 'Dívida quitada.' : 'Meta alcançada.'}</p>`;
  const late = x.date && f.days <= 0; const wait = f.early == null ? null : f.early === 0 ? 'no dia do prazo' : `${plural(Math.abs(f.early), 'dia', 'dias')} ${f.early > 0 ? 'antes' : 'depois'} do prazo`;
  return html`<div class="fn-plan">${f.need ? html`<p>Para ${pay ? 'quitar' : 'chegar lá'} até ${fmtFull(x.date)}, ${K.verb} <b class="num">${show(f.need.day)}</b> por dia, <b class="num">${show(f.need.week)}</b> por semana ou <b class="num">${show(f.need.month)}</b> por mês.</p>` : late ? html`<p class="fn-late">${f.days === 0 ? 'O prazo é hoje' : `O prazo passou em ${fmtFull(x.date)}`}, e faltam <b class="num">${show(f.left)}</b>. Escolha outra data para refazer a conta.</p>` : html`<p class="muted">Escolha uma data para ver quanto ${pay ? 'pagar' : 'guardar'} por dia, semana e mês.</p>`}
    ${f.end ? html`<p>No seu ritmo atual (<span class="num">${show(f.perMonth)}</span> por mês), você ${pay ? 'quita' : 'conclui'} em ${fmtFull(f.end)}${wait && html`, <b class=${f.early >= 0 ? 'fn-ok' : 'fn-late'}>${wait}</b>`}.</p>` : html`<p class="muted">${f.rate > 0 ? 'No ritmo atual, levaria mais de 100 anos.' : `${pay ? 'Pague' : 'Guarde'} um valor para eu calcular o seu ritmo.`}</p>`}
    <label class="fn-date"><span>${pay ? 'Quitar até' : 'Chegar lá até'}</span><input type="date" min=${addDays(now, 1)} value=${x.date || ''} aria-label=${`Data de ${x.name}`} onChange=${(e) => { const v = e.target.value; if (!v || isDate(v)) set(x.id, { date: v || null }); }} /></label></div>`;
}
function Fold({ rows, start, label }) {
  const [open, setOpen] = useState(false); if (!rows.length) return null;
  return html`<button type="button" class="fn-show fn-fold" aria-expanded=${open ? 'true' : 'false'} onClick=${() => setOpen(!open)}>${open ? 'Fechar histórico' : `Ver histórico (${rows.length})`}</button>${open && html`<div class="fn-hist">${[...rows].reverse().map((r) => html`<button type="button" class="press" key=${r.id} aria-label=${`Corrigir ${r.text} de ${fmtFull(r.date)}`} onClick=${r.edit}><span><b>${r.text}</b><small>${fmtFull(r.date)}</small></span><span class="num"><b class=${r.tone}>${r.amount}</b><small>total ${show(r.total)}</small></span></button>`)}${start ? html`<p class="muted small"><span>${label}</span><span class="num">${show(start)}</span></p>` : null}</div>`}`;
}
function Purpose({ K, x }) {
  const pay = K === DEBT; const s = stateOf(K, x); const f = P.forecast({ left: s.left, date: x.date, moves: s.moves, now: today() }); const p = x.target ? Math.min(100, (s.done / x.target) * 100) : 0; const edit = () => (pay ? openDebt : openGoal)(get(x.id));
  const rows = P.history(s.moves, x.start).map((m) => ({ ...m, text: m.value < 0 ? 'Retirei' : pay ? 'Paguei' : 'Guardei', amount: `${m.value < 0 ? '- ' : '+ '}${show(Math.abs(m.value))}`, tone: m.value < 0 ? 'fn-late' : 'fn-ok', edit: () => openMove(K, x, m.value < 0 ? -1 : 1, get(m.id)) }));
  return html`<${Card} title=${x.name} action=${html`<${IconBtn} icon="ellipsis" label=${`Opções de ${x.name}`} onClick=${() => openMenu(x.name, [!pay && s.done > 0 && { icon: 'arrow-up-right', label: 'Retirar', run: () => openMove(K, x, -1) }, { icon: 'pencil', label: 'Editar', run: edit }])} />`}>
    <p class="fn-amount"><b><${Count} v=${s.done} /></b><span>${x.target ? `${pay ? 'pagos' : ''} de ${isHidden() ? 'R$ ••••' : moneyShort(x.target)}` : 'guardados'}</span></p>${x.target ? html`<div class="fn-track" role="progressbar" aria-label=${`Progresso de ${x.name}`} aria-valuenow=${Math.floor(p)} aria-valuemin="0" aria-valuemax="100" style=${{ '--k': pay ? '#c96f1c' : '#c79a12' }}><i style=${{ '--w': `${p}%` }}></i></div><p class="fn-left muted small"><span>${Math.floor(p)}%</span>${s.left > 0 && html`<span>faltam ${show(s.left)}</span>`}</p>` : null}
    <${Forecast} K=${K} x=${x} f=${f} /><div class="fn-do">${!(pay && f.done) && html`<${Btn} kind="primary" onClick=${() => openMove(K, x, 1)}>${K.plus}<//>`}${!pay && s.done > 0 && html`<${Btn} onClick=${() => openMove(K, x, -1)}>Retirar<//>`}</div><${Fold} rows=${rows} start=${x.start} label=${K.had} /><//>`;
}
export function Metas() {
  const list = all('saving'); const total = list.reduce((s, x) => s + stateOf(GOAL, x).done, 0);
  return html`${list.length > 0 && html`<div class="fn-head"><p>Guardado em metas<b class="fn-big2"><${Count} v=${total} /></b></p><${Btn} icon="plus" onClick=${() => openGoal()}>Nova meta<//></div>`}${list.length ? html`<div class="fn-grid">${list.map((x) => html`<${Purpose} key=${x.id} K=${GOAL} x=${x} />`)}</div>` : html`<${Card}><${Empty} icon="piggy-bank" title="Para o que você quer juntar?" text="Coloque o valor e, se quiser, uma data. Eu mostro quanto guardar por dia, semana e mês."><${Btn} kind="primary" icon="plus" onClick=${() => openGoal()}>Nova meta<//><${Btn} onClick=${() => openGoal({ name: 'Reserva de emergência' })}>Reserva de emergência<//><//><//>`}`;
}

/* gráfico de barras por mês: tocar mostra o valor */
function Months({ rows, vals, say }) {
  const [on, setOn] = useState(null); const max = Math.max(...rows.map((r) => r.v), 1); const hit = rows.find((r) => r.ym === on); const every = rows.length > 13 ? 3 : 1;
  return html`<div class="fn-days fn-monthbars" style=${{ '--n': rows.length }}>${rows.map((r) => html`<button type="button" key=${r.ym} aria-label=${`${fmtMonth(r.ym)}: ${show(r.v)}`} aria-pressed=${on === r.ym ? 'true' : 'false'} onClick=${() => setOn(on === r.ym ? null : r.ym)}><i style=${{ '--h': `${r.v ? Math.max(3, (r.v / max) * 100) : 0}%` }}></i></button>`)}</div><div class="fn-monthaxis" style=${{ '--n': rows.length }}>${rows.map((r, i) => html`<span key=${r.ym}>${i % every ? '' : MONTHS3[Number(r.ym.slice(5)) - 1]}</span>`)}</div>
    <p class="fn-said" aria-live="polite">${hit ? say(hit) : html`<span class="muted">Toque em uma barra para ver o mês.</span>`}</p>${vals && html`<div class="fn-daylist">${rows.map((r) => html`<button type="button" key=${r.ym} onClick=${() => setOn(r.ym)}><span>${MONTHS3[Number(r.ym.slice(5)) - 1]} ${r.ym.slice(2, 4)}</span><b class="num">${show(r.v)}</b></button>`)}</div>`}`;
}

/* investimentos */
const TYPES = [['fixa', 'Renda fixa', '#2f8f6b'], ['poupanca', 'Poupança', '#b0871a'], ['fundos', 'Fundos', '#3b7dc4'], ['acoes', 'Ações', '#7c5cbf'], ['fii', 'Fundos imobiliários', '#e07a3f'], ['cripto', 'Criptomoedas', '#d94f8a'], ['previdencia', 'Previdência', '#1c9a9a'], ['outros', 'Outros', '#94877a']].map(([id, name, hex]) => ({ id, name, hex }));
const typeOf = (id) => TYPES.find((t) => t.id === id) || TYPES.at(-1);
const openInvest = (s = {}) => openForm({ title: s.id ? 'Investimento' : 'Novo investimento', value: { type: 'fixa', since: today(), ...s }, fields: [{ k: 'name', label: 'Nome', required: true, placeholder: 'Tesouro, CDB, cofrinho' }, { k: 'type', label: 'Tipo', type: 'chips', required: true, options: TYPES.map((t) => [t.id, t.name]) }, { k: 'start', label: s.id ? 'Já tinha colocado antes' : 'Quanto já colocou', type: 'money', half: true, hint: 'O que você colocou antes não sai do mês.' }, { k: 'worth', label: s.id ? 'Valia ao cadastrar' : 'Quanto vale hoje', type: 'money', half: true, hint: 'Vazio se for igual.' }],
  onSave: (v) => { const data = { name: v.name, type: v.type, start: v.start || null, worth: v.worth ?? null, since: v.since }; if (s.id) change(s.id, data, 'Alteração salva'); else add('invest', data); }, onDelete: s.id ? () => remove([s.id, ...movesOf('investmove', 'invest', s.id).map((m) => m.id)], 'Investimento apagado') : undefined });
const STEP = { in: ['Investir', 'Investi'], out: ['Resgatar', 'Resgatei'], value: ['Atualizar valor', 'Atualizei o valor'] };
function openStep(inv, type, m) {
  const others = movesOf('investmove', 'invest', inv.id).filter((x) => x.id !== m?.id);
  openForm({ title: m ? 'Corrigir' : `${STEP[type][0]}: ${inv.name}`, saveLabel: m ? 'Salvar' : type === 'value' ? 'Atualizar' : STEP[type][0], value: { value: m?.value, date: m?.date || today() },
    fields: [{ k: 'value', label: type === 'value' ? 'Quanto vale agora' : 'Valor', type: 'money', required: true, missing: 'Coloque o valor.', hint: type === 'value' ? 'O rendimento sai deste valor. Eu não busco cotação.' : undefined, check: (v, all2) => { if (type === 'value') return v < 0 ? 'O valor não pode ser negativo.' : null; const has = P.invested(inv, others, isDate(all2.date) ? all2.date : today()).value; return above(v) || (type === 'out' && v > has ? `Vale ${money(has)} nesse dia. Se rendeu, atualize o valor antes.` : null); } }, date()],
    onSave: (v) => { const data = { value: v.value, date: v.date }; if (m) change(m.id, data, 'Valor corrigido'); else create('investmove', { invest: inv.id, type, ...data }, `${STEP[type][1]}: ${money(v.value)}`); }, onDelete: m ? () => remove(m.id, 'Registro excluído') : undefined });
}
export const Gain = ({ x }) => html`<span class=${x.gain < 0 ? 'fn-late' : 'fn-ok'}>${x.gain === 0 ? 'sem rendimento ainda' : html`${x.gain > 0 ? 'rendeu' : 'perdeu'} <b class="num">${show(Math.abs(x.gain))}</b>${isHidden() ? '' : ` (${x.gain > 0 ? '+' : '-'}${Math.abs(x.pct).toFixed(1).replace('.', ',')}%)`}`}</span>`;
export function Investimentos({ vals, flip }) {
  const list = portfolio(); const t = P.together(list); const rows = P.growth(list, today()).map((g) => ({ ...g, v: g.value })); const types = TYPES.map((k) => ({ k, v: list.filter((x) => typeOf(x.inv.type).id === k.id).reduce((s, x) => s + x.value, 0) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
  if (!list.length) return html`<${Card}><${Empty} icon="arrow-up-right" title="Acompanhe o que você investe" text="Anote quanto colocou e, de tempos em tempos, quanto vale. O rendimento sai daí."><${Btn} kind="primary" icon="plus" onClick=${() => openInvest()}>Novo investimento<//><//><//>`;
  return html`<div class="fn-head"><p>Investido hoje<b class="fn-big2"><${Count} v=${t.value} /></b><span>Coloquei <span class="num">${show(t.put)}</span>${t.out ? html`, resgatei <span class="num">${show(t.out)}</span>` : ''}, <${Gain} x=${t} /></span></p><${Btn} icon="plus" onClick=${() => openInvest()}>Novo investimento<//></div>
    <div class="cols"><div class="stack">${list.map((x) => { const k = typeOf(x.inv.type); return html`<${Card} key=${x.inv.id} title=${x.inv.name} action=${html`<${IconBtn} icon="ellipsis" label=${`Opções de ${x.inv.name}`} onClick=${() => openMenu(x.inv.name, [x.value > 0 && { icon: 'arrow-up-right', label: 'Resgatar', run: () => openStep(x.inv, 'out') }, { icon: 'pencil', label: 'Editar', run: () => openInvest(get(x.inv.id)) }])} />`}><p class="fn-amount"><b><${Count} v=${x.value} /></b><span class="fn-type"><i style=${{ '--k': k.hex }}></i>${k.name}</span></p><p class="small">Coloquei ${show(x.put)}${x.out ? `, resgatei ${show(x.out)}` : ''}, <${Gain} x=${x} /></p><div class="fn-do"><${Btn} kind="primary" onClick=${() => openStep(x.inv, 'in')}>Investir<//><${Btn} onClick=${() => openStep(x.inv, 'value')}>Atualizar valor<//>${x.value > 0 && html`<${Btn} onClick=${() => openStep(x.inv, 'out')}>Resgatar<//>`}</div>
      <${Fold} rows=${x.steps.map((m) => ({ ...m, text: STEP[m.type][1], amount: `${m.type === 'in' ? '+ ' : m.type === 'out' ? '- ' : ''}${show(m.value)}`, tone: m.type === 'in' ? 'fn-ok' : m.type === 'out' ? 'fn-late' : '', edit: () => openStep(x.inv, m.type, get(m.id)) }))} start=${x.inv.worth ?? x.inv.start} label="valia ao cadastrar" /><//>`; })}</div>
    <div class="stack"><${Card} title="Evolução mês a mês" action=${html`<${Values} on=${vals} flip=${flip} />`}><${Months} rows=${rows} vals=${vals} say=${(r) => html`${fmtMonth(r.ym)}: <b class="num">${show(r.v)}</b>, <${Gain} x=${r} />`} /><//>${types.length > 0 && html`<${Card} title="Divisão por tipo" action=${html`<${Values} on=${vals} flip=${flip} />`}>${types.map(({ k, v }) => html`<div class="fn-kind" key=${k.id}><p><span>${k.name}</span><span class="num">${vals && html`<b>${show(v)}</b> `}${Math.round((v / t.value) * 100)}%</span></p><div class="fn-track" style=${{ '--k': k.hex }}><i style=${{ '--w': `${(v / t.value) * 100}%` }}></i></div></div>`)}<//>`}</div></div>`;
}

/* dívidas */
function coming(ym) {
  const tx = all('tx').filter((t) => t.type !== 'in' && t.n > 1); const end = tx.map(lastMonth).sort().at(-1); const out = []; if (!end) return out;
  for (let m = addMonths(ym, 1); m <= end; m = addMonths(m, 1)) out.push({ ym: m, v: F.sum(F.entries({ tx, bill: [], income: [], get }, m)) }); return out;
}
export function Dividas({ vals, flip }) {
  const list = all('debt'); const st = list.map((x) => stateOf(DEBT, x)); const left = st.reduce((s, x) => s + x.left, 0); const next = coming(monthOf(today())).filter((r, i, l) => l.slice(i).some((x) => x.v)); const parts = next.reduce((s, r) => s + r.v, 0);
  return html`${list.length > 0 && html`<div class="fn-head"><p>Falta pagar de dívidas<b class="fn-big2"><${Count} v=${left} /></b></p><${Btn} icon="plus" onClick=${() => openDebt()}>Nova dívida<//></div>`}<div class="cols"><div class="stack">${list.length ? list.map((x) => html`<${Purpose} key=${x.id} K=${DEBT} x=${x} />`) : html`<${Card}><${Empty} icon="receipt" title="Alguma dívida para quitar?" text="Coloque o valor total e quanto já pagou. Eu mostro quanto pagar e quando termina."><${Btn} kind="primary" icon="plus" onClick=${() => openDebt()}>Nova dívida<//><//><//>`}</div>
    <${Card} title="Parcelas que ainda vêm" action=${next.length > 0 && html`<${Values} on=${vals} flip=${flip} />`}>${next.length ? html`<p class="muted fn-total">Faltam <b class="num">${show(parts)}</b> a partir do mês que vem, até ${fmtMonth(next.at(-1).ym).toLowerCase()}. Conta só a sua parte.</p><${Months} rows=${next} vals=${vals} say=${(r) => html`${fmtMonth(r.ym)}: <b class="num">${show(r.v)}</b>`} />` : html`<p class="nothing">As parcelas das suas compras aparecem aqui, mês a mês.</p>`}<//></div>`;
}
EDIT.saving = (s) => openGoal(s); EDIT.debt = (s) => openDebt(s); EDIT.invest = (s) => openInvest(s);
