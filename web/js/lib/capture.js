// Liga a caixa de entrada ao que a pessoa tem guardado, e mostra a frase voando até o lugar dela.
import { classify, build, learn, destInfo, DEFAULT_CATS, DESTS } from './inbox.js';
import { all, get, prefs, commit, putOp, uid } from './store.js';
import { today } from './dates.js';
import { Spring, reduced, buzz } from './spring.js';

export const cats = () => prefs().cats || DEFAULT_CATS;
const LEARN = 'learn';
const learned = () => get(LEARN) || {};
export const read = (text) => classify(text, { now: today(), learned: learned(), cats: cats(), topics: all('subject') });

function makeOps(text, dest) {
  const c = read(text);
  if (dest === 'enem' && c.known) {
    const before = c.known.status || 'none';
    return { ops: [{ op: 'patch', id: c.known.id, data: { status: before === 'done' ? 'done' : 'doing' } }], refs: [], touched: { id: c.known.id, status: before } };
  }
  const items = build(dest, c.parsed, { now: today(), cats: cats(), langs: all('lang'), newId: uid });
  const ops = items.map((i) => putOp(i.kind, i.data, i.id));
  return { ops, refs: ops.map((o) => o.id) };
}
const learnOp = (text, right, wrong) => {
  const next = learn(learned(), text, right, wrong, today());
  return { op: 'put', id: LEARN, kind: 'learn', data: next };
};

// Sem destino, a frase espera na caixa até a pessoa decidir.
export function capture(text, chosen) {
  const guess = read(text);
  const dest = chosen || (guess.sure ? guess.best : null);
  const id = uid();
  const made = dest ? makeOps(text, dest) : { ops: [], refs: [] };
  const ops = [...made.ops, putOp('capture', { text: text.trim(), dest, refs: made.refs, touched: made.touched }, id)];
  if (chosen && (chosen !== guess.best || !guess.sure)) ops.push(learnOp(text, chosen, guess.best));
  commit(ops);
  return { id, dest };
}
const undoOps = (c) => [...(c.refs || []).map((ref) => ({ op: 'del', id: ref })), ...(c.touched ? [{ op: 'patch', id: c.touched.id, data: { status: c.touched.status } }] : [])];
export function move(id, dest) {
  const c = get(id);
  if (!c || c.dest === dest) return;
  const made = makeOps(c.text, dest);
  commit([...undoOps(c), ...made.ops, { op: 'patch', id, data: { dest, refs: made.refs, touched: made.touched || null } }, learnOp(c.text, dest, c.dest || read(c.text).best)]);
}
export function discard(id) { const c = get(id); if (c) commit([...undoOps(c), { op: 'del', id }]); }
export const pending = () => all('capture').filter((c) => !c.dest).sort((a, b) => b.at - a.at);
export const allDests = () => [
  ['Tarefas', cats().map((c) => [`task:${c.id}`, c.name])],
  ['Estudos', ['enem', 'fun', 'lang', 'doubt'].map((d) => [d, DESTS[d].label])],
  ['Datas', ['event', 'birthday'].map((d) => [d, DESTS[d].label])],
  ['Finanças', [['out', 'Gasto'], ['bill', 'Conta fixa'], ['in', 'Entrada']]],
  ['Rotina e casa', ['note', 'habit', 'chore', 'shop', 'run', 'recipe', 'care', 'skin'].map((d) => [d, DESTS[d].label])],
  ['Cultura', ['book', 'film', 'series'].map((d) => [d, DESTS[d].label])],
  ['Vida', ['trip', 'outing', 'wish', 'first', 'goal'].map((d) => [d, DESTS[d].label])],
];
export { destInfo };

export function fly(from, text, dest) {
  buzz(10);
  const area = destInfo(dest, cats()).route.split('/')[0];
  const visible = (el) => el && el.offsetParent !== null && el.getClientRects().length;
  const target = [...document.querySelectorAll(`[data-nav="${area}"]`)].find(visible) || [...document.querySelectorAll('[data-nav="menu"]')].find(visible);
  if (!target) return;
  const land = () => { target.classList.remove('landed'); void target.offsetWidth; target.classList.add('landed'); setTimeout(() => target.classList.remove('landed'), 950); };
  target.scrollIntoView?.({ block: 'nearest' });
  if (reduced() || !from) { land(); return; }
  const to = target.getBoundingClientRect();
  const ghost = document.createElement('div');
  ghost.className = 'ghost'; ghost.textContent = text; ghost.setAttribute('aria-hidden', 'true');
  document.body.append(ghost);
  const start = { x: from.left + 12, y: from.top + from.height / 2 - 18 };
  const end = { x: to.left + Math.min(to.width / 2, 40), y: to.top + to.height / 2 - 18 };
  const pos = { ...start }; const total = Math.hypot(end.x - start.x, end.y - start.y) || 1;
  const draw = () => { const p = 1 - Math.hypot(end.x - pos.x, end.y - pos.y) / total; ghost.style.transform = `translate(${pos.x}px, ${pos.y}px) scale(${1 - 0.55 * Math.max(0, p)})`; ghost.style.opacity = p > 0.82 ? Math.max(0, (1 - p) / 0.18) : 1; };
  let resting = 0; const done = () => { resting += 1; if (resting === 2) ghost.remove(); };
  const x = new Spring(start.x, (v) => { pos.x = v; draw(); }); const y = new Spring(start.y, (v) => { pos.y = v; draw(); });
  draw();
  x.to(end.x, { response: 0.62, onRest: done }); y.to(end.y, { response: 0.5, velocity: -260, onRest: done });
  setTimeout(land, 380);
  setTimeout(() => ghost.remove(), 3000);
}
