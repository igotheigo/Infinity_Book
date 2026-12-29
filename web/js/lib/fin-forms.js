// Formulários das finanças: lançamento, compra parcelada, conta ou entrada que se repete, reserva e limites.
import { html, Btn, IconBtn, Icon, SheetHead, openSheet } from './ui.js';
import { all, get, add, set, del, prefs, setPrefs } from './store.js';
import { openForm, removable } from './form.js';
import { today, monthOf, addMonths, fmtMonth, monthDiff, MONTHS, dayInMonth } from './dates.js';
import { money, mine, partOf } from './money.js';
import { shareOf, paidId, cameId, limitOf, setLimit } from './fin.js';
import { EDIT } from './nav.js';
import { toast } from './toast.js';

const cat = (id, name, icon, hex) => ({ id, name, icon, hex });
const OUT = [cat('mercado', 'Mercado', 'shopping-cart', '#2f8f6b'), cat('alimentacao', 'Alimentação', 'utensils', '#e07a3f'), cat('transporte', 'Transporte', 'bus', '#3b7dc4'), cat('lazer', 'Lazer', 'ticket', '#d94f8a'), cat('moradia', 'Moradia', 'house', '#7c5cbf'), cat('educacao', 'Educação', 'graduation-cap', '#b0871a'), cat('saude', 'Saúde', 'heart-pulse', '#1c9a9a'), cat('compras', 'Compras', 'shopping-bag', '#a3475f'), cat('assinaturas', 'Assinaturas', 'repeat', '#5a67d8'), cat('beleza', 'Beleza', 'sparkles', '#c066b2'), cat('outros', 'Outros', 'shapes', '#94877a')];
const IN = [cat('salario', 'Salário', 'wallet', '#1f7a4d'), cat('bolsa', 'Bolsa', 'award', '#2f8f9a'), cat('freela', 'Freela', 'laptop', '#6b8e23'), cat('mesada', 'Mesada', 'gift', '#c0762b'), cat('reembolso', 'Reembolso', 'undo-2', '#5a67d8'), cat('entrada', 'Outra entrada', 'circle-dollar-sign', '#6f7f6a')];
// Categorias padrão, ou as da pessoa. "Outros" e "Outra entrada" sempre existem: recebem o que ficou sem categoria.
export const LAST = { out: 'outros', in: 'entrada' };
const side = (type) => (type === 'in' ? 'in' : 'out');
export const catsOf = (type) => prefs().finCategories?.[side(type)] || (type === 'in' ? IN : OUT);
export const catOf = (type, id) => { const l = catsOf(type); return l.find((c) => c.id === id) || l.find((c) => c.id === LAST[side(type)]) || l.at(-1); };
export const saveCats = (type, list) => setPrefs({ finCategories: { ...prefs().finCategories, [side(type)]: list } });
export const PAY = { pix: 'Pix', debito: 'Débito', credito: 'Crédito', dinheiro: 'Dinheiro', boleto: 'Boleto' };
const low = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

// A outra pessoa: o nome fica lembrado para a próxima.
const people = () => [...new Set([...all('tx'), ...all('bill')].map((x) => x.who).filter(Boolean))];
export const mate = () => prefs().splitWho || people()[0] || '';
export const mateName = (x) => x?.who || mate() || 'outra pessoa';
export const openMate = () => openForm({ title: 'Com quem você divide', value: { name: mate() }, fields: [{ k: 'name', label: 'Nome', required: true, max: 40 }], onSave: (v) => { setPrefs({ splitWho: v.name.trim() }); } });
const shareFields = (label, hint) => [{ k: 'share', label, type: 'chips', required: true, hint, options: (v) => [['me', 'Só meu'], ['half', 'Dividido em dois'], ['other', `Pago por ${v.who || mate() || 'outra pessoa'}`]] }, { k: 'who', label: 'Nome da outra pessoa', placeholder: 'Nome', max: 40, list: people, when: (v) => v.share !== 'me' }];
const shareStart = (x) => ({ ...x, share: shareOf(x), who: x.who || mate() });
const shareSave = (v) => { const who = v.share === 'me' ? null : v.who?.trim() || null; if (who && !prefs().splitWho) setPrefs({ splitWho: who }); return { share: v.share, split: v.share === 'half' ? true : null, who }; };
const sharePreview = (value, v) => (v.share === 'half' ? `Sua parte: ${money(mine(value, true))}.` : v.share === 'other' ? 'Não entra nas suas somas, só em Nós dois.' : null);
const cardNames = () => [...new Set(all('tx').map((x) => x.card).filter(Boolean))];

