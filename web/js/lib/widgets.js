import { html, useState, useRef, useEffect, Btn, IconBtn, cx, Card } from './ui.js';
import { all, get, add, set, setPrefs } from './store.js';
import { Spring, buzz, reduced } from './spring.js';
import { today, addMonths, monthOf } from './dates.js';
import { dayOf, setDay, MOODS, waterPrefs, slept, hours, sleepGoal, minutesOf, focusGoal, focusOn } from './day.js';
import { openForm } from './form.js';
import * as focus from './focus.js';

// ---- Carinhas ----
const MOUTH = ['M8 17.2c1-2 2.4-2.9 4-2.9s3 .9 4 2.9', 'M8.4 16.4c1-1.1 2.2-1.6 3.6-1.6s2.6.5 3.6 1.6', 'M8.6 15.7h6.8', 'M8.2 14.6c1 1.4 2.3 2.1 3.8 2.1s2.8-.7 3.8-2.1', 'M7.4 13.8h9.2c-.4 2.6-2.2 4.1-4.6 4.1s-4.2-1.5-4.6-4.1Z'];
export const Face = ({ n, size = 28 }) => html`<svg class=${`face face-${n}`} width=${size} height=${size} viewBox="0 0 24 24" aria-hidden="true"><circle class="face-bg" cx="12" cy="12" r="11" />${n === 1 ? html`<path d="M6.8 10.2l2.6.9M17.2 10.2l-2.6.9" />` : n === 5 ? html`<path d="M7 10.4c.5-1.3 2.1-1.3 2.6 0M14.4 10.4c.5-1.3 2.1-1.3 2.6 0" />` : html`<g class="eyes"><circle cx="8.5" cy="10" r="1.15" /><circle cx="15.5" cy="10" r="1.15" /></g>`}<path class=${n === 5 ? 'grin' : ''} d=${MOUTH[n - 1]} /></svg>`;
export function MoodPicker({ date = today(), size = 38 }) {
  const mood = dayOf(date).mood;
  return html`<div class="moods" role="radiogroup" aria-label="Como estou">${MOODS.map((label, i) => html`<button type="button" role="radio" aria-checked=${mood === i + 1 ? 'true' : 'false'} aria-label=${label} title=${label} onClick=${() => { buzz(); setDay(date, { mood: mood === i + 1 ? null : i + 1 }); }}><${Face} n=${i + 1} size=${size} /></button>`)}</div>`;
}

// ---- Três anéis, um dentro do outro ----
export function Rings({ rings, size = 170 }) {
  return html`<div class="rings3"><svg width=${size} height=${size} viewBox="0 0 120 120" role="img" aria-label=${rings.map((r) => `${r.label}: ${r.text}`).join(', ')}>${rings.map((r, i) => { const R = 52 - i * 14; const C = 2 * Math.PI * R; const p = Math.max(0, Math.min(1, r.value)); return html`<g style=${{ '--accent': `var(--c${r.color})` }}><circle cx="60" cy="60" r=${R} /><circle class="on" cx="60" cy="60" r=${R} stroke-dasharray=${`${C * p} ${C}`} stroke-opacity=${p ? 1 : 0} transform="rotate(-90 60 60)" /></g>`; })}</svg>
    <ul>${rings.map((r) => html`<li><i class="dot" style=${{ '--accent': `var(--c${r.color})` }}></i><span>${r.label}</span><b class="num">${r.text}</b></li>`)}</ul></div>`;
}

// ---- Foco ----
export function FocusCard() {
  const s = focus.useFocus(); const [min, setMin] = useState(25); const [what, setWhat] = useState(''); const left = focus.left(); const R = 52; const C = 2 * Math.PI * R; const total = (s?.min || min) * 60; const p = s ? left / total : 1; const done = focusOn(today());
  const tasks = all('task').filter((t) => !t.done).slice(0, 40).map((t) => t.title);
  return html`<${Card} title=${s?.kind === 'pausa' ? 'Pausa' : 'Foco'} note=${done ? `${done} min hoje` : null} cls="focus-card"><div class="focus-dial"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r=${R} /><circle class="on" cx="60" cy="60" r=${R} stroke-dasharray=${`${C * p} ${C}`} transform="rotate(-90 60 60)" /></svg><b class="num" role="timer" aria-label=${`Faltam ${Math.ceil((s ? left : min * 60) / 60)} minutos`}>${focus.clockText(s ? left : min * 60)}</b></div>
    ${s ? html`${s.label && html`<p class="focus-what">${s.label}</p>`}<div class="toolbar center"><${Btn} icon=${s.paused != null ? 'play' : 'pause'} onClick=${focus.pause}>${s.paused != null ? 'Voltar' : 'Pausar'}<//><${Btn} onClick=${focus.stop}>Parar<//></div>`
      : html`<div class="chips center" role="radiogroup" aria-label="Duração">${[15, 25, 45].map((m) => html`<button type="button" role="radio" aria-checked=${m === min ? 'true' : 'false'} onClick=${() => setMin(m)}>${m} min</button>`)}</div><input list="focus-tasks" value=${what} placeholder="No que vai focar? (opcional)" aria-label="No que vai focar" onInput=${(e) => setWhat(e.target.value)} /><datalist id="focus-tasks">${tasks.map((t) => html`<option value=${t}></option>`)}</datalist><${Btn} kind="primary" icon="play" onClick=${() => focus.start({ min, label: what.trim() || undefined })}>Começar<//>`}<//>`;
}
export const focusRing = () => { const m = focusOn(today()); return { label: 'Foco', value: m / focusGoal(), text: `${m}/${focusGoal()} min`, color: 2 }; };

