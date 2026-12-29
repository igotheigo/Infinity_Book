// Planilha e backup das finanças, sem tela.
export const KINDS = { tx: ['lançamento', 'lançamentos'], bill: ['conta fixa', 'contas fixas'], billpaid: null, income: ['entrada que se repete', 'entradas que se repetem'], incomein: null, finwho: null, saving: ['meta', 'metas'], savingmove: null, invest: ['investimento', 'investimentos'], investmove: null, debt: ['dívida', 'dívidas'], debtpay: null };
export const PREFS = ['splitWho', 'lastCard', 'budgets', 'budgetLog', 'finCategories', 'finTheme', 'finName', 'phrases', 'phrasesOnly'];
const APP = 'infinity-book-financas';

export const pack = (items, prefs, when) => ({ app: APP, version: 1, when, prefs: Object.fromEntries(PREFS.filter((k) => prefs[k] != null).map((k) => [k, prefs[k]])), items: items.filter((i) => i.kind in KINDS).map(({ id, kind, data }) => ({ id, kind, data })) });
const plain = (x) => x && typeof x === 'object' && !Array.isArray(x);
const cents = { tx: ['value'], billpaid: ['value'], incomein: ['value'], savingmove: ['value'], investmove: ['value'], debtpay: ['value'], saving: [], debt: ['target'], bill: [], income: [], invest: [], finwho: [] };
const dated = ['tx', 'savingmove', 'investmove', 'debtpay'];
export function unpack(text) {
  let f; try { f = JSON.parse(text); } catch { throw new Error('Este arquivo não é um backup das finanças.'); }
  if (!plain(f) || f.app !== APP || !Array.isArray(f.items)) throw new Error('Este arquivo não é um backup das finanças.'); if (f.version > 1) throw new Error('Este backup é de uma versão mais nova do painel. Atualize o painel antes.');
  const seen = new Set(); for (const i of f.items) { if (!plain(i) || !(i.kind in KINDS) || !/^[A-Za-z0-9_-]{2,80}$/.test(i.id || '') || !plain(i.data) || seen.has(i.id) || cents[i.kind].some((k) => !Number.isSafeInteger(i.data[k])) || (dated.includes(i.kind) && !/^\d{4}-\d\d-\d\d$/.test(i.data.date || ''))) throw new Error('O backup está com defeito. Nada foi mudado.'); seen.add(i.id); }
  return { when: typeof f.when === 'string' ? f.when.slice(0, 10) : '', items: f.items, prefs: plain(f.prefs) ? Object.fromEntries(PREFS.filter((k) => f.prefs[k] != null).map((k) => [k, f.prefs[k]])) : {} };
}
// Troca tudo o que é de finanças pelo que está no backup. `kindOf` protege o resto do livro.
export function swap(now, next, kindOf) {
  const keep = new Set(next.map((i) => i.id)); const ops = []; for (const i of now) if (!keep.has(i.id)) ops.push({ op: 'del', id: i.id });
  for (const i of next) { const k = kindOf(i.id); if (k && !(k in KINDS)) continue; ops.push({ op: 'put', id: i.id, kind: i.kind, data: i.data }); } return ops;
}
export const swapPrefs = (next) => Object.fromEntries(PREFS.map((k) => [k, next[k] ?? null]));
export const count = (items) => Object.entries(KINDS).filter(([, w]) => w).map(([k, w]) => { const n = items.filter((i) => i.kind === k).length; return n ? `${n} ${w[n === 1 ? 0 : 1]}` : null; }).filter(Boolean).join(', ') || 'nada anotado';

// CSV para Excel e Google Planilhas em português: ponto e vírgula, vírgula decimal e acentos certos.
const cell = (v) => { let s = v == null ? '' : String(v); if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+,\d\d$/.test(s)) s = `'${s}`; return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const num = (c) => (c / 100).toFixed(2).replace('.', ',');
export const HEAD = ['Data', 'Tipo', 'Descrição', 'Categoria', 'Valor total', 'Minha parte', 'Parte da outra pessoa', 'De quem', 'Pagamento', 'Cartão', 'Parcela'];
export const csv = (rows) => `\ufeff${[HEAD, ...rows.map((r) => [r.date.split('-').reverse().join('/'), r.type, r.desc, r.cat, num(r.total), num(r.me), num(r.other), r.who, r.pay, r.card, r.part])].map((l) => l.map(cell).join(';')).join('\r\n')}\r\n`;