// Guardar mudança com caminho de volta.
export function change(id, data, text) { const old = get(id); set(id, data); const back = Object.fromEntries(Object.keys(data).map((k) => [k, old[k] ?? null])); toast(text, { action: 'Desfazer', onAction: () => set(id, back) }); }
export function create(kind, data, text, id) { const made = add(kind, data, id); toast(text, { action: 'Desfazer', onAction: () => del(made) }); return made; }

export const openTx = (t = {}, ym) => {
  if (t.id && t.type !== 'in' && t.n > 1) { openInstallment(t, ym); return; }
  const out = (v) => v.type !== 'in'; const cur = monthOf(today()); const base = ym && ym !== cur ? `${ym}-01` : today(); let picked = Boolean(t.id || t.cat);
  openForm({
    title: t.id ? (t.type === 'in' ? 'Receita' : 'Gasto') : 'Novo lançamento', value: { date: base, pay: 'pix', type: 'out', n: 1, card: prefs().lastCard, ...shareStart(t) },
    fields: [
      ...(t.id ? [] : [{ k: 'type', label: 'Tipo', type: 'chips', required: true, options: [['out', 'Despesa'], ['in', 'Receita']] }]),
      { k: 'value', label: 'Valor', type: 'money', required: true, missing: 'Coloque o valor.', check: (x) => (x <= 0 ? 'O valor precisa ser maior que zero.' : null) },
      { k: 'desc', label: 'Descrição', required: true, missing: 'Escreva o que foi.', max: 80, list: (v) => [...new Set(all('tx').filter((x) => (x.type || 'out') === v.type).map((x) => x.desc))].slice(-40) },
      { k: 'cat', label: 'Categoria', type: 'cats', required: true, missing: 'Escolha uma categoria.', options: (v) => catsOf(v.type) },
      { k: 'date', label: 'Dia', type: 'date', required: true, half: true }, { k: 'n', label: 'Parcelas', type: 'number', min: 1, max: 120, step: 1, half: true, when: out, check: (x) => (x < 1 || x > 120 || x % 1 ? 'De 1 a 120.' : null) },
      { k: 'pay', label: 'Pagamento', type: 'chips', required: true, options: Object.entries(PAY), when: out }, { k: 'card', label: 'Cartão', placeholder: 'Nome do cartão ou banco', max: 40, list: cardNames, when: (v) => out(v) && v.pay === 'credito' },
      ...shareFields('De quem é este gasto').map((f) => ({ ...f, when: (v) => out(v) && (!f.when || f.when(v)) })),
    ],
    // Aprende com o último lançamento de mesmo nome.
    derive: (v, k) => { if (k === 'type') { picked = false; return { ...v, cat: undefined }; } if (k === 'cat') picked = true; if (k === 'desc' && !picked) { const last = all('tx').filter((x) => (x.type || 'out') === v.type && low(x.desc) === low(v.desc)).at(-1); if (last) return { ...v, cat: last.cat, ...(v.type === 'out' ? { pay: last.pay || v.pay, card: last.card || v.card, share: shareOf(last) } : {}) }; } return v; },
    extra: (v) => { if (!out(v) || !(v.value > 0)) return null; const text = [v.n > 1 ? `${v.n} parcelas de ${money(Math.floor(v.value / v.n))}, de ${fmtMonth(monthOf(v.date || today())).toLowerCase()} a ${fmtMonth(addMonths(monthOf(v.date || today()), v.n - 1)).toLowerCase()}. O valor acima é o total da compra.` : null, sharePreview(v.value, v)].filter(Boolean).join(' '); return text ? html`<p class="hint">${text}</p>` : null; },
    onSave: (v) => { const isIn = v.type === 'in'; const data = { type: v.type, value: v.value, desc: v.desc.trim(), cat: v.cat, date: v.date, n: isIn ? 1 : v.n || 1, pay: isIn ? null : v.pay, card: isIn ? null : v.card?.trim() || null, ...(isIn ? {} : shareSave(v)) }; if (data.card && data.card !== prefs().lastCard) setPrefs({ lastCard: data.card }); if (t.id) change(t.id, data, 'Alteração salva'); else create('tx', data, `${data.desc}: ${money(data.value)}${data.share === 'other' ? `, pago por ${mateName(data)}` : data.share === 'half' ? `, sua parte ${money(mine(data.value, true))}` : ''}`); }, onDelete: removable(t, 'Lançamento apagado'),
  });
};

