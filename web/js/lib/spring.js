// Molas no estilo Apple: amortecimento (1 = sem balanço) e resposta (segundos).
// Cada novo destino parte da posição e da velocidade atuais, então dá para
// interromper e inverter o movimento a qualquer instante.
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Spring {
  constructor(value, onUpdate) {
    this.value = value; this.velocity = 0; this.target = value; this.onUpdate = onUpdate; this.frame = 0;
  }
  set(value) { this.stop(); this.value = value; this.target = value; this.velocity = 0; this.onUpdate(value); }
  stop() { cancelAnimationFrame(this.frame); this.frame = 0; }
  to(target, { velocity = this.velocity, damping = 1, response = 0.35, onRest } = {}) {
    this.stop();
    this.target = target;
    if (reduced()) { this.set(target); onRest?.(); return; }
    const x0 = this.value - target; const v0 = velocity; const w = (2 * Math.PI) / response; const z = Math.min(1, damping);
    const start = performance.now();
    const at = (t) => {
      if (z === 1) { const b = v0 + w * x0; const e = Math.exp(-w * t); return [(x0 + b * t) * e, (b - w * (x0 + b * t)) * e]; }
      const wd = w * Math.sqrt(1 - z * z); const b = (v0 + z * w * x0) / wd; const e = Math.exp(-z * w * t); const c = Math.cos(wd * t); const s = Math.sin(wd * t);
      return [e * (x0 * c + b * s), e * ((b * wd - z * w * x0) * c - (x0 * wd + z * w * b) * s)];
    };
    const step = (now) => {
      const t = Math.max(0, (now - start) / 1000);
      const [x, v] = at(t);
      if ((Math.abs(x) < 0.3 && Math.abs(v) < 8) || t > 4) { this.frame = 0; this.value = target; this.velocity = 0; this.onUpdate(target); onRest?.(); return; }
      this.value = target + x; this.velocity = v; this.onUpdate(this.value);
      this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }
}

export const project = (velocity, rate = 0.998) => ((velocity / 1000) * rate) / (1 - rate);
export const rubberband = (over, size, k = 0.55) => (over * size * k) / (size + k * Math.abs(over));

// Velocidade a partir dos últimos movimentos do dedo (px/s).
export class Tracker {
  constructor() { this.points = []; }
  add(x, y, t = performance.now()) { this.points.push([x, y, t]); while (this.points.length > 2 && t - this.points[0][2] > 90) this.points.shift(); }
  velocity(now = performance.now()) {
    const a = this.points[0]; const b = this.points.at(-1);
    if (!a || a === b || now - b[2] > 80) return [0, 0];
    const dt = Math.max(1, b[2] - a[2]) / 1000;
    return [(b[0] - a[0]) / dt, (b[1] - a[1]) / dt];
  }
}
export const buzz = (ms = 8) => { try { navigator.vibrate?.(ms); } catch { /* sem vibração */ } };
