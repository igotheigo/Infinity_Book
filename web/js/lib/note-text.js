// Regras do texto das anotações: listas e caixinhas de marcar, em texto puro.
export const BOX = '☐ '; export const DONE = '☑ '; export const DOT = '• ';
const MARK = /^(☐ |☑ |• )/;
export const lineAt = (t, pos) => { const a = t.lastIndexOf('\n', pos - 1) + 1; const b = t.indexOf('\n', pos); return [a, b < 0 ? t.length : b]; };
// Cada função devolve { from, to, text, at }: o que trocar e onde deixar o cursor.
export function toggleList(t, from, to, mark) {
  const a = lineAt(t, from)[0]; const b = lineAt(t, Math.max(from, to))[1]; const lines = t.slice(a, b).split('\n'); const full = lines.filter((l) => l.trim());
  const off = full.length > 0 && full.every((l) => (mark === BOX ? /^[☐☑] /.test(l) : l.startsWith(mark))); const out = lines.map((l) => { const bare = l.replace(MARK, ''); return off || (!l.trim() && lines.length > 1) ? bare : mark + bare; }).join('\n');
  return { from: a, to: b, text: out, at: a + out.length };
}
// Enter continua a lista; em um item vazio, encerra.
export function enter(t, pos) { const [a] = lineAt(t, pos); const m = t.slice(a, pos).match(MARK); if (!m) return null; if (t.slice(a, lineAt(t, pos)[1]) === m[0]) return { from: a, to: a + m[0].length, text: '', at: a }; const next = `\n${m[0] === DONE ? BOX : m[0]}`; return { from: pos, to: pos, text: next, at: pos + next.length }; }
export function tick(t, pos) { const [a] = lineAt(t, pos); const c = t[a]; if (pos - a > 1 || (c !== '☐' && c !== '☑')) return null; return { from: a, to: a + 1, text: c === '☐' ? '☑' : '☐', at: pos }; }
export const nameOf = (n) => n.title || (n.body || '').split('\n').map((l) => l.replace(MARK, '').trim()).find(Boolean)?.slice(0, 60) || 'Sem título';
