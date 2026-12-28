// O ano como uma fita em forma de infinito: janeiro começa na ponta esquerda e dezembro volta a ela.
import { html, useState, useRef, useMemo, useWidth } from './ui.js';
import { Spring } from './spring.js';
import { agenda } from './agenda.js';
import { today, dayOfYear, yearDays, addDays, fmtDay, MONTHS3, iso, countdown } from './dates.js';

function geometry(W) {
  const compact = W < 480;
  const a = W / 2 - (compact ? 31 : 40); const k = compact ? 1.12 : 0.92;
  const cy = a * 0.3536 * k + (compact ? 27 : 34); const H = cy * 2;
  const N = 720; const pts = []; let length = 0;
  for (let i = 0; i <= N; i++) {
    const t = Math.PI + (i / N) * 2 * Math.PI; const d = 1 + Math.sin(t) ** 2;
    const p = { x: W / 2 + (a * Math.cos(t)) / d, y: cy - (a * k * Math.sin(t) * Math.cos(t)) / d };
    if (i) length += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y);
    p.s = length; pts.push(p);
  }
  const at = (f) => {
    const s = Math.max(0, Math.min(1, f)) * length; let lo = 0; let hi = N;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (pts[mid].s <= s) lo = mid; else hi = mid; }
    const A = pts[lo]; const B = pts[hi]; const r = (s - A.s) / (B.s - A.s || 1); const len = Math.hypot(B.x - A.x, B.y - A.y) || 1;
    return { x: A.x + (B.x - A.x) * r, y: A.y + (B.y - A.y) * r, nx: (B.y - A.y) / len, ny: -(B.x - A.x) / len };
  };
  const path = (from, to) => { const n = Math.max(2, Math.ceil((to - from) * 260)); let d = ''; for (let i = 0; i <= n; i++) { const p = at(from + ((to - from) * i) / n); d += `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`; } return d; };
  return { W, H, a, cy, at, path, compact, stroke: compact ? 12 : 17 };
}

// Março, abril, setembro e outubro passam pelo cruzamento: o nome fica do lado de fora dele.
const AWAY = { 3: 4, 4: 26, 9: 4, 10: 26 };

