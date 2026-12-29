// Lançamento por frase: "mercado 84,90 ontem". Só regras e uma lista de palavras, sem IA.
import { norm } from './inbox.js';
import { addDays, iso, weekday, isDate, cap } from './dates.js';
import { parseMoney } from './money.js';
import { shareOf } from './fin.js';

const WORDS = {
  mercado: 'mercado|supermercado|feira|hortifruti|acougue|sacolao|atacadao|assai|carrefour|verduras?|frutas?|carne|arroz|feijao|leite|compras do mes|quitanda|peixaria',
  alimentacao: 'almoco|jantar|janta|lanche|lanchonete|ifood|rappi|restaurante|pizza|pizzaria|hamburguer|sushi|cafe|cafeteria|padaria|pao|acai|sorvete|doce|bolo|marmita|pastel|coxinha|comida|cerveja|bar|delivery|esfiha|churrasco',
  transporte: 'uber|99|taxi|onibus|metro|trem|passagem|gasolina|combustivel|etanol|posto|estacionamento|pedagio|bilhete|recarga do cartao|oficina|mecanico|pneu|ipva|corrida|carona|blablacar',
  lazer: 'cinema|show|teatro|festa|balada|jogo|steam|ingresso|passeio|viagem|hotel|airbnb|parque|museu|praia|bilhar|boliche|livro|livros|gibi',
  moradia: 'aluguel|condominio|luz|energia|agua|gas|internet|iptu|faxina|diarista|moveis|movel|sofa|geladeira|panela|lampada|conserto|reforma|tapete|lencol',
  educacao: 'curso|faculdade|escola|apostila|material|caderno|caneta|papelaria|inscricao|mensalidade|enem|vestibular|aula|aulas|questiona|cursinho|impressao|xerox',
  saude: 'farmacia|remedio|remedios|medico|medica|consulta|exame|dentista|plano de saude|academia|terapia|psicologa|psicologo|vitamina|suplemento|hospital|vacina|oculos|lentes?',
  compras: 'roupa|roupas|camisa|camiseta|calca|vestido|saia|blusa|tenis|sapato|sandalia|bolsa|mochila|shopee|shein|amazon|mercado livre|magalu|celular|tablet|fone|notebook|presente|brinco|loja|renner|perfume',
  assinaturas: 'netflix|spotify|prime|disney|hbo|max|youtube|icloud|google one|assinatura|streaming|globoplay|crunchyroll|chatgpt|claude|canva|plano do celular',
  beleza: 'cabelo|salao|unha|unhas|manicure|sobrancelha|depilacao|maquiagem|batom|skincare|skin care|protetor|hidratante|shampoo|creme|serum|cilios|barbeiro',
};
const WORDS_IN = { salario: 'salario|pagamento do mes|ordenado|decimo terceiro|13o', bolsa: 'bolsa', freela: 'freela|freelance|bico|servico|trabalho extra', mesada: 'mesada|meus pais|minha mae|meu pai', reembolso: 'reembolso|estorno|devolucao|cashback' };
const MONTHS = 'janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez';
const monthNo = (w) => ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'].indexOf(w.slice(0, 3)) + 1;
const DAYS = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };
const BANKS = 'nubank|inter|itau|santander|bradesco|c6|picpay|neon|caixa|will|mercado pago|banco do brasil|xp|next|pan|sicredi|sicoob|digio|btg';
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const EDGE = /^(?:a|o|as|os|de|do|da|dos|das|no|na|nos|nas|em|com|por|pro|pra|para|um|uma|uns|umas|e|foi|deu)\s+|\s+(?:a|o|as|os|de|do|da|dos|das|no|na|nos|nas|em|com|por|pro|pra|para|e|foi|deu)$/;