// Compra parcelada: vale para a nova e para a que já está no meio.
export const lastMonth = (t) => addMonths(monthOf(t.date), t.n - 1);
export const openInstallment = (t = {}, ym = monthOf(today())) => {
  const inside = !t.id || (ym >= monthOf(t.date) && ym <= lastMonth(t)); const ref = inside ? ym : monthOf(t.date); const exact = !t.id || t.value % t.n === 0; const sum = (v) => (v.mode === 'total' ? v.value : v.value * v.n);
  openForm({
    title: t.id ? 'Compra parcelada' : 'Nova compra parcelada',
    value: { card: prefs().lastCard, ...shareStart(t), mode: exact ? 'parcela' : 'total', value: t.id ? (exact ? t.value / t.n : t.value) : undefined, k: t.id ? monthDiff(monthOf(t.date), ref) + 1 : 1 },
    fields: [{ k: 'desc', label: 'O que você comprou', required: true, missing: 'Escreva o que foi.' }, { k: 'mode', label: 'Vou colocar o valor', type: 'chips', required: true, options: [['parcela', 'de cada parcela'], ['total', 'total da compra']] }, { k: 'value', label: 'Valor', type: 'money', required: true, missing: 'Coloque o valor.', check: (x) => (x <= 0 ? 'O valor precisa ser maior que zero.' : null) },
      { k: 'n', label: 'Total de parcelas', type: 'number', min: 2, max: 120, step: 1, half: true, required: true, check: (x) => (x < 2 || x > 120 || x % 1 ? 'De 2 a 120.' : null) }, { k: 'k', label: `Parcela de ${MONTHS[Number(ref.slice(5)) - 1]}`, type: 'number', min: 0, max: 120, step: 1, half: true, required: true, hint: 'Coloque 0 se a primeira é no mês seguinte.', check: (x, v) => (x < 0 || x % 1 || x > v.n ? `De 0 a ${v.n || 120}.` : null) },
      { k: 'card', label: 'Cartão', placeholder: 'Nome do cartão ou banco', max: 40, list: cardNames }, { k: 'cat', label: 'Categoria', type: 'cats', required: true, missing: 'Escolha uma categoria.', options: catsOf('out') }, ...shareFields('De quem é este gasto')],
    extra: (v) => { if (!(v.value > 0 && v.n >= 2 && v.k >= 0 && v.k <= v.n) || v.k === '') return null; const p = partOf({ value: sum(v), n: v.n, split: v.share === 'half', date: `${addMonths(ref, 1 - v.k)}-01` }, addMonths(ref, v.k ? 0 : 1), monthDiff); return html`<p class="hint">${v.share === 'half' ? 'Sua parte: ' : ''}${money(p.value)} por mês${v.share === 'half' ? `, de ${money(p.total)}` : ''}. ${v.k ? `Depois desta, ${p.left ? `${p.left === 1 ? 'falta 1' : `faltam ${p.left}`}: ${money(p.leftValue)}` : 'acabou'}` : `A primeira é em ${fmtMonth(addMonths(ref, 1)).toLowerCase()}`}. Última em ${fmtMonth(addMonths(ref, v.n - v.k)).toLowerCase()}.</p>`; },
    onSave: (v) => { const card = v.card?.trim() || null; const data = { type: 'out', pay: t.pay || 'credito', desc: v.desc, value: sum(v), n: v.n, cat: v.cat, card, date: dayInMonth(addMonths(ref, 1 - v.k), Number((t.date || today()).slice(8))), ...shareSave(v) }; if (card && card !== prefs().lastCard) setPrefs({ lastCard: card }); if (t.id) change(t.id, data, 'Alteração salva'); else create('tx', data, `${data.desc} em ${data.n} parcelas`); }, onDelete: removable(t, 'Compra apagada de todos os meses'),
  });
};

