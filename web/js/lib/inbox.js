// Caixa de entrada: lê uma frase, entende datas, horas, valores e decide onde guardar.
// Só regras, sem IA. O que a pessoa corrige vira peso por palavra e vale na próxima.
import { today as todayIso, addDays, iso, parts, weekday, isDate, cap, MONTHS, relDay, monday, daysInMonth } from './dates.js';
import { parseMoney, money } from './money.js';
import { wantCat } from './market.js';

export const norm = (s) => { let out = ''; for (const c of s) out += c.length > 1 ? '  ' : c.normalize('NFD')[0].toLowerCase(); return out; };
const MONTH = 'janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez';
const monthIndex = (m) => MONTHS.map(norm).findIndex((x) => x.slice(0, 3) === m.slice(0, 3)) + 1;
const DAYS = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };
const NUMBERS = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10 };
const num = (s) => NUMBERS[s] ?? Number(s);
const N = '(\\d{1,3}|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez)';

const nextDate = (y, m, d, now) => { let s = iso(y, m, d); if (s < now) s = iso(y + 1, m, d); return s; };
function nextDayOfMonth(day, now) {
  let [y, m] = parts(now);
  for (let i = 0; i < 13; i++) {
    if (day <= daysInMonth(y, m)) { const s = iso(y, m, day); if (s >= now) return s; }
    m += 1; if (m > 12) { m = 1; y += 1; }
  }
  return null;
}

