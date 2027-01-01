import test from 'node:test';
import assert from 'node:assert/strict';
import { SECTIONS, sectionFor, sectionsOf, foodsIn, splitItems, fresh, needs, mateMeal, SLOTS, needOf, needRank, wantCat, fits } from '../web/js/lib/market.js';
const at = (title, prefs) => sectionFor({ title }, prefs);

test('cada sugestão cai na própria seção', () => { for (const s of SECTIONS) for (const i of s.ideas) assert.equal(at(i), s.id, i); });
test('a primeira palavra manda, e a expressão inteira vence a parte', () => {
  for (const [t, s] of [['Molho de tomate', 'temperos'], ['2 kg de batata', 'legumes'], ['Batata palha', 'lanches'], ['Creme de leite', 'frios'], ['Leite de coco', 'temperos'], ['Suco de laranja', 'bebidas'], ['Óleo de coco', 'temperos'], ['Sabão de coco', 'limpeza'], ['Pão de queijo', 'padaria'], ['Carne de sol', 'mistura'], ['Ovos', 'mistura'], ['Massa de pastel', 'padaria'], ['Milho verde', 'legumes'], ['Água sanitária', 'limpeza'], ['Caldo de carne', 'temperos'], ['Creme de cabelo', 'higiene'], ['Parafuso', 'outros'], ['Salame', 'outros'], ['Batata-doce', 'legumes']]) assert.equal(at(t), s, t);
});
test('o que a pessoa escolheu vale mais, e seção apagada volta à regra', () => {
  assert.equal(at('Tomate', { shopWords: { tomate: 'frutas' } }), 'frutas'); assert.equal(sectionFor({ title: 'Tomate', sec: 'outros' }), 'outros');
  const p = { shopSecs: ['Congelados'] }; assert.ok(sectionsOf(p).some((s) => s.name === 'Congelados')); assert.equal(sectionsOf(p).at(-1).id, 'outros');
  assert.equal(sectionFor({ title: 'Tomate', sec: 'p-congelados' }, p), 'p-congelados'); assert.equal(sectionFor({ title: 'Tomate', sec: 'p-congelados' }), 'legumes');
});
test('frase do cardápio vira ingredientes', () => {
  assert.deepEqual(foodsIn('Arroz, feijão, frango grelhado e salada de alface'), ['Arroz', 'Feijão', 'Frango', 'Alface']);
  assert.deepEqual(foodsIn('Macarrão com carne moída'), ['Macarrão', 'Carne moída']); assert.deepEqual(foodsIn('Coxinha'), []); assert.deepEqual(foodsIn('🍕 pizza'), []); assert.deepEqual(fresh('tomate, Alface, TOMATE, arroz', [{ title: 'Arroz' }]), ['Tomate', 'Alface']); assert.deepEqual(splitItems('arroz,  feijão\nleite,'), ['Arroz', 'Feijão', 'Leite']);
});
test('cinco refeições, com lanche entre o café e o almoço', () => { assert.deepEqual(SLOTS.map(([k]) => k), ['cafe', 'manha', 'almoco', 'lanche', 'jantar']); });
test('refeição da outra pessoa: igual, diferente ou nenhuma, e a compra soma as duas', () => {
  const same = { text: 'Arroz e frango' }; const diff = { text: 'Omelete', his: 'diff', other: 'Arroz e fígado' }; const none = { text: 'Aveia', his: 'none', other: 'Bife' };
  assert.equal(mateMeal(same), 'Arroz e frango'); assert.equal(mateMeal(diff), 'Arroz e fígado'); assert.equal(mateMeal(none), ''); assert.equal(mateMeal(null), '');
  assert.deepEqual(needs([same, diff, none], []).map((x) => x.title), ['Arroz', 'Frango', 'Fígado', 'Aveia']);
  assert.deepEqual(needs([{ text: 'strogonoff' }], [{ title: 'Strogonoff', ingredients: ['Creme de leite', 'frango'] }]), [{ title: 'Creme de leite', from: 'Strogonoff' }, { title: 'Frango', from: 'Strogonoff' }]);
});
test('importância: ordem, e os desejos antigos continuam valendo', () => {
  assert.equal(needOf({ prio: 'high' }), 'muito'); assert.equal(needOf({ prio: 'mid' }), ''); assert.equal(needOf({ prio: 'vital' }), 'vital'); assert.ok(needRank({ prio: 'vital' }) < needRank({ prio: 'preciso' }) && needRank({ prio: 'pouco' }) < needRank({}));
  for (const [t, c] of [['Vestido preto', 'Roupas'], ['tênis branco', 'Calçados'], ['Batom vermelho', 'Makes'], ['Sérum de vitamina C', 'Skin care'], ['Presente', undefined]]) assert.equal(wantCat(t), c);
});
test('o que cabe no dinheiro segue a importância', () => {
  const l = [{ id: 'a', price: 9000, prio: 'pouco' }, { id: 'b', price: 6000, prio: 'vital' }, { id: 'c', price: 5000, prio: 'preciso' }, { id: 'd', price: 3000, prio: 'muito' }, { id: 'e', prio: 'vital' }];
  const r = fits(l, 10000); assert.deepEqual([...r.ids], ['b', 'd']); assert.equal(r.spent, 9000); assert.equal(r.left, 1000); assert.equal(fits(l, 0).ids.size, 0);
});