// Conta fixa e entrada que se repete: cadastra uma vez e volta todo mês.
export const openFixed = (kind, b = {}, ym = monthOf(today())) => {
  const bill = kind === 'bill';
  openForm({
    title: bill ? (b.id ? 'Conta fixa' : 'Nova conta fixa') : b.id ? 'Entrada que se repete' : 'Nova entrada que se repete', value: { day: bill ? 10 : 5, from: ym, ...(bill ? shareStart({ cat: 'moradia', ...b }) : { cat: 'salario', ...b }) },
    fields: [{ k: 'desc', label: bill ? 'Conta' : 'O que é', required: true, placeholder: bill ? 'Internet' : 'Salário' }, { k: 'value', label: 'Valor por mês', type: 'money', half: true, hint: 'Se muda, coloque uma média ou deixe vazio.' }, { k: 'day', label: bill ? 'Vence no dia' : 'Cai no dia', type: 'number', min: 1, max: 31, step: 1, half: true, required: true, check: (x) => (x < 1 || x > 31 || x % 1 ? 'De 1 a 31.' : null) }, { k: 'varies', label: 'O valor muda todo mês', type: 'toggle', hint: bill ? 'Na hora de pagar, pergunto quanto veio.' : 'Na hora de receber, pergunto quanto veio.' },
      { k: 'cat', label: 'Categoria', type: 'cats', required: true, options: catsOf(bill ? 'out' : 'in') }, ...(bill ? shareFields('Quem paga', 'Vale para todos os meses. Se um mês for diferente, mude só ele nas opções da conta.') : []), { k: 'note', label: 'Anotação', type: 'textarea', rows: 2 }],
    extra: (v, _change, close) => html`${bill && v.value && v.share !== 'me' ? html`<p class="hint">${sharePreview(v.value, v)}</p>` : null}${b.id && html`<${Btn} cls="form-extra" onClick=${() => { const before = b.until || null; set(b.id, { until: addMonths(ym, -1) }); close(); toast(`${b.desc} para de aparecer em ${fmtMonth(ym).toLowerCase()}`, { action: 'Desfazer', onAction: () => set(b.id, { until: before }) }); }}>Encerrar a partir de ${fmtMonth(ym).toLowerCase()}<//>`}`,
    onSave: (v) => { const data = { desc: v.desc.trim(), value: v.value || 0, day: v.day, varies: v.varies || null, cat: v.cat, note: v.note, from: v.from, until: v.until, ...(bill ? shareSave(v) : {}) }; if (b.id) change(b.id, data, 'Alteração salva'); else create(kind, data, `${data.desc}: todo dia ${data.day}`); }, onDelete: removable(b, bill ? 'Conta apagada de todos os meses' : 'Entrada apagada de todos os meses'),
  });
};
const PRESETS = [['Aluguel', 'house', 'moradia'], ['Energia', 'lightbulb', 'moradia', true], ['Água', 'droplet', 'moradia', true], ['Internet', 'globe', 'moradia'], ['Celular', 'phone', 'assinaturas'], ['MEI', 'receipt', 'outros'], ['Gás', 'flame', 'moradia', true], ['Condomínio', 'users', 'moradia'], ['Faculdade', 'graduation-cap', 'educacao'], ['Plano de saúde', 'heart-pulse', 'saude'], ['Academia', 'dumbbell', 'saude'], ['Streaming', 'tv', 'assinaturas']];
export const pickBill = (ym) => openSheet(({ close, drag, dismiss }) => { const have = new Set(all('bill').map((b) => low(b.desc))); const open = (b) => { close(); setTimeout(() => openFixed('bill', b, ym), 200); }; return html`<${SheetHead} title="Qual conta?" drag=${drag} right=${html`<${IconBtn} icon="x" label="Fechar" onClick=${dismiss} />`} /><div class="fn-presets">${PRESETS.map(([desc, icon, c, varies]) => html`<button type="button" class="press" onClick=${() => open({ desc, cat: c, varies })}><${Icon} name=${icon} /><span>${desc}</span>${have.has(low(desc)) && html`<small>já tem</small>`}</button>`)}<button type="button" class="press other" onClick=${() => open({})}><${Icon} name="plus" /><span>Criar outra</span></button></div>`; }, { title: 'Qual conta?' });

