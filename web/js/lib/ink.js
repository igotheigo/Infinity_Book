// Traços das anotações. O papel tem sempre 480 unidades de largura, em qualquer aparelho,
// então o desenho e o texto ficam no mesmo lugar no celular, no tablet e no computador.
export const W = 480;
export const LINE = 30;
export const TOOLS = ['caneta', 'lapis', 'marca'];
export const SIZES = [[1.5, 2.6, 4.6], [1.3, 2.4, 5], [10, 16, 24]];
// Cada cor tem um par: papel claro e papel escuro.
export const INKS = [['Tinta', '#24162c', '#f4ecf8'], ['Vermelho', '#c62839', '#ff8a94'], ['Rosa', '#d6246e', '#ff8cc0'], ['Roxo', '#7a2bc0', '#c79bfa'], ['Azul', '#1f5fb8', '#86bdf8'], ['Verde', '#1f7a4d', '#79d6a4'], ['Laranja', '#c2590c', '#ffb06a']];
export const MARKS = [['Amarelo', '#ffe14d', '#b39200'], ['Rosa', '#ffa3cd', '#a83c74'], ['Verde', '#a5ec9c', '#3c8a45'], ['Azul', '#9fd6ff', '#2f74a8'], ['Laranja', '#ffc78a', '#a8622a'], ['Lilás', '#d5baff', '#7350b8']];
export const colorsOf = (tool) => (tool === 2 ? MARKS : INKS);

// ---- Texto compacto ----
// Coordenadas em quartos de unidade, gravadas como diferença do ponto anterior: um caractere
// quando é pequena, quatro quando é grande. A pressão vira um caractere de 0 a 15.
const ALPHA = Array.from({ length: 91 }, (_, i) => String.fromCharCode(35 + i)).filter((c) => c !== '\\');
const BACK = new Map(ALPHA.map((c, i) => [c, i]));
const MID = 44; const B = ALPHA.length; const HALF = (B ** 3) >> 1;
const num = (v) => { if (v >= -MID && v < B - MID) return ALPHA[v + MID]; const n = Math.max(0, Math.min(B ** 3 - 1, v + HALF)); return `~${ALPHA[Math.floor(n / B / B)]}${ALPHA[Math.floor(n / B) % B]}${ALPHA[n % B]}`; };
export function encode(points) {
  let out = ''; let x = 0; let y = 0;
  for (let i = 0; i < points.length; i += 3) {
    const nx = Math.round(points[i] * 4); const ny = Math.round(points[i + 1] * 4);
    out += num(nx - x) + num(ny - y) + ALPHA[Math.max(0, Math.min(15, Math.round(points[i + 2] * 15)))];
    x = nx; y = ny;
  }
  return out;
}
export function decode(text) {
  const out = []; let i = 0; let x = 0; let y = 0;
  const read = () => { if (text[i] !== '~') return (BACK.get(text[i++]) ?? MID) - MID; const v = BACK.get(text[i + 1]) * B * B + BACK.get(text[i + 2]) * B + BACK.get(text[i + 3]) - HALF; i += 4; return v; };
  while (i < text.length) { x += read(); y += read(); const p = (BACK.get(text[i++]) ?? 8) / 15; if (Number.isNaN(x) || Number.isNaN(y)) break; out.push(x / 4, y / 4, p); }
  return out;
}

// Um traço aberto: n (número único, também a ordem), t (ferramenta), c (cor), w (grossura), p (pontos).
export const widthOf = (s) => SIZES[s.t]?.[s.w] ?? 2.6;
export function finish(s) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]; const r = widthOf(s);
  for (let i = 0; i < s.p.length; i += 3) { x0 = Math.min(x0, s.p[i]); x1 = Math.max(x1, s.p[i]); y0 = Math.min(y0, s.p[i + 1]); y1 = Math.max(y1, s.p[i + 1]); }
  s.box = [x0 - r, y0 - r, x1 + r, y1 + r]; return s;
}
export const pack = (s) => [s.n, s.t, s.c, s.w, s.d || encode(s.p)];
export const unpack = ([n, t, c, w, d]) => finish({ n, t, c, w, d, p: decode(d) });

// A borracha apaga o traço inteiro em que encosta.
export function touches(s, x, y, r) {
  const [a, b, c, d] = s.box; if (x < a - r || x > c + r || y < b - r || y > d + r) return false;
  const p = s.p; const reach = r + widthOf(s) / 2;
  if (p.length === 3) return Math.hypot(p[0] - x, p[1] - y) <= reach;
  for (let i = 0; i + 5 < p.length; i += 3) {
    const dx = p[i + 3] - p[i]; const dy = p[i + 4] - p[i + 1]; const l = dx * dx + dy * dy;
    const k = l ? Math.max(0, Math.min(1, ((x - p[i]) * dx + (y - p[i + 1]) * dy) / l)) : 0;
    if (Math.hypot(p[i] + k * dx - x, p[i + 1] + k * dy - y) <= reach) return true;
  }
  return false;
}

