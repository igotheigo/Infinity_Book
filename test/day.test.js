import test from 'node:test';
import assert from 'node:assert/strict';

// Os módulos da tela usam o navegador só ao desenhar; aqui bastam as contas.
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
globalThis.document ??= { addEventListener() {}, documentElement: { style: {}, dataset: {} }, querySelector: () => null, visibilityState: 'visible' };
globalThis.addEventListener ??= () => {};
const every = globalThis.setInterval; globalThis.setInterval = (...a) => every(...a).unref(); // a busca de novidades não pode segurar o teste
const { streak, bestStreak, slept, hours, questions, themes } = await import('../web/js/lib/day.js');
const { parseQuiz } = await import('../web/js/areas/livros.js');
const { careNext } = await import('../web/js/lib/care.js');

test('sequência: hoje vazio não quebra, ontem vazio quebra', () => {
  assert.equal(streak(['2027-01-01', '2026-12-31', '2026-12-30'], '2027-01-02'), 3);
  assert.equal(streak(['2027-01-01'], '2027-01-03'), 0);
  assert.equal(bestStreak(['2026-02-27', '2026-02-28', '2026-03-01', '2026-03-05', '2026-03-05']), 3);
});
test('sono atravessa a meia-noite', () => {
  assert.equal(slept({ bed: '23:30', wake: '07:00' }), 450);
  assert.equal(slept({ bed: '01:00', wake: '08:15' }), 435);
  assert.equal(slept({ bed: '23:00' }), 0);
  assert.equal(hours(450), '7h30'); assert.equal(hours(45), '45 min'); assert.equal(hours(120), '2h');
});
test('três perguntas por dia, sempre as mesmas para a mesma data', () => {
  for (const d of ['2025-05-01', '2026-12-28', '2027-02-14']) { const q = questions(d); assert.equal(new Set(q).size, 3); assert.ok(q.every(Boolean)); assert.deepEqual(q, questions(d)); }
  assert.notDeepEqual(questions('2027-01-01'), questions('2027-01-02'));
});
test('temas contam dias, não repetições', () => { assert.deepEqual(themes([{ a1: 'viagem viagem viagem' }, { a2: 'redação' }, { a3: 'a redação ficou boa' }])[0], ['redação', 2]); });
test('perguntas coladas do Claude', () => {
  const q = { p: 'Quem narra?', o: ['Bentinho', 'Capitu'], c: 0, w: 'É ele.' };
  assert.deepEqual(parseQuiz(`Claro!\n\`\`\`json\n${JSON.stringify([q])}\n\`\`\`\nBom estudo.`), [q]);
  assert.equal(parseQuiz(JSON.stringify([q, { p: 'sem opções' }, { ...q, c: 9 }])).length, 1);
  assert.throws(() => parseQuiz('Não conheço esse livro.'), /Não achei/);
  assert.throws(() => parseQuiz('[{"p":"cortada","o":["a"]'), /cortada|Não achei/);
});
test('próximo cuidado: marcado vence o calculado', () => {
  assert.equal(careNext({ last: '2026-12-20', every: 15 }, '2026-12-28'), '2027-01-04');
  assert.equal(careNext({ last: '2026-12-20', every: 15, next: '2027-01-10' }, '2026-12-28'), '2027-01-10');
  assert.equal(careNext({ every: 30 }, '2026-12-28'), '2026-12-28');
});
