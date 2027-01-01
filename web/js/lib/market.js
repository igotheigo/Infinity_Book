// Seções do mercado e o reconhecimento de alimentos por palavra. Só regras, sem IA.
import { norm } from './inbox.js';
import { cap } from './dates.js';

// id, nome, ícone, palavras reconhecidas, sugestões mostradas
const S = (id, name, icon, words, ideas) => ({ id, name, icon, words, ideas: ideas.split('|') });
export const SECTIONS = [
  S('verduras', 'Verduras', 'leafy-green', 'alfaces?|couve|couve manteiga|rucula|agriao|espinafre|repolho|acelga|chicoria|escarola|almeirao|cheiro verde|coentro|salsa|salsinha|cebolinha|manjericao|hortela|alecrim|folhas|verduras?|salada', 'Alface|Couve|Rúcula|Repolho|Espinafre|Cheiro-verde|Coentro|Manjericão'),
  S('legumes', 'Legumes e vegetais', 'carrot', 'tomates?|tomate cereja|cebolas?|cebola roxa|alho|batatas?|batatas? inglesas?|batatas? doces?|cenouras?|abobrinhas?|berinjelas?|beterrabas?|chuchus?|pepinos?|pimentao|pimentoes|quiabos?|vagem|vagens|mandiocas?|macaxeiras?|aipim|aboboras?|jerimum|inhame|cara|milho verde|espigas? de milho|maxixe|gengibre|brocolis?|couve flor|rabanete|nabo|cogumelos?|legumes|vegetais', 'Tomate|Cebola|Alho|Batata inglesa|Batata-doce|Cenoura|Abobrinha|Beterraba|Pepino|Pimentão|Brócolis|Macaxeira'),
  S('frutas', 'Frutas', 'apple', 'bananas?|macas?|laranjas?|limao|limoes|mamao|mamoes|manga|mangas|abacates?|abacaxi|melancia|melao|uvas?|morangos?|peras?|goiabas?|maracujas?|kiwi|tangerinas?|mexericas?|acerola|caju|ameixas?|pessegos?|coco|frutas?', 'Banana|Maçã|Laranja|Limão|Mamão|Manga|Abacate|Morango|Uva|Melancia'),
  S('cereais', 'Cereais e grãos', 'wheat', 'arroz|arroz integral|feijao|feijao carioca|feijao preto|macarrao|massas?|espaguete|lasanha|aveia|granola|lentilha|grao de bico|ervilhas?|milho|milho de pipoca|pipoca|farinha|farinha de trigo|farinha de mandioca|farofa|cuscuz|flocao|floco de milho|fuba|tapioca|goma|quinoa|chia|linhaca|soja|cereais?|sucrilhos|trigo|polvilho|amido de milho|maizena', 'Arroz|Feijão|Macarrão|Aveia|Farofa|Cuscuz|Tapioca|Farinha de trigo|Lentilha|Milho de pipoca'),
  S('mistura', 'Mistura', 'beef', 'carnes?|carne moida|carne de sol|carne seca|charque|bife|bifes|frangos?|file de frango|peito de frango|coxa|coxas|sobrecoxas?|asinha|figado|porco|carne de porco|lombo|bisteca|costela|costelinha|picanha|alcatra|patinho|acem|musculo|cupim|linguica|calabresa|salsichas?|bacon|peixes?|file de peixe|tilapia|sardinha|atum|salmao|merluza|camarao|ovo|ovos|hamburguer|hamburgueres|almondegas?|mistura|strogonoff|nuggets|mortadela', 'Frango|Carne moída|Bife|Fígado|Ovos|Peixe|Linguiça|Sardinha|Carne de porco'),
  S('frios', 'Leite e frios', 'milk', 'leite|leite em po|leite condensado|creme de leite|iogurtes?|queijos?|mussarela|muzzarela|queijo ralado|requeijao|manteiga|margarina|presunto|peito de peru|nata|cream cheese|ricota|coalhada', 'Leite|Iogurte|Queijo|Presunto|Manteiga|Requeijão|Creme de leite'),
  S('padaria', 'Pães', 'croissant', 'pao|paes|pao de forma|pao integral|pao frances|pao de queijo|pao de alho|torradas?|bisnaguinha|wrap|rap10|pao sirio|massa de pizza|massa de pastel', 'Pão de forma|Pão francês|Torrada|Massa de pizza|Massa de pastel'),
  S('temperos', 'Temperos e molhos', 'soup', 'sal|acucar|oleo|azeite|vinagre|molho|molho de tomate|extrato de tomate|massa de tomate|molho shoyu|shoyu|ketchup|maionese|mostarda|pimenta|pimenta do reino|colorau|oregano|cominho|curry|canela|caldo|caldo de galinha|caldo de carne|tempero|leite de coco|fermento|adocante|louro|azeitonas?|milho em lata|mel', 'Sal|Açúcar|Óleo|Azeite|Molho de tomate|Vinagre|Orégano|Pimenta-do-reino|Colorau'),
  S('bebidas', 'Bebidas', 'cup-soda', 'cafe|agua|agua mineral|agua de coco|sucos?|suco de \\w+|refrigerantes?|refri|coca|guarana|chas?|cerveja|vinho|achocolatado|nescau|toddy|energetico|polpa|polpas|polpa de \\w+', 'Café|Água|Suco|Refrigerante|Chá|Polpa de fruta'),
  S('lanches', 'Lanches e doces', 'cookie', 'biscoitos?|bolachas?|chocolates?|salgadinho|batata palha|castanhas?|amendoim|bolo|doces?|goiabada|sorvete|pacoca|gelatina|barrinha|geleia|pasta de amendoim|bala|balas|chiclete|leite em po ninho', 'Biscoito|Bolacha|Chocolate|Castanha|Batata palha|Gelatina|Pasta de amendoim'),
  S('limpeza', 'Limpeza', 'spray-can', 'sabao|sabao em po|sabao liquido|sabao de coco|detergente|amaciante|agua sanitaria|desinfetante|esponjas?|palha de aco|bombril|alcool|multiuso|limpador|sacos? de lixo|papel toalha|guardanapos?|papel aluminio|plastico filme|pano de chao|panos?|vassoura|rodo|veja|lustra moveis|inseticida|lampadas?|pilhas?|fosforos?|velas?|gas', 'Detergente|Sabão em pó|Amaciante|Água sanitária|Desinfetante|Esponja|Saco de lixo|Papel-toalha'),
  S('higiene', 'Higiene', 'bath', 'sabonetes?|shampoo|xampu|condicionador|pasta de dente|creme dental|escovas? de dente|fio dental|enxaguante|desodorante|absorventes?|papel higienico|algodao|cotonetes?|lamina|laminas|barbeador|creme de cabelo|hidratante|protetor solar|fraldas?|lenco umedecido|acetona', 'Sabonete|Shampoo|Condicionador|Pasta de dente|Papel higiênico|Desodorante|Absorvente'),
  S('outros', 'Outros', 'shapes', '', 'Ração|Areia do gato|Carvão'),
];
const FOOD = new Set(['verduras', 'legumes', 'frutas', 'cereais', 'mistura', 'frios', 'padaria', 'temperos', 'bebidas', 'lanches']);
const RULES = SECTIONS.filter((s) => s.words).map((s) => [s.id, new RegExp(`(?<![a-z0-9])(?:${s.words.split('|').sort((a, b) => b.length - a.length).join('|')})(?![a-z0-9])`, 'g')]);
const flat = (t) => norm(t).replace(/-/g, ' ');
export const keyOf = (t) => flat(t).replace(/\s+/g, ' ').trim();