// ---- Desenho ----
const grains = new Map();
function grain(ctx, color) {
  if (!grains.has(color)) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = color; g.fillRect(0, 0, 128, 128);
    const d = g.getImageData(0, 0, 128, 128); let seed = 7;
    for (let i = 3; i < d.data.length; i += 4) { seed = (seed * 16807) % 2147483647; const v = seed / 2147483647; d.data[i] = v < 0.2 ? 40 : v < 0.5 ? 130 : 225; }
    g.putImageData(d, 0, 0); grains.set(color, c);
  }
  const pattern = ctx.createPattern(grains.get(color), 'repeat'); pattern.setTransform?.(new DOMMatrix().scale(0.5)); return pattern;
}
export function paint(ctx, s, dark) {
  const p = s.p; const color = (colorsOf(s.t)[s.c] || colorsOf(s.t)[0])[dark ? 2 : 1]; const base = widthOf(s);
  if (!p.length) return;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const wide = (k) => (s.t === 2 ? base : base * (s.t === 1 ? 0.65 + 0.7 * k : 0.4 + 1.2 * k));
  const ink = s.t === 1 ? grain(ctx, color) : color; ctx.strokeStyle = ink; ctx.fillStyle = ink;
  if (s.t === 2) ctx.globalAlpha = 0.5;
  if (p.length === 3) { ctx.beginPath(); ctx.arc(p[0], p[1], wide(p[2]) * 0.62, 0, 7); ctx.fill(); ctx.restore(); return; }
  let mx = p[0]; let my = p[1];
  if (s.t === 2) {
    ctx.lineWidth = base; ctx.beginPath(); ctx.moveTo(mx, my);
    for (let i = 3; i + 3 < p.length; i += 3) ctx.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 3]) / 2, (p[i + 1] + p[i + 4]) / 2);
    ctx.lineTo(p.at(-3), p.at(-2)); ctx.stroke(); ctx.restore(); return;
  }
  for (let i = 3; i < p.length; i += 3) {
    const last = i + 3 >= p.length; const nx = last ? p[i] : (p[i] + p[i + 3]) / 2; const ny = last ? p[i + 1] : (p[i + 1] + p[i + 4]) / 2;
    ctx.lineWidth = wide((p[i + 2] + p[i - 1]) / 2); ctx.beginPath(); ctx.moveTo(mx, my); ctx.quadraticCurveTo(p[i], p[i + 1], nx, ny); ctx.stroke(); mx = nx; my = ny;
  }
  ctx.restore();
}
// Marca-texto embaixo, caneta e lápis em cima.
export function paintAll(ctx, strokes, dark, top = -Infinity, bottom = Infinity) {
  for (const under of [true, false]) for (const s of strokes) if ((s.t === 2) === under && s.box[3] >= top && s.box[1] <= bottom) paint(ctx, s, dark);
}

// ---- Gravação em pedaços ----
// Um registro tem limite de tamanho, então os traços de uma anotação se dividem em pedaços.
export const CHUNK = 48000;
export class Chunks {
  constructor(list = []) { this.load(list); }
  load(list) { this.map = new Map(list.slice().sort((a, b) => (a.i || 0) - (b.i || 0)).map((c) => [c.id, { i: c.i || 0, s: c.s || [], saved: true }])); this.dirty = new Set(); }
  strokes() { return [...this.map.values()].flatMap((c) => c.s.map(unpack)).sort((a, b) => a.n - b.n); }
  apply({ add = [], del = [] }, newId) {
    const gone = new Set(del.map((s) => s.n));
    if (gone.size) for (const [id, c] of this.map) { const next = c.s.filter((t) => !gone.has(t[0])); if (next.length !== c.s.length) { c.s = next; this.dirty.add(id); } }
    for (const s of add) {
      const t = pack(s); let id = [...this.map.keys()].at(-1); let c = this.map.get(id);
      if (!c || c.s.reduce((n, x) => n + x[4].length + 24, 0) + t[4].length > CHUNK) { const i = (c?.i ?? -1) + 1; id = newId(); c = { i, s: [], saved: false }; this.map.set(id, c); }
      c.s = [...c.s, t]; this.dirty.add(id);
    }
  }
  // Devolve só o que mudou, já no formato que vai para o servidor.
  take(note) {
    const ops = [];
    for (const id of this.dirty) {
      const c = this.map.get(id);
      if (!c.s.length) { if (c.saved) ops.push({ op: 'del', id }); this.map.delete(id); } else if (c.saved) ops.push({ op: 'patch', id, data: { s: c.s } }); else { ops.push({ op: 'put', id, kind: 'ink', data: { at: Date.now(), note, i: c.i, s: c.s } }); c.saved = true; }
    }
    this.dirty.clear(); return ops;
  }
}
export const sign = (list) => list.map((c) => `${c.id}:${(c.s || []).length}:${(c.s || []).reduce((n, t) => (n + t[0]) % 1e9, 0)}`).sort().join('|');
