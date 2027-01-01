// O papel: desenha, apaga, amplia e rola. Fica fora do Preact porque segue o dedo ou a caneta a cada quadro.
import { W, finish, touches, paint, paintAll } from './ink.js';
import { Tracker, reduced } from './spring.js';

const TILE = 480; const MAX = 5;
const night = matchMedia('(prefers-color-scheme: dark)');
export const isDark = () => { const t = document.documentElement.dataset.theme; return t === 'dark' || (t !== 'light' && night.matches); };

export class Pad {
  // onInk({add, del}) avisa o que mudou; onPen() avisa na primeira vez que uma caneta encosta.
  constructor({ stage, scroll, paper, page, tiles, live, text, onInk, onPen, onZoom, zoom = 1 }) {
    Object.assign(this, { stage, scroll, paper, page, tiles, live, text, onInk, onPen, onZoom });
    this.strokes = []; this.tool = { t: 0, c: 0, w: 1 }; this.drawing = false; this.finger = true; this.zoom = zoom; this.s = 1; this.h = 0;
    this.cells = new Map(); this.fingers = new Map(); this.cur = null; this.pan = null; this.pinch = null; this.cutting = null; this.frame = 0; this.coast = 0; this.off = [];
    const on = (el, type, fn, opt) => { el.addEventListener(type, fn, opt); this.off.push(() => el.removeEventListener(type, fn, opt)); };
    on(scroll, 'pointerdown', (e) => this.down(e)); on(scroll, 'pointermove', (e) => this.move(e)); on(scroll, 'pointerup', (e) => this.up(e)); on(scroll, 'pointercancel', (e) => this.up(e, true));
    on(scroll, 'scroll', () => this.look(), { passive: true }); on(scroll, 'contextmenu', (e) => { if (this.drawing) e.preventDefault(); });
    on(scroll, 'touchstart', (e) => { if (this.drawing) e.preventDefault(); }, { passive: false });
    on(scroll, 'wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); const r = scroll.getBoundingClientRect(); this.scaleTo(this.zoom * Math.exp(-e.deltaY * 0.008), e.clientX - r.left, e.clientY - r.top); this.settle(); }, { passive: false });
    on(night, 'change', () => this.repaint());
    this.size = new ResizeObserver(() => this.fit()); this.size.observe(stage); this.fit();
  }
  destroy() { this.off.forEach((f) => f()); this.size.disconnect(); cancelAnimationFrame(this.frame); cancelAnimationFrame(this.coast); clearTimeout(this.later); for (const c of this.cells.values()) c.width = 0; this.live.width = 0; }

  // ---- Tamanho ----
  fit() {
    const w = this.scroll.clientWidth; const h = this.stage.clientHeight; if (!w || !h) return;
    const anchor = this.s ? this.scroll.scrollTop / this.s : 0;
    this.base = Math.min(w, 660) / W; this.view = h; this.grow(); this.scale(this.base * this.zoom); this.scroll.scrollTop = anchor * this.s;
    const dpr = Math.min(3, devicePixelRatio || 1); this.live.width = Math.round(w * dpr); this.live.height = Math.round(h * dpr); this.live.style.width = `${w}px`; this.live.style.height = `${h}px`; this.dpr = dpr;
    this.repaint();
  }
  // A altura acompanha o que existe, com espaço livre embaixo para continuar.
  grow() {
    const top = this.scroll.scrollTop; this.text.style.height = '0px'; const t = this.text.scrollHeight; const b = this.strokes.reduce((m, s) => Math.max(m, s.box[3]), 0);
    this.h = Math.min(40000, Math.ceil((Math.max(t, b) + (this.view / (this.base || 1)) * 0.7) / 30) * 30); this.h = Math.max(this.h, Math.ceil(this.view / (this.base || 1)));
    this.text.style.height = `${this.h}px`; this.page.style.height = `${this.h}px`; this.paper.style.height = `${this.h * this.s}px`; if (this.scroll.scrollTop !== top) this.scroll.scrollTop = top; this.look();
  }
  scale(s) {
    this.s = s; const w = this.scroll.clientWidth; this.left = Math.max(0, (w - W * s) / 2);
    Object.assign(this.paper.style, { width: `${W * s}px`, height: `${this.h * s}px`, marginLeft: `${this.left}px` }); this.page.style.transform = `scale(${s})`;
    for (const [i, c] of this.cells) this.place(c, i);
  }
  // Amplia mantendo embaixo dos dedos o mesmo ponto do papel.
  scaleTo(zoom, x, y, from) {
    const z = Math.max(1, Math.min(MAX, zoom)); const ux = from ? from[0] : (x + this.scroll.scrollLeft - this.left) / this.s; const uy = from ? from[1] : (y + this.scroll.scrollTop) / this.s;
    this.zoom = z; this.scale(this.base * z); this.scroll.scrollLeft = ux * this.s + this.left - x; this.scroll.scrollTop = uy * this.s - y; this.look();
  }
  settle() { clearTimeout(this.later); this.later = setTimeout(() => { this.repaint(); this.onZoom?.(this.zoom); }, 120); }

  // ---- Pintura: o papel é cortado em quadros e só os que aparecem ocupam memória ----
  place(c, i) { Object.assign(c.style, { top: `${i * TILE * this.s}px`, width: `${W * this.s}px`, height: `${TILE * this.s}px` }); }
  look() {
    if (!this.s) return; const a = Math.max(0, Math.floor((this.scroll.scrollTop - 200) / (TILE * this.s))); const b = Math.min(Math.ceil(this.h / TILE) - 1, Math.floor((this.scroll.scrollTop + (this.view || 800) + 200) / (TILE * this.s)));
    for (const [i, c] of this.cells) if (i < a - 1 || i > b + 1) { c.width = 0; c.remove(); this.cells.delete(i); }
    for (let i = a; i <= b; i++) if (!this.cells.has(i)) { const c = document.createElement('canvas'); this.cells.set(i, c); this.place(c, i); this.tiles.append(c); this.fill(i); }
  }
  ctx(i) { const c = this.cells.get(i); const k = c.width / W; const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, -i * TILE * k); return g; }
  fill(i) {
    const c = this.cells.get(i); if (!c) return; const k = Math.min(4.5, this.s * Math.min(3, devicePixelRatio || 1)); c.width = Math.round(W * k); c.height = Math.round(TILE * k);
    paintAll(this.ctx(i), this.strokes, isDark(), i * TILE, (i + 1) * TILE);
  }
  repaint(boxes) { for (const i of this.cells.keys()) if (!boxes || boxes.some((b) => b[3] >= i * TILE && b[1] <= (i + 1) * TILE)) this.fill(i); }
  stamp(s) { if (s.t === 2) { this.repaint([s.box]); return; } const dark = isDark(); for (const i of this.cells.keys()) if (s.box[3] >= i * TILE && s.box[1] <= (i + 1) * TILE) paint(this.ctx(i), s, dark); }
  drawLive() {
    this.frame = 0; const g = this.live.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.live.width, this.live.height); if (!this.cur) return;
    const k = this.s * this.dpr; g.setTransform(k, 0, 0, k, (this.left - this.scroll.scrollLeft) * this.dpr, -this.scroll.scrollTop * this.dpr); paint(g, this.cur, isDark());
  }
  tick() { if (!this.frame) this.frame = requestAnimationFrame(() => this.drawLive()); }

  // ---- Conteúdo ----
  load(strokes) { this.strokes = strokes; this.cur = null; this.grow(); this.repaint(); }
  change({ add = [], del = [] }) {
    const gone = new Set(del.map((s) => s.n)); if (gone.size) this.strokes = this.strokes.filter((s) => !gone.has(s.n));
    if (add.length) this.strokes = [...this.strokes, ...add].sort((a, b) => a.n - b.n);
    this.repaint([...add, ...del].map((s) => s.box)); this.grow();
  }

  // ---- Dedo, caneta e mouse ----
  at(e) { return [(e.clientX - this.rect.left + this.scroll.scrollLeft - this.left) / this.s, (e.clientY - this.rect.top + this.scroll.scrollTop) / this.s]; }
  down(e) {
    if (!this.drawing || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault(); cancelAnimationFrame(this.coast); this.rect = this.scroll.getBoundingClientRect(); try { this.scroll.setPointerCapture(e.pointerId); } catch { /* ponteiro já solto */ }
    if (document.activeElement === this.text) this.text.blur();
    if (e.pointerType === 'touch') {
      if (this.penId != null) return; // a mão apoiada não desenha nem move enquanto a caneta escreve
      this.fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (this.fingers.size === 2) { this.drop(); this.grab(); return; }
      if (this.fingers.size > 2) return;
      if (!this.finger) { this.pan = { x: e.clientX, y: e.clientY, l: this.scroll.scrollLeft, t: this.scroll.scrollTop, track: new Tracker() }; this.pan.track.add(e.clientX, e.clientY); return; }
    } else if (e.pointerType === 'pen') { this.penId = e.pointerId; this.fingers.clear(); this.pan = null; this.pinch = null; this.drop(); this.onPen?.(); }
    this.id = e.pointerId; const [x, y] = this.at(e);
    if (this.tool.t === 'borracha' || (e.pointerType === 'pen' && (e.buttons & 34))) { this.cutting = []; this.last = [x, y]; this.cut(x, y); return; }
    this.pressure = e.pointerType === 'pen' && e.pressure ? e.pressure : 0.5; this.when = e.timeStamp;
    this.cur = { n: this.next(), t: this.tool.t, c: this.tool.c, w: this.tool.w, p: [x, y, this.pressure] }; this.tick();
  }
  next() { this.stampNo = Math.max(Date.now(), (this.stampNo || 0) + 1, (this.strokes.at(-1)?.n || 0) + 1); return this.stampNo; }
  move(e) {
    if (!this.drawing) return;
    if (this.fingers.has(e.pointerId)) {
      this.fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (this.pinch) { const [a, b] = [...this.fingers.values()]; const mx = (a[0] + b[0]) / 2 - this.rect.left; const my = (a[1] + b[1]) / 2 - this.rect.top; this.scaleTo(this.pinch.z * (Math.hypot(a[0] - b[0], a[1] - b[1]) / this.pinch.d), mx, my, this.pinch.u); return; }
      if (this.pan) { this.scroll.scrollLeft = this.pan.l + this.pan.x - e.clientX; this.scroll.scrollTop = this.pan.t + this.pan.y - e.clientY; this.pan.track.add(e.clientX, e.clientY); return; }
    }
    if (e.pointerId !== this.id || (!this.cur && !this.cutting)) return;
    const list = e.getCoalescedEvents?.() || []; for (const ev of list.length ? list : [e]) this.point(ev);
    if (this.cur) this.tick();
  }
  point(e, end) {
    let [x, y] = this.at(e);
    if (this.cutting) { const [a, b] = this.last; const n = Math.ceil(Math.hypot(x - a, y - b) / 5) || 1; for (let i = 1; i <= n; i++) this.cut(a + ((x - a) * i) / n, b + ((y - b) * i) / n); this.last = [x, y]; return; }
    const p = this.cur.p; const px = p.at(-3); const py = p.at(-2); const far = Math.hypot(x - px, y - py); if (far < (end ? 0.3 : 1)) return;
    if (!end) { x = px + (x - px) * 0.7; y = py + (y - py) * 0.7; } // tira o tremor
    const pen = e.pointerType === 'pen' && e.pressure; const aim = pen ? e.pressure : Math.max(0.3, Math.min(0.8, 0.8 - (far / Math.max(1, e.timeStamp - this.when)) * 0.28));
    this.pressure += (aim - this.pressure) * (pen ? 0.6 : 0.22); this.when = e.timeStamp; p.push(x, y, this.pressure);
  }
  cut(x, y) {
    const r = 9 / Math.max(1, this.zoom ** 0.5); const hit = this.strokes.filter((s) => touches(s, x, y, r)); if (!hit.length) return;
    const gone = new Set(hit); this.strokes = this.strokes.filter((s) => !gone.has(s)); this.cutting.push(...hit); this.repaint(hit.map((s) => s.box));
  }
  up(e, cancelled) {
    const was = this.fingers.delete(e.pointerId); if (e.pointerId === this.penId) this.penId = null;
    if (this.pinch) { if (this.fingers.size < 2) { this.pinch = null; this.settle(); this.id = null; } return; }
    if (this.pan && was) { const [vx, vy] = this.pan.track.velocity(); this.pan = null; if (!reduced()) this.glide(-vx, -vy); return; }
    if (e.pointerId !== this.id) return; this.id = null;
    if (this.cutting) { const del = this.cutting; this.cutting = null; if (del.length) { this.onInk({ add: [], del }); this.grow(); } return; }
    if (!this.cur) return; if (!cancelled) this.point(e, true);
    const s = finish(this.cur); this.cur = null; this.tick(); this.strokes.push(s); this.stamp(s); this.onInk({ add: [s], del: [] }); this.grow();
  }
  // Segundo dedo: o risco que começava era o início de uma pinça.
  drop() { if (this.cutting?.length) { this.onInk({ add: [], del: this.cutting }); } this.cutting = null; if (this.cur) { this.cur = null; this.tick(); } this.pan = null; }
  grab() { const [a, b] = [...this.fingers.values()]; const mx = (a[0] + b[0]) / 2 - this.rect.left; const my = (a[1] + b[1]) / 2 - this.rect.top; this.pinch = { d: Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])), z: this.zoom, u: [(mx + this.scroll.scrollLeft - this.left) / this.s, (my + this.scroll.scrollTop) / this.s] }; }
  glide(vx, vy) {
    let t = performance.now(); let [x, y] = [this.scroll.scrollLeft, this.scroll.scrollTop];
    const step = (now) => { const dt = Math.min(40, now - t); t = now; x += (vx * dt) / 1000; y += (vy * dt) / 1000; const k = 0.998 ** dt; vx *= k; vy *= k; this.scroll.scrollLeft = x; this.scroll.scrollTop = y; if (Math.hypot(vx, vy) > 12) this.coast = requestAnimationFrame(step); };
    if (Math.hypot(vx, vy) > 60) this.coast = requestAnimationFrame(step);
  }
}