// Todas as palavras reconhecidas, da esquerda para a direita, sem uma por cima da outra.
function scan(text) {
  const low = flat(text); const hits = [];
  for (const [id, re] of RULES) for (const m of low.matchAll(re)) hits.push({ id, a: m.index, b: m.index + m[0].length });
  hits.sort((x, y) => x.a - y.a || y.b - x.b); const out = []; let end = 0;
  for (const h of hits) if (h.a >= end) { out.push(h); end = h.b; }
  return out;
}
export const ownSections = (prefs) => (prefs.shopSecs || []).map((name) => ({ id: `p-${keyOf(name).replace(/[^a-z0-9]+/g, '-')}`, name, icon: 'shopping-basket', words: '', ideas: [], own: true }));
export const sectionsOf = (prefs) => { const l = SECTIONS.slice(); l.splice(-1, 0, ...ownSections(prefs)); return l; };
// O que a pessoa escolheu vale mais; depois a primeira palavra reconhecida ("molho de tomate" é tempero).
export function sectionFor(item, prefs = {}) {
  const ok = (id) => id && sectionsOf(prefs).some((s) => s.id === id); const learned = prefs.shopWords?.[keyOf(item.title || '')];
  return ok(item.sec) ? item.sec : ok(learned) ? learned : scan(item.title || '')[0]?.id || 'outros';
}
// "arroz, feijão e frango grelhado" vira Arroz, Feijão, Frango.
export function foodsIn(text) { const src = String(text || '').normalize('NFC'); if (flat(src).length !== src.length) return []; return scan(src).filter((h) => FOOD.has(h.id) && !/^(salada|verduras?|legumes|vegetais)$/.test(flat(src.slice(h.a, h.b)))).map((h) => cap(src.slice(h.a, h.b).toLowerCase())); }
export const splitItems = (t) => t.split(/\s*[,;\n]\s*/).map((x) => x.trim()).filter(Boolean).map((x) => x[0].toUpperCase() + x.slice(1));