// ---- Copo de água ----
export function WaterCard({ big }) {
  const now = today(); const ml = dayOf(now).water || 0; const w = waterPrefs(); const path = useRef(); const spring = useRef(null);
  const draw = (v) => {
    if (!path.current) return; const top = 112 - Math.min(1.02, v / 1000) * 96; const amp = reduced() ? 0 : Math.min(5, Math.abs(spring.current?.velocity || 0) / 160); let d = `M0 ${top}`;
    for (let x = 0; x <= 90; x += 6) d += `L${x} ${(top + Math.sin(x / 11 + v / 26) * amp).toFixed(2)}`;
    path.current.setAttribute('d', `${d}V124H0Z`);
  };
  if (!spring.current) spring.current = new Spring((ml / w.goal) * 1000, draw);
  useEffect(() => { draw(spring.current.value); spring.current.to((ml / w.goal) * 1000, { response: 0.7, damping: 0.75 }); }, [ml, w.goal]);
  useEffect(() => () => spring.current.stop(), []);
  const pour = (n) => { buzz(); setDay(now, { water: Math.max(0, (dayOf(now).water || 0) + n) || null }); };
  const edit = () => openForm({ title: 'Água', value: w, fields: [{ k: 'goal', label: 'Meta por dia', type: 'number', unit: 'ml', step: 50, min: 100, required: true, check: (x) => (x < 100 ? 'Coloque a meta em ml.' : null) }, { k: 'cup', label: 'Meu copo', type: 'number', unit: 'ml', step: 10, min: 10, required: true, half: true }, { k: 'bottle', label: 'Minha garrafa', type: 'number', unit: 'ml', step: 10, min: 10, required: true, half: true }], onSave: (v) => { setPrefs({ water: { goal: v.goal, cup: v.cup, bottle: v.bottle } }); } });
  const L = (n) => `${(n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} L`;
  return html`<${Card} title="Água" action=${html`<${IconBtn} icon="settings" label="Meta e tamanho do copo" onClick=${edit} />`}><div class=${cx('water', big && 'big')}><button type="button" class="press" aria-label="Encher mais um copo" onClick=${() => pour(w.cup)}><svg viewBox="0 0 90 124" aria-hidden="true"><defs><clipPath id="glass"><path d="M8 6h74l-8 104c-.6 5-3.500 8-8.500 8H24.500c-5 0-7.900-3-8.500-8Z" /></clipPath></defs><g clip-path="url(#glass)"><rect class="w-air" width="90" height="124" /><path class="w-water" ref=${path} /></g><path class="w-rim" d="M8 6h74l-8 104c-.6 5-3.500 8-8.500 8H24.500c-5 0-7.900-3-8.500-8Z" /></svg></button>
    <div class="grow"><p class="big-n"><b>${L(ml)}</b> de ${L(w.goal)}</p><p class="muted small">${ml >= w.goal ? 'Meta batida.' : `Faltam ${Math.ceil((w.goal - ml) / w.cup)} ${Math.ceil((w.goal - ml) / w.cup) === 1 ? 'copo' : 'copos'}.`}</p><div class="toolbar tight"><${Btn} small icon="plus" onClick=${() => pour(w.cup)}>Copo<//><${Btn} small icon="plus" onClick=${() => pour(w.bottle)}>Garrafa<//><${IconBtn} icon="minus" label="Tirar um copo" disabled=${!ml} onClick=${() => pour(-w.cup)} /></div></div></div><//>`;
}