// Marcar vira lançamento, desmarcar tira. Se o valor muda, pergunta quanto veio.
export function settle(f, ym) {
  const bill = f.type === 'bill'; const id = (bill ? paidId : cameId)(f.id, ym); const kind = bill ? 'billpaid' : 'incomein'; const key = bill ? 'bill' : 'income'; const now = today(); const day = monthOf(now) === ym ? now : f.date;
  if (f.done) { const old = get(id); del(id); toast(`${f.desc}: ${bill ? 'voltou para a pagar' : 'voltou para a receber'}`, { action: 'Desfazer', onAction: () => { add(kind, old, id); } }); return; }
  const done = (value, date) => create(kind, { [key]: f.id, month: ym, value, date }, `${f.desc} ${bill ? 'paga' : 'recebida'}: ${money(value)}`, id);
  if (f.item.value && !f.item.varies) { done(f.item.value, day); return; }
  openForm({ title: f.desc, saveLabel: bill ? 'Paguei' : 'Recebi', value: { value: f.item.value || undefined, date: day }, fields: [{ k: 'value', label: 'Quanto veio neste mês', type: 'money', required: true, missing: 'Coloque o valor.', hint: f.share === 'half' ? 'Coloque o total. O painel conta só a sua metade.' : undefined, check: (x) => (x <= 0 ? 'O valor precisa ser maior que zero.' : null) }, { k: 'date', label: bill ? 'Pago no dia' : 'Recebido no dia', type: 'date', required: true, check: (x) => (monthOf(x) === ym ? null : `Escolha um dia de ${fmtMonth(ym).toLowerCase()}.`) }], onSave: (v) => { done(v.value, v.date); } });
}
// Combinação só de um mês, para um cartão ou uma conta.
export function setShare(id, share) { const old = get(id); if (share) { if (old) set(id, { share }); else add('finwho', { share }, id); } else if (old) del(id); }

export const openLimits = (ym) => { const p = prefs(); const now = Object.fromEntries(catsOf('out').map((c) => [c.id, limitOf(p, c.id, ym) || undefined])); openForm({ title: 'Limite por categoria', value: now, fields: catsOf('out').map((c) => ({ k: c.id, label: c.name, type: 'money', half: true })), extra: () => html`<p class="hint">Vale de ${fmtMonth(ym).toLowerCase()} em diante, até você mudar. Vazio tira o limite.</p>`, onSave: (v) => { const log = { ...p.budgetLog }; for (const c of catsOf('out')) if ((v[c.id] || 0) !== (now[c.id] || 0)) log[c.id] = setLimit(p, c.id, ym, v[c.id]); setPrefs({ budgetLog: log }); } }); };

EDIT.tx = (t) => openTx(t); EDIT.bill = (b) => openFixed('bill', get(b.id) || b, b.date ? monthOf(b.date) : undefined); EDIT.income = (b) => openFixed('income', get(b.id) || b);
