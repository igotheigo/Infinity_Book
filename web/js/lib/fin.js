// Contas das finanças, sem tela. `db` traz as listas (tx, bill, income) e get(id), para valer igual no teste.
import { monthDiff, monthOf, dayInMonth, addMonths } from './dates.js';
import { mine, partOf } from './money.js';

// De quem é o gasto: 'me' (só meu), 'half' (dividido em dois) ou 'other' (pago pela outra pessoa).
export const shareOf = (x) => x.share || (x.split ? 'half' : 'me');
export const cut = (v, share) => { const me = share === 'me' ? v : share === 'half' ? mine(v, true) : 0; return { me, other: v - me, total: v }; };
export const cardKey = (name) => (name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'cartao';
export const isCard = (t) => t.type !== 'in' && (Boolean(t.card) || t.pay === 'credito');
// Combinação de um mês só: a fatura de um cartão, ou uma conta fixa, que alguém pagou inteira daquela vez.
export const cardId = (name, ym) => `fw-c-${cardKey(name)}-${ym}`;
export const billId = (id, ym) => `fw-b-${id}-${ym}`;
export const paidId = (id, ym) => `bp-${id}-${ym}`;
export const cameId = (id, ym) => `ii-${id}-${ym}`;

const active = (b, ym) => (!b.from || b.from <= ym) && (!b.until || b.until >= ym);
// Contas e entradas que se repetem, com o estado delas no mês.
export function fixed(db, ym, now) {
  const row = (b, type) => {
    const done = db.get(type === 'bill' ? paidId(b.id, ym) : cameId(b.id, ym)); const date = dayInMonth(ym, b.day); const share = type === 'bill' ? db.get(billId(b.id, ym))?.share || shareOf(b) : 'me'; const v = done ? done.value : b.value || 0;
    return { key: `${type}-${b.id}-${ym}`, id: b.id, type, item: b, desc: b.desc, cat: b.cat, date, done: done ? { ...done, date: done.date || date } : null, share, who: b.who, ...cut(v, share), state: done ? 'done' : type === 'income' ? 'come' : date < now ? 'late' : 'pay' };
  };
  return [...db.bill.filter((b) => active(b, ym)).map((b) => row(b, 'bill')), ...db.income.filter((b) => active(b, ym)).map((b) => row(b, 'income'))].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
// Tudo o que entrou e saiu no mês: lançamentos, parcelas, contas pagas e entradas recebidas.
export function entries(db, ym) {
  const out = [];
  for (const t of db.tx) {
    const isIn = t.type === 'in'; const share = isIn ? 'me' : (isCard(t) && db.get(cardId(t.card, ym))?.share) || shareOf(t); const p = partOf({ ...t, split: share === 'half' }, ym, monthDiff); if (!p) continue;
    const c = share === 'half' ? { me: p.value, other: p.total - p.value, total: p.total } : cut(p.total, share);
    out.push({ key: t.id, id: t.id, kind: 'tx', type: isIn ? 'in' : 'out', item: t, desc: t.desc, cat: t.cat, date: p.k > 1 ? dayInMonth(ym, Number(t.date.slice(8))) : t.date, pay: t.pay, card: t.card, who: t.who, share, at: t.at || 0, k: p.k, n: p.n, left: p.left, leftValue: share === 'other' ? 0 : p.leftValue, ...c });
  }
  for (const f of fixed(db, ym, ym)) if (f.done) out.push({ key: f.key, id: f.id, kind: f.type, type: f.type === 'income' ? 'in' : 'out', item: f.item, desc: f.desc, cat: f.cat, date: f.done.date, who: f.who, share: f.share, at: f.done.at || 0, k: 1, n: 1, me: f.me, other: f.other, total: f.total });
  return out.sort((a, b) => (a.date !== b.date ? (a.date < b.date ? 1 : -1) : b.at - a.at));
}
export const sum = (l, view = 'me') => l.reduce((s, x) => s + (view === 'all' ? x.total : x[view]), 0);

// Livre = entrou - saiu - guardado - investido - dívidas pagas - contas fixas ainda não pagas do mês. Sempre só a parte da pessoa.
export function month(db, ym, now, { saved = 0, invested = 0, debts = 0 } = {}) {
  const list = entries(db, ym); const ins = list.filter((x) => x.type === 'in'); const outs = list.filter((x) => x.type === 'out'); const fix = fixed(db, ym, now); const bills = fix.filter((f) => f.type === 'bill'); const incomes = fix.filter((f) => f.type === 'income');
  const income = sum(ins); const spent = sum(outs); const toPay = sum(bills.filter((b) => !b.done)); const toCome = sum(incomes.filter((i) => !i.done)); const free = income - spent - saved - invested - debts - toPay;
  const [y, m] = ym.split('-').map(Number); const last = new Date(Date.UTC(y, m, 0)).getUTCDate(); const daysLeft = monthOf(now) === ym ? last - Number(now.slice(8)) + 1 : 0;
  return { list, ins, outs, bills, incomes, income, spent, toPay, toCome, saved, invested, debts, free, last, daysLeft, perDay: daysLeft ? Math.floor(Math.max(0, free) / daysLeft) : null };
}
export function byCat(outs, view) { const o = {}; for (const x of outs) { const v = view === 'all' ? x.total : x[view]; if (v) o[x.cat] = (o[x.cat] || 0) + v; } return o; }
export function byDay(outs, view, last) { const d = Array(last).fill(0); for (const x of outs) d[Number(x.date.slice(8)) - 1] += view === 'all' ? x.total : x[view]; return d; }

// Mesmo dia do mês passado. Em mês encerrado, compara os dois meses inteiros.
export function compare(db, ym, now, view, cur = month(db, ym, now)) {
  if (ym > monthOf(now)) return null;
  const live = ym === monthOf(now); const prev = addMonths(ym, -1); const day = live ? Number(now.slice(8)) : 31; const upTo = (l) => l.filter((x) => x.type === 'out' && Number(x.date.slice(8)) <= day);
  const a = upTo(cur.list); const b = upTo(entries(db, prev)); const ga = byCat(a, view); const gb = byCat(b, view); const up = Object.keys(ga).map((c) => ({ c, v: ga[c] - (gb[c] || 0) })).filter((x) => x.v > 0).sort((x, y) => y.v - x.v)[0] || null;
  // Contas fixas e parcelas já se sabem inteiras; só o gasto solto é projetado.
  const loose = (l) => l.filter((x) => x.kind === 'tx' && x.n === 1); const total = sum(cur.outs, view); const pending = sum(cur.bills.filter((x) => !x.done), view);
  const close = !live ? total : day < 3 ? null : total - sum(loose(cur.outs), view) + pending + Math.max(sum(loose(cur.outs), view), Math.round((sum(loose(a), view) / day) * cur.last));
  return { live, prev, day, cur: sum(a, view), before: sum(b, view), up, close };
}
// Limite por categoria: vale do mês em que foi definido em diante, até mudar.
export function limitOf(prefs, cat, ym) { const log = prefs.budgetLog?.[cat]; if (!log) return prefs.budgets?.[cat] || 0; return log.filter((x) => x.from <= ym).sort((a, b) => (a.from < b.from ? 1 : -1))[0]?.v || 0; }
export function setLimit(prefs, cat, ym, v) { const old = prefs.budgetLog?.[cat] || (prefs.budgets?.[cat] ? [{ from: '0000-00', v: prefs.budgets[cat] }] : []); return [...old.filter((x) => x.from !== ym), { from: ym, v: v || 0 }].sort((a, b) => (a.from < b.from ? -1 : 1)); }
export const limitState = (spent, limit) => (spent > limit ? 'over' : spent >= limit * 0.85 ? 'near' : 'ok');
// Compras de cada cartão no mês, para dizer quem pagou a fatura.
export function cards(outs) { const o = {}; for (const x of outs) if (x.kind === 'tx' && isCard(x.item)) { const g = o[cardKey(x.card)] ||= { key: cardKey(x.card), name: x.card || '', n: 0, total: 0, me: 0, other: 0 }; g.name = x.card || g.name; g.n += 1; g.total += x.total; g.me += x.me; g.other += x.other; } return Object.values(o).sort((a, b) => b.total - a.total); }