// ---- Roda da vida ----
export const WHEEL = [['saude', 'Saúde'], ['mente', 'Mente'], ['estudos', 'Estudos'], ['dinheiro', 'Dinheiro'], ['casa', 'Casa'], ['familia', 'Família e amigos'], ['amor', 'Amor'], ['lazer', 'Lazer']];
export function WheelCard({ title = 'Roda do equilíbrio' }) {
  const ym = monthOf(today()); const id = `wh-${ym}`; const saved = get(id)?.scores; const past = saved ? get(`wh-${addMonths(ym, -1)}`)?.scores : all('wheel').sort((a, b) => (a.month < b.month ? 1 : -1))[0]?.scores;
  const [live, setLive] = useState(null); const scores = live || saved || {}; const R = 92; const cx0 = 150; const cy0 = 132; const step = (2 * Math.PI) / 8; const svg = useRef();
  const xy = (r, a) => [cx0 + r * Math.sin(a), cy0 - r * Math.cos(a)];
  const wedge = (i, r) => { const [x1, y1] = xy(r, i * step + 0.02); const [x2, y2] = xy(r, (i + 1) * step - 0.02); return `M${cx0} ${cy0}L${x1} ${y1}A${r} ${r} 0 0 1 ${x2} ${y2}Z`; };
  const save = (s) => (get(id) ? set(id, { scores: s }) : add('wheel', { month: ym, scores: s }, id));
  const down = (e) => {
    if (e.button) return; const el = e.currentTarget; el.setPointerCapture(e.pointerId); const box = svg.current.getBoundingClientRect(); const k = 300 / box.width;
    const at = (ev) => [(ev.clientX - box.left) * k - cx0, (ev.clientY - box.top) * k - cy0]; const [x, y] = at(e); const i = Math.floor(((Math.atan2(x, -y) + 2 * Math.PI) % (2 * Math.PI)) / step) % 8; let next = scores; let lastV = -1;
    const put = (ev) => { const [px, py] = at(ev); const v = Math.max(0, Math.min(10, Math.round((Math.hypot(px, py) / R) * 10))); if (v !== lastV) { lastV = v; buzz(4); next = { ...scores, [WHEEL[i][0]]: v }; setLive(next); } };
    put(e); const up = () => { el.removeEventListener('pointermove', put); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); save(next); setLive(null); };
    el.addEventListener('pointermove', put); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  };
  const keys = (e, k) => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); save({ ...scores, [k]: Math.max(0, Math.min(10, (scores[k] || 0) + d)) }); };
  const set8 = WHEEL.filter(([k]) => scores[k] != null); const low = [...set8].sort((a, b) => scores[a[0]] - scores[b[0]])[0];
  return html`<${Card} title=${title}><svg class="wheel" ref=${svg} viewBox="0 0 300 264" role="group" aria-label=${title}>
    ${[2, 4, 6, 8, 10].map((n) => html`<circle class="w-grid" cx=${cx0} cy=${cy0} r=${(n / 10) * R} />`)}
    ${WHEEL.map(([k], i) => html`${past?.[k] != null && html`<path class="w-past" d=${wedge(i, (past[k] / 10) * R)} />`}${scores[k] > 0 && html`<path class="w-now" style=${{ '--accent': `var(--c${i})` }} d=${wedge(i, (scores[k] / 10) * R)} />`}`)}
    ${WHEEL.map(([k, l], i) => { const a = (i + 0.5) * step; const [x, y] = xy(R + 12, a); const s = Math.sin(a); return html`<g class="w-tag" role="slider" tabindex="0" aria-label=${l} aria-valuemin="0" aria-valuemax="10" aria-valuenow=${scores[k] || 0} onKeyDown=${(e) => keys(e, k)}><text x=${x} y=${y + (Math.cos(a) > 0 ? -2 : 9)} text-anchor=${s > 0.2 ? 'start' : s < -0.2 ? 'end' : 'middle'}>${l === 'Família e amigos' ? 'Família' : l} <tspan>${scores[k] ?? ''}</tspan></text></g>`; })}
    <circle class="w-hit" cx=${cx0} cy=${cy0} r=${R + 4} onPointerDown=${down} /></svg>
    <p class="hint center-text">${!set8.length ? 'Toque ou arraste do centro para fora: 0 é ruim, 10 é ótimo.' : set8.length < 8 ? `Faltam ${8 - set8.length} áreas.` : `${low[1]} é a área que mais pede atenção neste mês.`}${past && saved ? ' A sombra é o mês passado.' : ''}</p><//>`;
}

