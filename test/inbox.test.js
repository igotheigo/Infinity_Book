import test from 'node:test';
import assert from 'node:assert/strict';
import { classify, parse, build, learn } from '../web/js/lib/inbox.js';
import { parseMoney, txInMonth, money } from '../web/js/lib/money.js';
import { holidays, monthDiff, weekOfYear, countdown, fmtLong } from '../web/js/lib/dates.js';

const now = '2026-12-27'; // domingo
const go = (text, opt) => { const c = classify(text, { now, ...opt }); return { ...c, items: c.best ? build(c.best, c.parsed, { now }) : [] }; };

const CASES = [
  ['pagar internet dia 5 R$ 100', 'bill', { desc: 'Internet', day: 5, value: 10000 }],
  ['pagar aluguel todo dia 10', 'bill', { desc: 'Aluguel', day: 10 }],
  ['gastei 45,90 no mercado', 'out', { desc: 'Mercado', value: 4590, cat: 'mercado', date: now }],
  ['paguei 32 reais no uber ontem', 'out', { desc: 'Uber', value: 3200, cat: 'transporte', date: '2026-12-26' }],
  ['almoço 28 reais', 'out', { desc: 'Almoço', value: 2800, cat: 'alimentacao' }],
  ['recebi 1.500 reais da Ana', 'in', { value: 150000 }],
  ['salário R$ 2.600,00', 'in', { value: 260000 }],
  ['comprar arroz, feijão e leite', 'shop', { title: 'Arroz' }],
  ['acabou o café', 'shop', { title: 'Café' }],
  ['quero comprar um fone bluetooth 250 reais', 'wish', { title: 'Fone bluetooth', price: 25000 }],
  ['comprar mochila nova', 'wish', { title: 'Mochila nova' }],
  ['ler Dom Casmurro', 'book', { title: 'Dom Casmurro', status: 'want' }],
  ['ler 20 livros em 2027', 'goal', { title: 'Ler 20 livros', year: 2027, target: 20, auto: 'books', area: 'leitura' }],
  ['juntar R$ 5.000 em 2027', 'goal', { year: 2027, target: 5000, area: 'financas' }],
  ['ser fluente em inglês ano que vem', 'goal', { year: 2027, area: 'idiomas' }],
  ['assistir o filme Ainda Estou Aqui', 'film', { title: 'Ainda Estou Aqui', type: 'film' }],
  ['série The Pitt', 'series', { title: 'The Pitt', type: 'series' }],
  ['aniversário da avó 28/12', 'birthday', { name: 'Avó', day: 28, month: 12 }],
  ['niver do João dia 3 de março', 'birthday', { name: 'João', day: 3, month: 3 }],
  ['dentista terça às 14h', 'event', { title: 'Dentista', date: '2026-12-29', time: '14:00', type: 'saude' }],
  ['jantar com as amigas sábado às 19:30', 'event', { date: '2027-01-02', time: '19:30', type: 'festa' }],
  ['reunião amanhã 9h30', 'event', { title: 'Reunião', date: '2026-12-28', time: '09:30' }],
  ['estudar ecologia', 'enem', { title: 'Ecologia', area: 'nat' }],
  ['revisar função do segundo grau', 'enem', { area: 'mat' }],
  ['estudar ecologia amanhã', 'task:estudos', { title: 'Estudar ecologia', due: '2026-12-28' }],
  ['pesquisar sobre buracos negros', 'fun', { title: 'Buracos negros' }],
  ['por que o céu é azul?', 'doubt', { title: 'Por que o céu é azul?' }],
  ['inglês: apple = maçã', 'lang', {}],
  ['estudei espanhol 30 min', 'lang', {}],
  ['beber água todo dia', 'habit', { name: 'Beber água', goal: 7 }],
  ['treinar 3 vezes por semana', 'habit', { name: 'Treinar', goal: 3 }],
  ['trocar roupa de cama a cada 15 dias', 'chore', { title: 'Trocar roupa de cama', every: 15 }],
  ['lavar a louça', 'task:casa', { title: 'Lavar a louça' }],
  ['responder a professora', 'task:pessoas', {}],
  ['ligar para a Ana amanhã', 'task:pessoas', { title: 'Ligar para a Ana', due: '2026-12-28' }],
  ['receita de panqueca de banana', 'recipe', { title: 'Panqueca de banana' }],
  ['corri 5 km', 'run', { km: 5, date: now }],
  ['viajar para o Chile', 'trip', {}],
  ['museu do Ipiranga', 'outing', { cat: 'cultura' }],
  ['agendar exame no Detran', 'task:cnh', {}],
  ['marcar aula de baliza', 'task:cnh', {}],
  ['experimentar comida tailandesa', 'first', { cat: 'comida' }],
  ['renovar o passaporte', 'task:pessoal', { title: 'Renovar o passaporte' }],
  ['comprar passagem para Recife', 'trip', {}],
  ['ver Duna 2', 'film', { title: 'Duna 2' }],
  ['comprar presente da mãe 80 reais', 'wish', { title: 'Presente da mãe', price: 8000 }],
  ['aprender violão', 'fun', {}],
  ['devolver livro na biblioteca sexta', 'task:pessoal', { due: '2027-01-01' }],
  ['tirar CNH em 2027', 'goal', { year: 2027, area: 'cnh' }],
  ['conta de luz 120 dia 15', 'bill', { desc: 'Luz', value: 12000, day: 15, cat: 'moradia' }],
  ['escrever redação sobre meio ambiente', 'task:estudos', {}],
  ['cinema com o Pedro sexta 20h', 'event', { date: '2027-01-01', time: '20:00', type: 'festa' }],
  ['pagar a Joana 50 reais', 'task:financas', { value: 5000 }],
  ['ganhei 50 reais', 'in', { desc: 'Entrada', value: 5000 }],
  ['dentista ter 16h', 'event', { title: 'Dentista', date: '2026-12-29', time: '16:00' }],
  ['cinema sex às 20h', 'event', { date: '2027-01-01', time: '20:00' }],
  ['ler Dom Quixote às 21h', 'book', { title: 'Dom Quixote' }],
  ['fazer as unhas sexta', 'care', { title: 'Unhas', every: 15, next: '2027-01-01' }],
  ['cortar o cabelo sáb 10h', 'event', { date: '2027-01-02', time: '10:00' }],
  ['comprar protetor solar 60 reais', 'skin', { name: 'Protetor solar', status: 'want', price: 6000, step: 'protetor' }],
  ['imprimir a segunda via do diploma', 'task:pessoal', { due: undefined }],
];
for (const [text, dest, want] of CASES) {
  test(`"${text}" vai para ${dest}`, () => {
    const r = go(text);
    assert.equal(r.best, dest, JSON.stringify(r.ranking.slice(0, 3)));
    assert.ok(r.sure, `sem certeza: ${JSON.stringify(r.ranking.slice(0, 3))}`);
    for (const [k, v] of Object.entries(want)) assert.deepEqual(r.items[0].data[k], v, k);
  });
}
test('o que não dá para saber fica para decidir', () => {
  for (const text of ['caderno', 'azul', 'coisa da Maria']) assert.equal(go(text).sure, false, text);
});
test('lista de compras vira um item por produto', () => {
  assert.deepEqual(go('comprar arroz, feijão e leite').items.map((i) => i.data.title), ['Arroz', 'Feijão', 'Leite']);
});
test('uma correção já vale para frases parecidas', () => {
  assert.equal(go('capa nova do caderno').best === 'wish', false);
  const learned = learn({}, 'caderno pautado', 'wish', 'task:estudos', now);
  assert.equal(go('caderno pautado', { learned }).best, 'wish');
  assert.equal(go('caderno sem pauta', { learned }).best, 'wish');
  assert.ok(go('caderno sem pauta', { learned }).sure);
  const again = learn(learned, 'caderno pautado', 'shop', 'wish', now);
  assert.equal(go('caderno pautado', { learned: again }).best, 'shop');
});
test('idiomas: palavra e tempo de estudo criam o idioma se faltar', () => {
  const c = classify('inglês: apple = maçã', { now });
  const items = build('lang', c.parsed, { now, langs: [], newId: () => 'L1' });
  assert.deepEqual(items.map((i) => i.kind), ['lang', 'word']);
  assert.equal(items[0].data.name, 'Inglês'); assert.equal(items[1].data.front, 'apple'); assert.equal(items[1].data.lang, 'L1');
  const log = build('lang', classify('estudei inglês 30 min', { now }).parsed, { now, langs: [{ id: 'x', name: 'Inglês' }] });
  assert.deepEqual([log.length, log[0].kind, log[0].data.min, log[0].data.lang], [1, 'langlog', 30, 'x']);
});
test('datas em português', () => {
  const d = (t) => parse(t, now).date;
  assert.equal(d('dia 31'), '2026-12-31'); assert.equal(d('dia 5'), '2027-01-05'); assert.equal(d('5 de janeiro de 2028'), '2028-01-05');
  assert.equal(d('daqui a duas semanas'), '2027-01-10'); assert.equal(d('segunda que vem'), '2026-12-28'); assert.equal(d('32/13'), undefined);
  assert.equal(d('a segunda guerra mundial'), undefined); assert.equal(d('30/02'), undefined); assert.equal(d('1/1/27'), '2027-01-01');
  assert.equal(parse('às 8 da noite').time, '20:00'); assert.equal(parse('às 25h').time, undefined);
});
test('dinheiro sem erro de centavos', () => {
  for (const [t, c] of [['1.234,56', 123456], ['1234,5', 123450], ['45.90', 4590], ['1.500', 150000], ['R$ 20', 2000], ['0,1', 10], ['', null], ['abc', null], ['-3,20', -320]]) assert.equal(parseMoney(t), c, t);
  assert.equal(money(123456).replace(/\u00a0/g, ' '), 'R$ 1.234,56');
  const t = { value: 10000, n: 3, date: '2026-11-30' };
  const list = ['2026-10', '2026-11', '2026-12', '2027-01', '2027-02'].map((m) => txInMonth(t, m, monthDiff));
  assert.deepEqual(list.map((x) => x?.value ?? null), [null, 3334, 3333, 3333, null]);
});
test('feriados, semanas e contagem', () => {
  const h = Object.fromEntries(holidays(2027).map((x) => [x.title, x.date]));
  assert.equal(h.Carnaval, '2027-02-09'); assert.equal(h['Sexta-feira Santa'], '2027-03-26'); assert.equal(h['Corpus Christi'], '2027-05-27');
  assert.equal(weekOfYear('2027-01-07'), 1); assert.equal(weekOfYear('2027-01-08'), 2); assert.equal(weekOfYear('2027-12-31'), 52);
  assert.equal(countdown('2026-12-31', now), 'faltam 4 dias'); assert.equal(fmtLong(now), 'domingo, 27 de dezembro de 2026');
});