// Só o que ainda não está na lista, sem repetir dentro da própria frase.
export const fresh = (t, open) => { const have = new Set(open.map((s) => keyOf(s.title))); return splitItems(t).filter((x) => { const k = keyOf(x); if (have.has(k)) return false; have.add(k); return true; }); };

// ---- Cardápio ----
export const SLOTS = [['cafe', 'Café da manhã'], ['manha', 'Lanche da manhã'], ['almoco', 'Almoço'], ['lanche', 'Lanche da tarde'], ['jantar', 'Jantar']];
// Cada refeição guarda o que é da pessoa (text) e, para a outra: nada = igual, 'diff' = outra comida, 'none' = não come.
export const mateMeal = (m) => (!m ? '' : m.his === 'diff' ? m.other || '' : m.his === 'none' ? '' : m.text || '');
export const mealTexts = (meals) => meals.flatMap((m) => [m.text, m.his === 'diff' ? m.other : null]).filter(Boolean);
export function needs(meals, recipes) {
  const out = new Map(); const put = (t, from) => { const k = keyOf(t); if (!k) return; if (!out.has(k)) out.set(k, { title: cap(t.trim()), from }); };
  for (const t of mealTexts(meals)) { const r = recipes.find((x) => keyOf(x.title) === keyOf(t)); if (r?.ingredients?.length) r.ingredients.forEach((i) => put(i, r.title)); else foodsIn(t).forEach((i) => put(i, null)); }
  return [...out.values()];
}

// ---- Quero comprar ----
export const NEED = [['vital', 'Extremamente necessário'], ['preciso', 'Necessário'], ['muito', 'Muito importante'], ['pouco', 'Pouco importante']];
const OLD = { high: 'muito', low: 'pouco' };
export const needOf = (w) => (NEED.some(([k]) => k === w.prio) ? w.prio : OLD[w.prio] || '');
export const needRank = (w) => { const i = NEED.findIndex(([k]) => k === needOf(w)); return i < 0 ? NEED.length : i; };
export const WANTS = [['Skin care', 'droplet'], ['Roupas', 'shirt'], ['Makes', 'brush'], ['Calçados', 'footprints'], ['Bolsas e acessórios', 'handbag'], ['Cabelo e perfume', 'sparkles'], ['Casa', 'sofa'], ['Tecnologia', 'laptop'], ['Livros', 'book-open']];
const WANT_WORDS = [['Calçados', 'tenis|sapatos?|sandalias?|botas?|chinelos?|salto|rasteirinha|sapatilha|tamanco|coturno|papete'], ['Makes', 'batom|base|rimel|mascara de cilios|blush|gloss|corretivo|delineador|sombras?|iluminador|contorno|primer|po compacto|maquiagem|makes?|pincel|pinceis|cilios|paleta'], ['Roupas', 'camisa|camisetas?|blusas?|calcas?|vestidos?|saias?|shorts?|casacos?|jaquetas?|moletom|pijamas?|cropped|biquini|lingerie|meias?|sutia|calcinhas?|roupas?|body|blazer|cardigan|regata'], ['Bolsas e acessórios', 'bolsas?|mochilas?|colar|brincos?|anel|aneis|pulseiras?|relogio|oculos|cintos?|bone|tiara|carteira'], ['Cabelo e perfume', 'perfumes?|body splash|secador|chapinha|escova secadora|babyliss|creme de cabelo'], ['Skin care', 'serum|protetor solar|hidratante|sabonete facial|agua micelar|tonico|acido|niacinamida|retinol|esfoliante|skin ?care'], ['Tecnologia', 'fone|celular|notebook|tablet|teclado|mouse|monitor|kindle|caixa de som|carregador|camera'], ['Livros', 'livros?'], ['Casa', 'cortina|tapete|luminaria|cadeira|mesa|almofadas?|quadro|lencol|panelas?|espelho|vaso']].map(([n, w]) => [n, new RegExp(`\\b(?:${w})\\b`)]);
export const wantCat = (title) => WANT_WORDS.find(([, re]) => re.test(norm(title || '')))?.[0];
// Segue a importância e, no empate, o mais barato: quantos itens cabem no dinheiro que existe.
export function fits(list, money) {
  let left = money; const ids = new Set(); let spent = 0;
  for (const w of list.filter((x) => x.price > 0).sort((a, b) => needRank(a) - needRank(b) || a.price - b.price)) if (w.price <= left) { ids.add(w.id); left -= w.price; spent += w.price; }
  return { ids, spent, left };
}