// ---- Sono: relógio de 24 horas com meia-noite em cima ----
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export function SleepCard() {
  const now = today(); const x = dayOf(now); const [live, setLive] = useState(null); const v = live || { bed: x.bed ? minutesOf(x.bed) : 1380, wake: x.wake ? minutesOf(x.wake) : 420 }; const known = live || x.bed; const total = (v.wake - v.bed + 1440) % 1440; const R = 78; const svg = useRef();
  const pt = (m, r = R) => { const a = (m / 1440) * 2 * Math.PI; return [100 + r * Math.sin(a), 100 - r * Math.cos(a)]; }; const [bx, by] = pt(v.bed); const [wx, wy] = pt(v.wake);
  const save = (n) => setDay(now, { bed: hhmm(n.bed), wake: hhmm(n.wake) });
  const down = (e, part) => {
    if (e.button) return; e.preventDefault(); const el = e.currentTarget; el.setPointerCapture(e.pointerId); const box = svg.current.getBoundingClientRect(); const ang = (ev) => ((Math.atan2(ev.clientX - box.left - box.width / 2, -(ev.clientY - box.top - box.height / 2)) / (2 * Math.PI)) * 1440 + 1440) % 1440;
    const from = ang(e); let next = v;
    const move = (ev) => { const d = ang(ev) - from; const r = (n) => ((Math.round((n + d) / 5) * 5) % 1440 + 1440) % 1440; const n = { bed: part === 'wake' ? v.bed : r(v.bed), wake: part === 'bed' ? v.wake : r(v.wake) }; const len = (n.wake - n.bed + 1440) % 1440; if (len < 30 || len > 1080) return; next = n; setLive(n); };
    const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); save(next); setLive(null); };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  };
  const keys = (e, part) => { const d = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5 }[e.key]; if (!d) return; e.preventDefault(); save({ ...v, [part]: (v[part] + d + 1440) % 1440 }); };
  const goal = () => openForm({ title: 'Meta de sono', value: { h: sleepGoal() / 60 }, fields: [{ k: 'h', label: 'Quantas horas por noite', type: 'number', unit: 'h', step: 0.5, min: 1, max: 16, required: true, check: (n) => (n < 1 || n > 16 ? 'De 1 a 16.' : null) }], onSave: (n) => { setPrefs({ sleepGoal: Math.round(n.h * 60) }); } });
  return html`<${Card} title="Sono" action=${html`<${IconBtn} icon="settings" label="Meta de sono" onClick=${goal} />`}><div class=${cx('sleep', !known && 'idle')}><svg ref=${svg} viewBox="0 0 200 200" role="group" aria-label="Relógio do sono"><circle class="s-track" cx="100" cy="100" r=${R} />${Array.from({ length: 24 }, (_, i) => { const [a, b] = pt(i * 60, 62); const [c, d] = pt(i * 60, i % 6 ? 59 : 56); return html`<line x1=${a} y1=${b} x2=${c} y2=${d} />`; })}${[[0, '0h'], [360, '6h'], [720, '12h'], [1080, '18h']].map(([m, l]) => { const [a, b] = pt(m, 47); return html`<text x=${a} y=${b + 3} text-anchor="middle">${l}</text>`; })}
    <path class="s-arc" d=${`M${bx} ${by}A${R} ${R} 0 ${total > 720 ? 1 : 0} 1 ${wx} ${wy}`} onPointerDown=${(e) => down(e, 'both')} />
    ${[['bed', bx, by, 'Dormi às'], ['wake', wx, wy, 'Acordei às']].map(([k, a, b, l]) => html`<g class="s-knob" role="slider" tabindex="0" aria-label=${l} aria-valuemin="0" aria-valuemax="1439" aria-valuenow=${v[k]} aria-valuetext=${hhmm(v[k])} onPointerDown=${(e) => down(e, k)} onKeyDown=${(e) => keys(e, k)}><circle cx=${a} cy=${b} r="18" class="s-touch" /><circle cx=${a} cy=${b} r="11" /><path transform=${`translate(${a - 5} ${b - 5}) scale(.42)`} d=${k === 'bed' ? 'M21 12.800A9 9 0 1 1 11.200 3a7 7 0 0 0 9.800 9.800z' : 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 1v2M12 21v2M4 12H2M22 12h-2M5 5l1 1M18 18l1 1M5 19l1-1M18 6l1-1'} /></g>`)}</svg>
    <div class="grow"><p class="big-n"><b>${hours(total)}</b></p><p class="muted small">${known ? `Das ${hhmm(v.bed)} às ${hhmm(v.wake)}` : 'Arraste a lua e o sol para a hora em que dormiu e acordou.'}</p>${known ? html`<p class="small">${slept(live ? { bed: hhmm(v.bed), wake: hhmm(v.wake) } : x) >= sleepGoal() ? 'Na meta.' : `Meta de ${hours(sleepGoal())}.`}</p>` : html`<${Btn} small onClick=${() => save(v)}>Foi isso mesmo<//>`}</div></div><//>`;
}