export function quick(text, { now, cats, history = [], mate = '', card: lastCard = '' }) {
  const low = norm(text).split(''); const src = String(text);
  const see = () => low.join('');
  const take = (re) => { const m = re.exec(see()); if (!m) return null; for (let i = m.index; i < m.index + m[0].length; i++) low[i] = ' '; return m; };
  const out = { type: 'out', date: now, n: 1, share: 'me' }; let m;

  // Quando
  const [Y, Mo] = now.split('-').map(Number); const back = (y, mo, d, hasYear) => { let s = iso(y, mo, d); if (!hasYear && s > now) s = iso(y - 1, mo, d); return s; };
  if ((m = take(/(?:\b(?:em|no dia|dia)\s+)?\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/)) && +m[2] <= 12 && +m[1] <= 31) out.date = back(m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : Y, +m[2], +m[1], m[3]);
  else if ((m = take(new RegExp(`\\b(?:em |no |dia )*(\\d{1,2}) de (${MONTHS})\\b(?: de (\\d{4}))?`)))) out.date = back(m[3] ? +m[3] : Y, monthNo(m[2]), +m[1], m[3]);
  else if (take(/\banteontem\b/)) out.date = addDays(now, -2); else if (take(/\bontem\b/)) out.date = addDays(now, -1); else if (take(/\b(?:amanha)\b/)) out.date = addDays(now, 1); else if (take(/\bhoje\b/)) out.date = now;
  else if ((m = take(/\b(?:no )?dia (\d{1,2})\b/)) && +m[1] >= 1 && +m[1] <= 31) { const s = iso(Y, Mo, +m[1]); out.date = s <= now ? s : iso(Y, Mo - 1, +m[1]); } else if ((m = take(/\b(?:na |no )?(segunda|terca|quarta|quinta|sexta|sabado|domingo)(?:[- ]feira)?(?: passad[ao])?\b/))) out.date = addDays(now, -((weekday(now) - DAYS[m[1]] + 7) % 7));
  if (!isDate(out.date)) out.date = now;

  // Parcelas e valor
  let each = false; if ((m = take(/\b(?:parcelad[oa] )?(?:em )?(\d{1,3}) ?(?:x|vezes)(?= |$)(?: de\b)?/)) || (m = take(/\b(?:em )?(\d{1,3})x de\b/))) { const n = +m[1]; if (n >= 1 && n <= 120) { out.n = n; const rest = see().slice(m.index + m[0].length); each = /de$/.test(m[0].trim()) || /^ ?(?:r\$ ?)?\d/.test(rest); } }
  const found = [...see().matchAll(/(?<![\w/.,])(r\$ ?)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)( mil\b)?( ?(?:reais|real|contos?|pila)\b)?(?![\w/])/g)]; const best = found.find((x) => x[1] || x[4]) || found.findLast((x) => /[.,]\d{1,2}$/.test(x[2])) || found.at(-1);
  if (best) { for (let i = best.index; i < best.index + best[0].length; i++) low[i] = ' '; out.value = parseMoney(best[2]) * (best[3] ? 1000 : 1) * (each ? out.n : 1); }

  // Entrou ou saiu
  const spent = take(/\b(?:gastei|paguei|comprei|gasto de|compra de)\b/); const came = take(/\b(?:recebi|ganhei|entrou|caiu|vendi)\b/); const plus = /^\s*\+/.test(text); if (!spent && (came || plus || /\b(?:salario|mesada|reembolso|estorno|freela|decimo terceiro)\b/.test(see()))) out.type = 'in';

  if (out.type === 'out') {
    // De quem é
    const who = mate ? norm(mate) : ''; const name = (x) => src.slice(x.index + x[0].length - x[1].length, x.index + x[0].length);
    if (who && (m = take(new RegExp(`\\b(?:pag[oa] (?:por|pel[oa]) ${esc(who)}|${esc(who)} pagou)\\b`)))) { out.share = 'other'; out.who = mate; } else if ((m = take(/\bpag[oa] (?:por|pel[oa]) ([a-z]+)\b/))) { out.share = 'other'; out.who = cap(name(m)); } else if (take(/\bel[ea] pagou\b/)) { out.share = 'other'; out.who = mate; } else if ((m = take(/\b(?:dividid[oa]s?|dividi|dividimos|rachad[oa]|rachei|rachamos|metade|meio a meio)(?: em dois| em 2| por dois)?(?: com ([a-z]+))?\b/))) { out.share = 'half'; out.who = m[1] && !(who && m[1] === who) ? cap(name(m)) : mate; }
    if (out.share === 'half' && who) take(new RegExp(`\\bcom (?:o |a )?${esc(who)}\\b`));
    // Como pagou
    const known = [...new Set(history.map((t) => t.card).filter(Boolean))].sort((a, b) => b.length - a.length); for (const k of known) if (norm(k).trim() && take(new RegExp(`\\b(?:(?:no|na|do|da) )?(?:cartao |credito )?(?:(?:no|na|do|da) )?${esc(norm(k))}\\b`))) { out.pay = 'credito'; out.card = k; break; }
    if (!out.card) { m = take(new RegExp(`\\b(?:no |na )?(?:cartao|credito)(?: do| da| no| na)? (${BANKS})\\b`)) || take(/\b(?:no|na) (nubank|inter|itau|santander|bradesco|c6|picpay|neon)\b/); if (m) { out.pay = 'credito'; out.card = cap(name(m)); } }
    for (const [re, p] of [[/\b(?:no |de |com )?pix\b/, 'pix'], [/\b(?:no |de |com )?debito\b/, 'debito'], [/\b(?:no |de |com )?(?:cartao de credito|credito|cartao)\b/, 'credito'], [/\b(?:em |no |de |com )?dinheiro\b/, 'dinheiro'], [/\b(?:no |de |com )?boleto\b/, 'boleto']]) if (take(re)) { out.pay ||= p; break; }
  }

  // O que foi
  const pieces = []; let cur = ''; low.forEach((c, i) => { if (/[\s,;:!?+]/.test(c) || c === '-') { if (cur) pieces.push(cur); cur = ''; } else cur += src[i]; }); if (cur) pieces.push(cur); let desc = pieces.join(' ').replace(/^r\$\s*|\s*r\$$/gi, '').trim(); for (let i = 0; i < 6; i++) { const cut = EDGE.exec(norm(desc)); if (!cut) break; desc = cut.index === 0 ? desc.slice(cut[0].length) : desc.slice(0, cut.index); }
  if (EDGE.test(` ${norm(desc)} `.trimStart()) && desc.length <= 2) desc = '';
  const key = norm(desc).trim(); let last = key ? history.filter((t) => (t.type || 'out') === out.type && norm(t.desc).trim() === key).at(-1) : null;
  if (key && !last && !spent && out.type === 'out') { const income = history.filter((t) => t.type === 'in' && norm(t.desc).trim() === key).at(-1); if (income) { last = income; out.type = 'in'; } }
  const list = cats[out.type]; const has = (id) => list.some((c) => c.id === id); const hit = (words) => new RegExp(`(?:^|\\W)(?:${words})(?:\\W|$)`).test(key);
  const byName = list.filter((c) => !['outros', 'entrada'].includes(c.id)).find((c) => key && hit(esc(norm(c.name).trim()))); const byWord = Object.entries(out.type === 'in' ? WORDS_IN : WORDS).find(([id, w]) => has(id) && hit(w));
  out.learned = Boolean(last && has(last.cat)); out.known = Boolean(out.learned || byName || byWord); out.cat = out.learned ? last.cat : byName?.id || byWord?.[0] || (out.type === 'in' ? 'entrada' : 'outros');
  out.desc = desc ? cap(desc).slice(0, 80) : list.find((c) => c.id === out.cat)?.name || 'Lançamento';
  if (out.type === 'out') { out.pay ||= last?.pay || (out.n > 1 ? 'credito' : 'pix'); if (out.pay === 'credito') out.card ||= last?.card || lastCard || undefined; if (last && out.share === 'me' && shareOf(last) === 'half') { out.share = 'half'; out.who = last.who; } } else { out.n = 1; delete out.pay; delete out.card; }
  out.ok = out.value > 0; return out;
}