const DATE_RULES = [
  [/\b(?:para |pra |ate )?depois de amanha\b/, (m, now) => addDays(now, 2)],
  [/\b(?:para |pra |ate )?amanha\b/, (m, now) => addDays(now, 1)],
  [/\b(?:para |pra |ate )?hoje\b/, (m, now) => now],
  [/\bontem\b/, (m, now) => addDays(now, -1)],
  [new RegExp(`\\b(?:no |em |ate |para |pra )?(?:o )?(?:dia )?(\\d{1,2})[º°]? de (${MONTH})\\b(?: de (20\\d\\d))?`), (m, now) => date(m[3] && +m[3], monthIndex(m[2]), +m[1], now)],
  [/\b(?:no |em |ate |para |pra )?(?:o )?(?:dia )?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b(?!\/)/, (m, now) => date(m[3] && (+m[3] < 100 ? 2000 + +m[3] : +m[3]), +m[2], +m[1], now)],
  [/\b(?:no |ate o |para o |pro |todo |ate )?dia (\d{1,2})\b(?! (?:de|das) \w+)/, (m, now) => (+m[1] >= 1 && +m[1] <= 31 ? nextDayOfMonth(+m[1], now) : null)],
  [new RegExp(`\\b(?:em|daqui a|daqui) ${N} (dia|dias|semana|semanas)\\b`), (m, now) => addDays(now, num(m[1]) * (m[2].startsWith('semana') ? 7 : 1))],
  [/\b(?:no |neste |nesse |este |esse )?(?:fim de semana|fds)\b/, (m, now) => (weekday(now) === 6 || weekday(now) === 0 ? now : addDays(now, 6 - weekday(now)))],
  [/\b(?:na )?semana que vem\b|\b(?:na )?proxima semana\b/, (m, now) => addDays(monday(now), 7)],
  [/\b(?:na |no |para |pra |ate |nesta |neste |nessa |nesse |essa |esse |esta |este |proxima |proximo |na proxima |no proximo )?(?<!\ba |\bda |\bsua |\bminha |\btoda |\btodo |\btodas as |\btodos os |\bas |\bos )(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:[- ]feira)?\b(?! (?:via|guerra|vez|lei|opcao|temporada|parte|edicao|geracao|chance|fase|parcela|serie|a sexta|a sabado|e \w+))(?: que vem)?/,
    (m, now) => { const d = (DAYS[m[1]] - weekday(now) + 7) % 7 || 7; return addDays(now, d); }],
];
const date = (y, m, d, now) => {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  if (y) { const s = iso(y, m, d); return isDate(s) && parts(s)[2] === d ? s : null; }
  const s = nextDate(parts(now)[0], m, d, now);
  return parts(s)[2] === d ? s : null;
};
const TIME_RULES = [
  [/\b(?:as |a partir das |das )?(\d{1,2})[:h](\d{2})\b(?: ?(?:hrs?|horas))?/, (m) => time(+m[1], +m[2])],
  [/\b(?:as|a partir das) (\d{1,2})(?: ?(?:hrs?|horas|h))?\b(?: da (manha|tarde|noite))?/, (m) => time(+m[1] + (/tarde|noite/.test(m[2] || '') && +m[1] < 12 ? 12 : 0), 0)],
  [/\b(\d{1,2}) ?(?:h|hrs)\b(?! de\b)/, (m) => time(+m[1], 0)],
  [/\b(?:ao |a )?meio[- ]dia\b/, () => '12:00'],
];
const time = (h, m) => (h < 24 && m < 60 ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}` : null);
const MONEY_RULES = [
  /\b(?:de |por |custa |valor de )?r\$ ?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?: ?(mil))?/,
  /\b(?:de |por |custa )?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?: ?(mil))? ?(?:reais|real|conto|contos|pila)\b/,
  /\b(?:de |por |custa )?(\d{1,3}(?:\.\d{3})*,\d{2})\b/,
];

export function parse(text, now = todayIso()) {
  let raw = text.replace(/\s+/g, ' ').trim();
  let low = norm(raw);
  const cut = (index, length) => { raw = `${raw.slice(0, index)} ${raw.slice(index + length)}`; low = `${low.slice(0, index)} ${low.slice(index + length)}`; };
  const out = { text: raw, full: low };
  for (const rule of MONEY_RULES) {
    const m = low.match(rule);
    if (m) { out.value = parseMoney(m[1]) * (m[2] ? 1000 : 1); cut(m.index, m[0].length); break; }
  }
  for (const [rule, fn] of TIME_RULES) {
    const m = low.match(rule); const t = m && fn(m);
    if (t) { out.time = t; cut(m.index, m[0].length); break; }
  }
  for (const [rule, fn] of DATE_RULES) {
    const m = low.match(rule); const d = m && fn(m, now);
    if (d) { out.date = d; out.monthDay = /\bdia \d/.test(m[0]) ? Number(d.slice(8)) : null; cut(m.index, m[0].length); break; }
  }
  // "dentista ter 16h": o dia abreviado só vale quando a frase também tem hora.
  if (!out.date && out.time) {
    const m = low.match(/\b(?:na |no |proxima |proximo )?(seg|ter|qua|qui|sex|sab|dom)\b(?! (?:que|de|um|uma)\b)/);
    if (m && !/Dom [A-ZÀ-Ý]/.test(raw)) { const d = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'].indexOf(m[1]); out.date = addDays(now, (d - weekday(now) + 7) % 7 || 7); cut(m.index, m[0].length); }
  }
  const y = low.match(/\b(?:em |ate (?:o fim de )?|para |pra )?(20[2-9]\d)\b/);
  if (y) { out.year = +y[1]; cut(y.index, y[0].length); }
  else {
    const rel = low.match(/\b(?:no |ate o fim do |para o |pro )?(ano que vem|proximo ano)\b|\b(?:ainda |ate o fim d)?(este ano|esse ano|neste ano)\b/);
    if (rel) { out.year = parts(now)[0] + (rel[1] ? 1 : 0); cut(rel.index, rel[0].length); }
  }
  const min = low.match(/\b(\d{1,3}) ?(?:min|minutos)\b/);
  if (min) out.minutes = +min[1];
  out.title = raw.replace(/\s+/g, ' ').replace(/\s+([,.;:?])/g, '$1').replace(/^[\s,.;:–-]+|[\s,;:–-]+$/g, '').trim();
  out.low = norm(out.title);
  return out;
}

// ---- Destinos ----
// kind: tipo gravado. route: tela onde aparece.
export const DESTS = {
  note: { label: 'Anotações', route: 'notas' },
  event: { label: 'Calendário', route: 'calendario' },
  birthday: { label: 'Aniversários', route: 'calendario/aniversarios' },
  enem: { label: 'ENEM', route: 'enem' },
  fun: { label: 'Por diversão', route: 'diversao' },
  lang: { label: 'Idiomas', route: 'idiomas' },
  doubt: { label: 'Dúvidas', route: 'duvidas' },
  habit: { label: 'Hábitos', route: 'habitos' },
  chore: { label: 'Casa, rotina', route: 'casa/rotina' },
  shop: { label: 'Mercado', route: 'treino/mercado' },
  out: { label: 'Finanças, gasto', route: 'financas' },
  in: { label: 'Finanças, entrada', route: 'financas' },
  bill: { label: 'Finanças, conta fixa', route: 'financas' },
  book: { label: 'Livros', route: 'livros' },
  film: { label: 'Filmes', route: 'filmes' },
  series: { label: 'Séries', route: 'filmes' },
  recipe: { label: 'Receitas', route: 'treino/receitas' },
  run: { label: 'Corridas', route: 'treino' },
  trip: { label: 'Viagens', route: 'viagens' },
  outing: { label: 'Rolês', route: 'viagens/roles' },
  care: { label: 'Autocuidado', route: 'cuidado' },
  skin: { label: 'Skin care', route: 'skincare/produtos' },
  wish: { label: 'Quero comprar', route: 'wishlist' },
  first: { label: '52 primeiras vezes', route: 'primeiras/ideias' },
  goal: { label: 'Metas', route: 'metas' },
};
export const DEFAULT_CATS = [
  { id: 'pessoas', name: 'Pessoas para responder', color: 1 },
  { id: 'estudos', name: 'Estudos', color: 0 },
  { id: 'casa', name: 'Casa', color: 5 },
  { id: 'financas', name: 'Finanças', color: 2 },
  { id: 'saude', name: 'Saúde', color: 3 },
  { id: 'cnh', name: 'CNH', color: 7 },
  { id: 'pessoal', name: 'Pessoal', color: 4 },
];
export function destInfo(dest, cats = DEFAULT_CATS) {
  if (dest?.startsWith('task:')) { const cat = cats.find((c) => c.id === dest.slice(5)); return { label: `Tarefas, ${cat?.name || 'Pessoal'}`, route: 'tarefas' }; }
  return DESTS[dest] || { label: 'Para decidir', route: 'entrada' };
}

const GROCERY = 'arroz|feijao|leite|ovos?|pao|paes|cafe|acucar|sal|oleo|azeite|manteiga|margarina|queijo|presunto|frango|carne|peixe|linguica|macarrao|massa|molho|farinha|fuba|aveia|granola|iogurte|frutas?|banana|maca|laranja|limao|limoes|tomates?|cebola|alho|batata|cenoura|alface|verduras?|legumes|sabao|sabonete|detergente|amaciante|agua sanitaria|desinfetante|esponja|papel higienico|papel toalha|guardanapo|shampoo|xampu|condicionador|pasta de dente|creme dental|escova de dente|desodorante|absorvente|racao|areia do gato|pilhas?|lampada|saco de lixo|sacos de lixo|agua|suco|refrigerante|cerveja|biscoito|bolacha|chocolate|tempero|mercado|gas';
const STUFF = 'fone|celular|notebook|computador|monitor|teclado|mouse|tablet|tenis|sapato|bota|sandalia|camisa|camiseta|calca|vestido|saia|casaco|jaqueta|bolsa|mochila|relogio|oculos|perfume|maquiagem|batom|cadeira|mesa|luminaria|quadro|planta|vaso|camera|kindle|videogame|console|jogo|bicicleta|mala|anel|colar|brinco';
const ENEM = 'matematica|porcentagem|razao e proporcao|regra de tres|funcao|funcoes|logaritmo|geometria|trigonometria|probabilidade|estatistica|combinatoria|biologia|ecologia|genetica|citologia|evolucao|fisiologia|botanica|quimica|estequiometria|organica|termoquimica|eletroquimica|fisica|cinematica|dinamica|leis de newton|termodinamica|ondulatoria|optica|eletricidade|eletromagnetismo|historia do brasil|historia geral|brasil colonia|era vargas|ditadura militar|geografia|geopolitica|urbanizacao|filosofia|sociologia|literatura|modernismo|gramatica|interpretacao de texto|figuras de linguagem|redacao';
const LANGS = 'ingles|espanhol|frances|italiano|alemao|japones|coreano|mandarim|chines|russo|arabe|libras|latim|grego|esperanto|holandes|sueco|turco|hebraico';
export const LANG_NAMES = Object.fromEntries('Inglês|Espanhol|Francês|Italiano|Alemão|Japonês|Coreano|Mandarim|Chinês|Russo|Árabe|Libras|Latim|Grego|Esperanto|Holandês|Sueco|Turco|Hebraico'.split('|').map((n) => [norm(n), n]));
const MONTHLY = 'aluguel|condominio|internet|luz|energia|agua|gas encanado|iptu|netflix|spotify|academia|plano de saude|mensalidade|faculdade|celular|telefone|streaming|assinatura|seguro';
const R = (s) => new RegExp(`\\b(?:${s})\\b`);

const RULES = [
  ['note', /^(anotar|anota|anotacao|anotacoes)\b/, 12],
  ['birthday', R('aniversario|niver|aniver'), 9],
  ['doubt', /\?\s*$/, 7], ['doubt', /^(duvida|por que|porque|o que|qual|quais|quando|quem|sera que|como (?!foi)|pra que|para que)\b/, 6],
  ['out', R('gastei|paguei|comprei|gasto|gastos|torrei'), 5],
  ['in', R('recebi|ganhei|entrou|caiu|salario|vendi|me pagaram|me pagou|reembolso'), 5],
  ['bill', R('conta de|boleto|fatura|vence|vencimento'), 5], ['bill', R('pagar'), 2], ['task:financas', R('pagar|banco|cartao|imposto|declarar|nota fiscal|pix|transferir'), 3.5],
  ['shop', R('lista de compras|mercado|feira|acabou|falta|faltando|supermercado|farmacia'), 4], ['shop', R('comprar|compras'), 3],
  ['wish', R('quero comprar|queria comprar|quero ter|queria ter|wishlist|lista de desejos|desejo|sonho de consumo|quero um|quero uma|queria um|queria uma'), 7.5],
  ['book', R('livro|leitura|lendo|terminei de ler'), 6], ['book', /^(ler|reler)\b/, 6],
  ['film', R('filme|cinema'), 6], ['film', R('assistir|ver o filme'), 3.5],
  ['series', R('serie|temporada|episodio|episodios|anime|dorama|novela|minisserie'), 6.5], ['series', R('maratonar'), 5],
  ['recipe', R('receita|receitas'), 7], ['recipe', /^(cozinhar|fazer (bolo|torta|sopa|risoto|lasanha|pao|pudim|macarrao))\b/, 5],
  ['run', /\b(corri|corrida|caminhei|caminhada)\b.*\b\d+(?:[.,]\d+)? ?km\b/, 9],
  ['trip', R('viagem|viajar|mochilao|passagem|passagens|hospedagem|intercambio'), 7], ['trip', /^(conhecer|visitar) (a |o |as |os )?[a-z]/, 3.5],
  ['outing', R('role|restaurante|cafeteria|barzinho|bar|parque|museu|show|exposicao|passeio|balada|padaria|sorveteria|doceria|feirinha|teatro|praia|trilha'), 4],
  ['task:cnh', R('cnh|detran|autoescola|habilitacao|baliza|aula pratica|aulas praticas|psicotecnico|prova teorica|prova pratica|renach|cnh do brasil'), 8],
  ['care', R('unha|unhas|manicure|pedicure|sobrancelha|depilacao|limpeza de pele|cortar o cabelo|cortar cabelo|hidratar o cabelo|pintar o cabelo'), 6.5],
  ['skin', R('serum|protetor solar|filtro solar|hidratante facial|sabonete facial|agua micelar|acido hialuronico|retinol|niacinamida|esfoliante facial|skin care|skincare'), 11],
  ['first', R('primeira vez|nunca fiz|nunca fui|nunca comi|experimentar|pela primeira'), 7.5],
  ['enem', R('enem|vestibular'), 7], ['enem', R(ENEM), 4], ['enem', R('estudar|revisar|resumo de|exercicios de'), 1.5],
  ['task:estudos', R('prova|trabalho da|apostila|caderno|matricula|inscricao|simulado|estudar|revisar'), 2],
  ['fun', R('pesquisar|aprender sobre|curiosidade|estudar sobre|saber mais|ler sobre|entender|documentario|videos? sobre|investigar'), 6.5], ['fun', R('estudar'), 3.6], ['fun', /^aprender\b/, 4],
  ['lang', R(LANGS), 5.5], ['lang', R('idioma|vocabulario|duolingo|anki'), 5],
  ['habit', R('todo dia|todos os dias|diariamente|toda manha|toda noite|habito'), 8], ['habit', /\b(\d|uma|duas|tres|quatro|cinco) (x|vez|vezes) (por|na) semana\b/, 8],
  ['goal', R('meta|metas|objetivo'), 8], ['goal', /\b(ler|assistir|correr|juntar|guardar|economizar|emagrecer|visitar|conhecer|aprender|fazer) \d+/, 1.5],
  ['chore', /\b(a cada|toda semana|todo mes|toda (segunda|terca|quarta|quinta|sexta)|todo (sabado|domingo))\b/, 5],
  ['task:casa', R('limpar|lavar|varrer|passar pano|faxina|arrumar|organizar|consertar|trocar|tirar o lixo|regar|louca|roupa|quintal|cozinha|banheiro|quarto|encanador|eletricista|geladeira|chuveiro|torneira|pintar|casa|moveis|diarista'), 4.5],
  ['task:pessoas', /^(responder|ligar|mandar mensagem|falar com|retornar|chamar|avisar|perguntar (para|pra|ao|a)|agradecer|convidar|parabenizar)\b/, 7],
  ['task:saude', R('consulta|dentista|medico|medica|exame|exames|vacina|remedio|terapia|psicologo|psicologa|oftalmo|dermato|ginecologista|nutricionista|farmacia|posto de saude'), 4.5],
  ['event', R('reuniao|consulta|encontro|jantar|almoco|festa|show|prova|entrevista|casamento|formatura|compromisso|evento|aula|churrasco|dentista|exame|batizado|cafe com|cinema|teatro'), 2],
  ['task:pessoal', /^(devolver|entregar|emprestar|buscar|levar|cancelar|renovar)\b/, 6.5], ['task:estudos', /^(escrever|fazer|entregar) (a |uma )?(redacao|prova|trabalho)\b/, 9],
  ['task:pessoal', /^(\S+(ar|er|ir|or))\b/, 2.4], ['task:pessoal', R('lembrar|nao esquecer|preciso|tenho que|resolver|renovar|agendar|marcar|enviar|imprimir|buscar|levar|devolver'), 3.2],
];
const STOP = new Set('a o as os um uma uns umas de da do das dos em na no nas nos para pra pro por com sem e ou que se ao aos eu meu minha meus minhas quero queria preciso tenho ter ser fazer mais muito hoje amanha dia'.split(' '));
export const words = (low) => [...new Set(low.split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w)))];

export function classify(text, { now = todayIso(), learned = {}, cats = DEFAULT_CATS, topics = [] } = {}) {
  const p = parse(text, now);
  const score = {};
  const plus = (dest, n) => { score[dest] = (score[dest] || 0) + n; };
  if (!p.text) return { parsed: p, ranking: [], best: null, sure: false };
  for (const [dest, rule, weight] of RULES) if (rule.test(p.full)) plus(dest, weight);
  const has = (s) => R(s).test(p.full);

  if (p.value) {
    if (score.in) plus('in', 4); else plus('out', score.out ? 7 : /^comprar\b/.test(p.full) ? 0.5 : 3.5);
    if (score.wish) plus('wish', 3);
    if (score.bill) plus('bill', 2);
    if (score.goal || /\b(juntar|guardar|economizar)\b/.test(p.full)) plus('goal', 6);
    if (has('comprar') && !score.wish) plus('wish', 4);
  }
  if (has('pagar') && has(MONTHLY)) plus('bill', 4.5); else if (has('pagar') && p.value) plus('task:financas', 2);
  if (score.bill && has('todo mes|todo dia \\d+|mensal|por mes')) plus('bill', 5);
  if (has('comprar|compras|acabou|falta|faltando|mercado')) { if (has(GROCERY)) plus('shop', 5); if (has(STUFF)) plus('wish', 5); if (has('livro|livros')) plus('wish', 5); }
  if (p.date && p.time) { plus('event', 6); if (score['task:saude']) plus('event', 2); if (score.care) plus('event', 4); }
  else if (p.date || p.time) { if (score.event) plus('event', 5); }
  if (/^(?:ver|rever|assistir) (?:o |a |os |as )?[A-ZÀ-Ý]/i.test(p.text) && /^\S+ (?:o |a |os |as )?[A-ZÀ-Ý]/.test(p.text)) plus('film', 4);
  if (p.year) { plus('goal', 5.5); if (/\b(ler|assistir|correr|juntar|guardar|conhecer|visitar|viajar|aprender|fazer|tirar|passar|ser|ter|comecar|terminar)\b/.test(p.full)) plus('goal', 3); }
  if (/\b\d+ (livros|filmes|series|km|paises|cidades)\b/.test(p.full) && !score.run) plus('goal', 5);
  if (score.chore && score['task:casa']) plus('chore', 4); else if (score.chore && !score['task:casa']) score.chore -= 3;
  if (score.lang && /=/.test(p.text)) plus('lang', 6);
  if (score.lang && score.enem) score.enem -= 1.5;
  if (score.lang && score.habit) plus('habit', 3);
  if (p.minutes && score.lang) plus('lang', 2);
  if (p.date && !p.time && (score.enem || score.fun || score.lang)) plus('task:estudos', 5.5);
  if (p.date && !p.time && (has('ler') || score.film)) plus('task:pessoal', 1);
  const known = topics.find((t) => { const n = norm(t.title); return n.length > 3 && p.low.replace(/^(estudar|revisar|ver|rever|comecar) /, '') === n; });
  if (known) plus('enem', 6);

  // O que a pessoa já corrigiu
  const phrase = learned.phrases?.[p.low];
  if (phrase) plus(phrase, 14);
  for (const w of words(p.low)) for (const [dest, n] of Object.entries(learned.words?.[w] || {})) plus(dest, n);

  const valid = (d) => (d.startsWith('task:') ? cats.some((c) => c.id === d.slice(5)) : DESTS[d]);
  const ranking = Object.entries(score).filter(([d, n]) => n > 0 && valid(d)).sort((a, b) => b[1] - a[1]).map(([dest, n]) => ({ dest, score: n }));
  const [first, second] = ranking;
  const sure = Boolean(first && (first.score >= 3 || (first.dest === 'task:pessoal' && first.score >= 2)) && (!second || first.score - second.score >= 0.4));
  return { parsed: p, ranking, best: first?.dest || null, sure, known: known || null };
}

// Uma correção soma no lugar certo e tira do errado.
export function learn(learned, text, right, wrong, now = todayIso()) {
  const p = parse(text, now);
  const next = { phrases: { ...(learned?.phrases || {}) }, words: { ...(learned?.words || {}) } };
  delete next.phrases[p.low];
  next.phrases[p.low] = right;
  const keys = Object.keys(next.phrases);
  if (keys.length > 400) delete next.phrases[keys[0]];
  for (const w of words(p.low)) {
    const row = { ...(next.words[w] || {}) };
    row[right] = Math.min(9, (row[right] || 0) + 3.5);
    if (wrong && wrong !== right) row[wrong] = Math.max(-7, (row[wrong] || 0) - 2.5);
    next.words[w] = row;
  }
  return next;
}

const strip = (title, rule) => cap(title.replace(rule, '').replace(/\s+/g, ' ').replace(/^[\s,.;:–-]+|[\s,.;:–-]+$/g, '').trim() || title);
// \b não reconhece letra com acento, então os limites são escritos à mão.
const lead = (list) => new RegExp(`^(?:${list})(?=\\s|:|$)[\\s:]*(?:(?:o|a|os|as|um|uma|de|do|da|d[oa]s)\\s+)?`, 'i');

// Transforma a frase nos itens que serão gravados: [{ kind, data }]. `ctx` traz o que já existe.
export function build(dest, p, ctx = {}) {
  const now = ctx.now || todayIso();
  const { date: due, time: at } = p;
  let { value } = p;
  if (value == null && ['out', 'in', 'bill'].includes(dest)) {
    // "conta de luz 120": sem R$, o número solto é o valor.
    const m = p.title.match(/(?:^|\s)(\d{1,6}(?:[.,]\d{1,2})?)(?=\s|$)/);
    if (m) { value = parseMoney(m[1]); p = { ...p, title: p.title.replace(m[0], ' ').replace(/\s+/g, ' ').trim() || p.title }; }
  }
  const title = cap(p.title || p.text);
  if (dest.startsWith('task:')) return [{ kind: 'task', data: { title, cat: dest.slice(5), due, time: at, value } }];
  switch (dest) {
    case 'event': return [{ kind: 'event', data: { title, date: due || now, time: at, end: at && endTime(at), type: eventType(p.full), repeat: 'none' } }];
    case 'birthday': {
      const name = strip(p.title, /(anivers[áa]rio|niver|aniver)\s*(d[aeo]s?\s+)?(minha\s+|meu\s+)?/i);
      const [, m, d] = parts(due || now);
      return [{ kind: 'birthday', data: { name, day: d, month: m } }];
    }
    case 'enem': return [{ kind: 'subject', data: { title: strip(p.title, lead('estudar|revisar|rever|ver|enem|assunto')), area: enemArea(p.full), status: 'none', prio: 'main' } }];
    case 'fun': return [{ kind: 'topic', data: { title: strip(p.title, lead('pesquisar sobre|pesquisar|aprender sobre|estudar sobre|estudar|saber mais sobre|ler sobre|entender|investigar|curiosidade')), status: 'want' } }];
    case 'lang': {
      const key = (p.full.match(R(LANGS)) || [])[0];
      const found = (ctx.langs || []).find((l) => norm(l.name) === key) || (!key && ctx.langs?.[0]);
      const langId = found?.id || ctx.newId?.() || 'lang';
      const out = found ? [] : [{ kind: 'lang', id: langId, data: { name: LANG_NAMES[key] || 'Meu idioma', level: 'A1', goal: 60 } }];
      const pair = p.title.replace(/^[^=:]*:\s*/, '').split('=');
      if (pair.length === 2 && pair[0].trim() && pair[1].trim()) out.push({ kind: 'word', data: { lang: langId, front: pair[0].replace(new RegExp(`^(palavra\\s+)?(em\\s+)?${LANG_NAMES[key] || '\\0'}\\s+`, 'i'), '').trim(), back: pair[1].trim(), box: 0, next: now } });
      else if (p.minutes && /\b(estudei|pratiquei|li|ouvi|escrevi|fiz)\b/.test(p.full)) out.push({ kind: 'langlog', data: { lang: langId, date: due || now, min: p.minutes, skill: /\bouvi|podcast|musica/.test(p.full) ? 'ouvir' : /\bli\b|livro/.test(p.full) ? 'ler' : /\bescrevi/.test(p.full) ? 'escrever' : /conversa|falei/.test(p.full) ? 'falar' : 'geral' } });
      else if (!lead('estudar|praticar').test(p.title) || p.low.split(' ').length > 2 || found) out.push({ kind: 'task', data: { title, cat: ctx.cats?.some((c) => c.id === 'estudos') ? 'estudos' : 'pessoal', lang: langId, due, time: at } });
      return out;
    }
    case 'note': return [{ kind: 'note', data: { body: cap(strip(p.text, /^(anotar|anota|anota[çc][ãa]o|anota[çc][õo]es)\s*(que |de |sobre )?:?\s*/i)), ed: Date.now() } }];
    case 'doubt': return [{ kind: 'doubt', data: { title: cap(p.text).replace(/^D[úu]vida:?\s*/i, '') } }];
    case 'habit': {
      const times = p.full.match(/\b(\d|uma|duas|tres|quatro|cinco) (?:x|vez|vezes) (?:por|na) semana\b/);
      return [{ kind: 'habit', data: { name: strip(p.title, /(,?\s*(todos os dias|todo dia|diariamente|toda manhã|toda noite|h[áa]bito( de)?:?|(\d|uma|duas|tr[êe]s|quatro|cinco) (x|vez|vezes) (por|na) semana))/gi), goal: times ? num(times[1]) : 7 } }];
    }
    case 'chore': {
      const m = p.full.match(new RegExp(`a cada ${N} (dia|semana|mes)`));
      const every = m ? num(m[1]) * (m[2] === 'dia' ? 1 : m[2] === 'semana' ? 7 : 30) : /\btodo mes\b/.test(p.full) ? 30 : 7;
      return [{ kind: 'chore', data: { title: strip(p.title, /,?\s*(a cada [\wêç]+ (dias?|semanas?|m[êe]s(es)?)|toda semana|todo m[êe]s|toda (segunda|terça|quarta|quinta|sexta)|todo (s[áa]bado|domingo))/gi), every } }];
    }
    case 'shop': {
      const list = strip(p.title, /^(comprar|compras:?|lista de compras:?|mercado:?|acabou|acabaram|falta(ndo|m)?|preciso de)\s+(o |a |os |as )?/i);
      return list.split(/\s*,\s*|\s+e\s+/).map((s) => s.trim()).filter(Boolean).map((s) => ({ kind: 'shop', data: { title: cap(s) } }));
    }
    case 'out': case 'in': return [{ kind: 'tx', data: { type: dest, desc: /^(ganhei|recebi|entrou|caiu|gastei|paguei|gasto)$/i.test(p.title) ? (dest === 'in' ? 'Entrada' : 'Gasto') : strip(p.title, dest === 'out' ? /^(gastei|paguei|comprei|gasto|gastos)\s+(com |em |no |na |nos |nas |um |uma |o |a )?/i : /^(recebi|ganhei|entrou|caiu|vendi)\s+(d[eo] |da |o |a |um |uma )?/i), value: value || 0, date: due && due <= now ? due : now, cat: dest === 'out' ? spendCat(p.full) : 'entrada', pay: /\bcredito\b/.test(p.full) ? 'credito' : /\bdebito\b/.test(p.full) ? 'debito' : /\bdinheiro\b/.test(p.full) ? 'dinheiro' : 'pix' } }];
    case 'bill': return [{ kind: 'bill', data: { desc: strip(p.title, /^(pagar|conta de|conta da|boleto d[aeo]|fatura d[aeo]|vence|vencimento)\s+(o |a |do |da )?/i).replace(/\s*(todo m[êe]s|mensal(mente)?|por m[êe]s)\s*/i, '').trim(), day: due ? Number(due.slice(8)) : 10, value: value || 0, cat: spendCat(p.full), from: (due || now).slice(0, 7) } }];
    case 'book': return [{ kind: 'book', data: { title: strip(p.title, lead('começar a ler|terminar de ler|quero ler|reler|ler|livro|leitura')), status: /\blendo\b/.test(p.full) ? 'reading' : 'want' } }];
    case 'film': case 'series': return [{ kind: 'watch', data: { title: strip(p.title, lead('quero assistir|quero ver|assistir|maratonar|ver')).replace(/^(o |a )?(filme|s[ée]rie|anime|dorama|novela):?\s+/i, '').replace(/^./, (c) => c.toUpperCase()), type: dest, status: 'want' } }];
    case 'recipe': return [{ kind: 'recipe', data: { title: strip(p.title, /^((nova )?receitas?( nova)?( d[eoa])?:?|cozinhar|fazer)\s+/i), cat: 'almoco', min: p.minutes } }];
    case 'run': { const km = p.full.match(/(\d+(?:[.,]\d+)?) ?km/); return [{ kind: 'run', data: { date: due && due <= now ? due : now, km: Number(km?.[1].replace(',', '.') || 1), sec: p.minutes ? p.minutes * 60 : undefined } }]; }
    case 'trip': return [{ kind: 'trip', data: { title: strip(p.title, /^(viagem|viajar|mochil[ãa]o|conhecer|visitar)\s+(para |pra |pro |a |o |as |os )?/i), start: due, budget: value } }];
    case 'outing': return [{ kind: 'outing', data: { title: strip(p.title, /^((?:quero |queria )?ir (n[oa]s?|a[os]?|em|para o|para a)|conhecer (o|a)?|visitar (o|a)?|rol[êe]:?)\s+/i), status: 'want', cat: outingCat(p.full), date: due } }];
    case 'care': return [{ kind: 'care', data: { title: strip(p.title, /^(fazer|marcar|agendar|ir na|ir no)\s+(o |a |os |as )?/i), every: /unha|manicure|pedicure/.test(p.full) ? 15 : /cabelo/.test(p.full) ? 60 : 30, next: due, time: at, color: /unha|manicure/.test(p.full) ? 1 : /cabelo/.test(p.full) ? 5 : 4 } }];
    case 'skin': return [{ kind: 'product', data: { name: strip(p.title, /^((quero |queria )?comprar|usar|comecar a usar)\s+(um |uma |o |a )?/i), step: skinStep(p.full), status: /\bcomprar|\bquero|\bqueria/.test(p.full) ? 'want' : 'using', slots: /protetor|filtro solar/.test(p.full) ? ['am'] : ['am', 'pm'], price: value } }];
    case 'wish': return [{ kind: 'wish', data: { title: strip(p.title, /^((eu )?(quero|queria)( comprar| ter)?|comprar|wishlist:?|desejo:?)\s+(um |uma |o |a )?/i), price: value, cat: wantCat(p.title), link: (p.text.match(/https?:\/\/\S+/) || [])[0] } }];
    case 'first': return [{ kind: 'first', data: { title: strip(p.title, /^(primeira vez:?|pela primeira vez|nunca (fiz|fui|comi):?)\s+/i).replace(/\s*pela primeira vez\s*/i, ''), cat: firstCat(p.full), cost: value || 0, hours: 2 } }];
    case 'goal': {
      const m = p.low.match(/\b(\d+(?:[.,]\d+)?) ([a-z]+)/);
      const words2 = p.title.match(/\b\d+(?:[.,]\d+)?\s+(\S+)/);
      const target = value ? value / 100 : m ? Number(m[1].replace(',', '.')) : undefined;
      const auto = /\blivros\b/.test(p.low) ? 'books' : /\bfilmes\b/.test(p.low) ? 'watch' : undefined;
      return [{ kind: 'goal', data: { title: strip(p.title, /^(meta|objetivo):?\s+/i) + (value ? ` ${money(value)}` : ''), year: p.year || Number(now.slice(0, 4)) + (now.slice(5, 7) === '12' ? 1 : 0), area: goalArea(p.full), target, unit: value ? 'reais' : words2?.[1], current: 0, auto } }];
    }
    default: return [];
  }
}
const endTime = (t) => { const [h, m] = t.split(':').map(Number); return h >= 23 ? '23:59' : `${String(h + 1).padStart(2, '0')}:${String(m).padStart(2, '0')}`; };
const pick = (list, fallback) => (low) => (list.find(([, rule]) => R(rule).test(low)) || [fallback])[0];
export const skinStep = pick([['limpeza', 'sabonete|agua micelar|limpeza'], ['esfoliante', 'esfoliante'], ['tonico', 'tonico'], ['hidratante', 'hidratante|creme'], ['protetor', 'protetor|filtro solar']], 'serum');
export const eventType = pick([['prova', 'prova|simulado|vestibular|enem'], ['saude', 'consulta|dentista|medico|medica|exame|vacina|terapia'], ['festa', 'festa|show|churrasco|balada|casamento|formatura|jantar|almoco|cinema'], ['estudo', 'aula|estudar|curso|revisar|revisao'], ['casa', 'faxina|encanador|eletricista|entrega|diarista']], 'evento');
const enemArea = pick([['mat', 'matematica|porcentagem|razao|regra de tres|funcao|funcoes|logaritmo|geometria|trigonometria|probabilidade|estatistica|combinatoria'], ['nat', 'biologia|ecologia|genetica|citologia|evolucao|fisiologia|botanica|quimica|estequiometria|organica|termoquimica|eletroquimica|fisica|cinematica|dinamica|newton|termodinamica|ondulatoria|optica|eletricidade|eletromagnetismo'], ['hum', 'historia|geografia|geopolitica|urbanizacao|filosofia|sociologia|brasil|ditadura|vargas|guerra'], ['red', 'redacao']], 'ling');
const spendCat = (low, fallback = 'outros') => pick([['mercado', 'mercado|supermercado|feira|hortifruti|acougue'], ['alimentacao', 'almoco|jantar|lanche|ifood|restaurante|pizza|cafe|padaria|comida|hamburguer|acai'], ['transporte', 'uber|99|onibus|metro|gasolina|combustivel|estacionamento|pedagio|passagem|taxi|oficina'], ['moradia', 'aluguel|condominio|luz|energia|agua|internet|gas|iptu'], ['saude', 'farmacia|remedio|consulta|dentista|exame|plano de saude|academia'], ['educacao', 'curso|livro|livros|apostila|material|faculdade|escola|inscricao'], ['lazer', 'cinema|show|bar|jogo|netflix|spotify|viagem|festa|passeio|streaming']], fallback)(low);
const outingCat = pick([['comer', 'restaurante|cafeteria|cafe|padaria|sorveteria|doceria|pizzaria|hamburgueria'], ['noite', 'bar|barzinho|balada|show|festa'], ['cultura', 'museu|exposicao|teatro|cinema|biblioteca|livraria'], ['natureza', 'parque|praia|trilha|cachoeira|serra|jardim']], 'passeio');
const firstCat = pick([['comida', 'comer|comida|cozinhar|provar|restaurante|receita|beber|vinho|sushi'], ['aprender', 'aprender|aula|curso|oficina|tocar|desenhar|pintar|foto'], ['movimento', 'danca|dancar|remo|correr|trilha|escalada|patins|surf|yoga|nadar|pedalar'], ['cultura', 'museu|teatro|show|exposicao|opera|cinema|livro|concerto']], 'passeio');
const goalArea = pick([['leitura', 'ler|livro|livros'], ['idiomas', LANGS + '|idioma|fluente'], ['estudos', 'enem|estudar|passar|curso|faculdade|nota|redacao'], ['saude', 'correr|treinar|academia|dormir|saude|emagrecer|km|maratona'], ['viagens', 'viajar|viagem|conhecer|pais|paises|intercambio|visitar'], ['financas', 'juntar|guardar|economizar|reserva|investir|divida|reais'], ['casa', 'casa|quarto|reforma|mudar'], ['cnh', 'cnh|carteira|dirigir']], 'pessoal');

// Texto curto do que foi entendido, para mostrar antes de salvar.
export function details(p, dest) {
  const out = [];
  if (p.date && !(dest === 'goal')) out.push(relDay(p.date, todayIso()));
  if (p.time) out.push(p.time);
  if (p.value) out.push(money(p.value));
  if (p.year && dest === 'goal') out.push(String(p.year));
  return out;
}