export function Ribbon() {
  const [box, W] = useWidth(820); const [look, setLook] = useState(null);
  const now = today(); const year = Number(now.slice(0, 4)); const total = yearDays(year); const day = dayOfYear(now);
  const g = useMemo(() => (W ? geometry(W) : null), [W]);
  const f = (d) => (d - 0.5) / total;
  const marks = agenda(`${year}-01-01`, `${year}-12-31`, { routine: false, tasks: false, bills: false, spans: false });
  const own = marks.filter((m) => m.type !== 'feriado');
  const knob = useRef(null);
  if (!knob.current) knob.current = new Spring(day, (v) => setLook((l) => ({ ...(l || {}), v })));
  const shown = look?.v ?? day;
  const scrub = (e) => {
    if (e.button) return;
    const svg = e.currentTarget; const rect = svg.getBoundingClientRect(); const s = knob.current; s.stop();
    svg.setPointerCapture(e.pointerId);
    const nearest = (ev, prev) => {
      const x = ev.clientX - rect.left; const y = ev.clientY - rect.top; let best = 1; let score = Infinity;
      for (let d = 1; d <= total; d++) {
        const p = g.at(f(d)); const jump = prev == null ? 0 : Math.min(Math.abs(d - prev), 40) * 0.5; // no cruzamento, segue na mesma volta
        const m = Math.hypot(p.x - x, p.y - y) + jump;
        if (m < score) { score = m; best = d; }
      }
      return best;
    };
    let current = nearest(e, null); let active = e.pointerType === 'mouse'; const sx = e.clientX;
    const show = () => { s.value = current; s.velocity = 0; setLook({ v: current, day: current }); };
    if (active) show();
    const move = (ev) => { if (!active) { if (Math.abs(ev.clientX - sx) < 6) return; active = true; } current = nearest(ev, current); show(); };
    const up = (ev) => {
      svg.removeEventListener('pointermove', move); svg.removeEventListener('pointerup', up); svg.removeEventListener('pointercancel', up);
      if (!active && ev.type === 'pointerup') show();
      setTimeout(() => { if (!svg.isConnected) return; s.to(day, { response: 0.55, onRest: () => setLook(null) }); }, 1100);
    };
    svg.addEventListener('pointermove', move); svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  };
  const sel = look?.day ? addDays(`${year}-01-01`, look.day - 1) : null;
  const what = sel ? marks.filter((m) => m.date === sel).map((m) => m.title) : [];
  const next = own.find((m) => m.date >= now);
  const pos = g && g.at(f(Math.max(1, Math.min(total, shown))));
  const hole = g && g.a * 0.53;
  return html`<section class="card ribbon" ref=${box} aria-label=${`Dia ${day} de ${total} de ${year}`}>
    ${g && html`<svg width=${g.W} height=${g.H} viewBox=${`0 0 ${g.W} ${g.H}`} onPointerDown=${scrub} role="img" aria-label=${`Fita do ano de ${year}, hoje é o dia ${day}`}>
      <defs><linearGradient id="rib" gradientUnits="userSpaceOnUse" x1="0" x2=${g.W} y1="0" y2="0"><stop class="rib-a" offset="0" /><stop class="rib-b" offset="1" /></linearGradient></defs>
      <g fill="none" stroke-width=${g.stroke} stroke-linecap="round" stroke-linejoin="round">
        <path class="rib-track" d=${g.path(0, 1)} />
        <path stroke="url(#rib)" d=${g.path(0, f(day))} />
        <path class="rib-gap" stroke-width=${g.stroke + 7} stroke-linecap="butt" d=${g.path(0.728, 0.772)} />
        <path class="rib-track" stroke-linecap="butt" d=${g.path(0.722, 0.778)} />
        ${f(day) > 0.722 && html`<path stroke="url(#rib)" stroke-linecap="butt" d=${g.path(0.716, Math.min(0.784, f(day)))} />`}
      </g>
      ${MONTHS3.map((m, i) => { const p = g.at(f(dayOfYear(iso(year, i + 1, AWAY[i + 1] || 15)))); const out = p.y <= g.cy ? -1 : 1; const s = Math.sign(p.ny || 1) === out ? 1 : -1; const off = g.stroke / 2 + 5 + Math.abs(p.nx) * 11 + Math.abs(p.ny) * 6; return html`<text class=${i + 1 === Number(now.slice(5, 7)) ? 'on' : ''} x=${p.x + p.nx * s * off} y=${p.y + p.ny * s * off + 3.5} text-anchor="middle">${m}</text>`; })}
      ${own.map((m) => { const p = g.at(f(dayOfYear(m.date))); return html`<circle class="rib-mark" cx=${p.x} cy=${p.y} r=${g.compact ? 2.6 : 3.6} />`; })}
      <circle class="rib-knob" cx=${pos.x} cy=${pos.y} r=${g.stroke / 2 + 3.5} />
      ${[[-1, day, day === 1 ? 'dia vivido' : 'dias vividos'], [1, total - day, `para ${year + 1}`]].map(([side, n, label]) => html`<g text-anchor="middle"><text class="rib-n" x=${g.W / 2 + side * hole} y=${g.cy + (g.compact ? 2 : 4)}>${n}</text><text class="rib-l" x=${g.W / 2 + side * hole} y=${g.cy + (g.compact ? 15 : 22)}>${label}</text></g>`)}
    </svg>`}
    <p class="ribbon-text" aria-live="polite">${sel ? html`<b>${fmtDay(sel, now)}</b> ${what.length ? what.join(', ') : countdown(sel, now)}` : next ? html`Próxima data: <b>${next.title}</b>, ${countdown(next.date, now)}` : html`Arraste pela fita para ver cada dia do ano.`}</p>
  </section>`;
}
