import { h, html, render, useState, useEffect, useLayoutEffect, useRef, useMemo } from '../vendor/preact-htm.js';
import ICONS from './icon-paths.js';
import { subscribe, prefs } from './store.js';
import { AREAS } from './nav.js';
import { Spring, Tracker, project, rubberband, reduced, buzz } from './spring.js';
import { toasts, onToasts, dismiss } from './toast.js';

export { h, html, render, useState, useEffect, useLayoutEffect, useRef, useMemo };
export const cx = (...list) => list.filter(Boolean).join(' ');

export function useStore() {
  const [, tick] = useState(0);
  useEffect(() => subscribe(() => tick((n) => n + 1)), []);
}
export function useMedia(query) {
  const [on, setOn] = useState(() => matchMedia(query).matches);
  useEffect(() => { const m = matchMedia(query); const fn = () => setOn(m.matches); m.addEventListener('change', fn); return () => m.removeEventListener('change', fn); }, [query]);
  return on;
}
export const isWide = () => matchMedia('(min-width: 45rem)').matches;

// ---- Rotas (#/area/aba) ----
export const route = () => { const [area = 'inicio', tab = ''] = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch { return x; } }); return { area: area || 'inicio', tab }; };
export function go(path) {
  const target = `#/${path}`;
  const hadSheet = stack.length > 0;
  closeAll();
  if (location.hash === target) { scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }); return; }
  if (hadSheet) location.replace(target); else location.hash = target;
}

// ---- Peças pequenas ----
export const Icon = ({ name, size = 20, cls }) => html`<svg class=${cx('icon', cls)} width=${size} height=${size} viewBox="0 0 24 24" aria-hidden="true">${(ICONS[name] || ICONS.star).map(([tag, attrs]) => h(tag, attrs))}</svg>`;
export const Btn = ({ icon, children, kind = 'soft', cls, small, ...rest }) => html`<button type="button" ...${rest} class=${cx('btn', `btn-${kind}`, small && 'btn-small', cls)}>${icon && html`<${Icon} name=${icon} size=${small ? 16 : 18} />`}${children && html`<span>${children}</span>`}</button>`;
export const IconBtn = ({ icon, label, cls, size = 20, ...rest }) => html`<button type="button" ...${rest} class=${cx('icon-btn', cls)} aria-label=${label} title=${label}><${Icon} name=${icon} size=${size} /></button>`;

// Ícone de uma tela, com a cor pastel que a pessoa escolheu em Ajustes.
export const tint = (id) => prefs().icons?.[id];
export const AreaIcon = ({ id, size = 19, cls }) => { const a = AREAS.find((x) => x.id === id); const c = tint(id); return c == null ? html`<${Icon} name=${a.icon} size=${size} />` : html`<span class=${cx('pastel', cls)} style=${{ '--p': `var(--p${c})` }}><${Icon} name=${a.icon} size=${size - 2} /></span>`; };
export const Page = ({ title, sub, actions, children, cls }) => html`<div class=${cx('page', cls)}>
  <header class="page-head">${tint(route().area) != null && html`<${AreaIcon} id=${route().area} size=${26} cls="pastel-l" />`}<div class="grow"><h1>${title}</h1>${sub && html`<p class="sub">${sub}</p>`}</div>${actions && html`<div class="page-actions">${actions}</div>`}</header>
  ${children}</div>`;
export const Card = ({ title, count, note, hint, action, children, cls, accent, as = 'section', ...rest }) => h(as, { ...rest, class: cx('card', cls), style: accent != null ? { '--accent': `var(--c${accent})` } : undefined },
  (title || action) && html`<header class="card-head"><h2>${accent != null && html`<i class="dot"></i>`}${title}${count != null && html`<span class="count">${count}</span>`}</h2>${note && html`<span class="card-note">${note}</span>`}${action}</header>`,
  hint && html`<p class="hint card-hint">${hint}</p>`,
  children);
export const Empty = ({ icon = 'sparkles', title, text, children }) => html`<div class="empty"><span class="empty-icon"><${Icon} name=${icon} size=${24} /></span>${title && html`<strong>${title}</strong>`}${text && html`<p>${text}</p>`}${children}</div>`;
export const Chip = ({ children, color, cls, ...rest }) => html`<span ...${rest} class=${cx('chip', color != null && 'chip-color', cls)} style=${color != null ? { '--accent': `var(--c${color})` } : undefined}>${children}</span>`;

export function Tabs({ value, options, onChange, label }) {
  const box = useRef(); const [thumb, setThumb] = useState(null);
  useLayoutEffect(() => {
    const el = box.current.querySelector('[aria-selected=true]');
    if (!el) return undefined;
    const place = () => setThumb({ x: el.offsetLeft, w: el.offsetWidth });
    place();
    const scroller = box.current;
    if (el.offsetLeft < scroller.scrollLeft || el.offsetLeft + el.offsetWidth > scroller.scrollLeft + scroller.clientWidth) scroller.scrollTo({ left: el.offsetLeft - 24 });
    const watch = new ResizeObserver(place); watch.observe(el);
    return () => watch.disconnect();
  }, [value, options.length]);
  const keys = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!step) return;
    e.preventDefault();
    const i = options.findIndex(([v]) => v === value); const next = options[(i + step + options.length) % options.length];
    onChange(next[0]); requestAnimationFrame(() => box.current?.querySelector('[aria-selected=true]')?.focus());
  };
  return html`<div class="tabs" role="tablist" aria-label=${label} ref=${box} onKeyDown=${keys}>
    ${thumb && html`<i class="tabs-thumb" style=${{ width: `${thumb.w}px`, transform: `translateX(${thumb.x}px)` }}></i>`}
    ${options.map(([v, text, n]) => html`<button type="button" role="tab" key=${v} aria-selected=${v === value ? 'true' : 'false'} tabindex=${v === value ? 0 : -1} onClick=${() => onChange(v)}>${text}${n ? html`<small>${n}</small>` : null}</button>`)}</div>`;
}
export const Check = ({ on, onChange, label, round, color }) => html`<button type="button" role="checkbox" aria-checked=${on ? 'true' : 'false'} aria-label=${label} class=${cx('check', round && 'check-round')} style=${color != null ? { '--accent': `var(--c${color})` } : undefined} onClick=${(e) => { e.stopPropagation(); if (!on) buzz(); onChange(!on); }}><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.5l4.3 4.3 8.7-9.3" /></svg></i></button>`;
export const Switch = ({ on, onChange, label }) => html`<button type="button" role="switch" aria-checked=${on ? 'true' : 'false'} aria-label=${label} class="switch" onClick=${() => { buzz(); onChange(!on); }}><i></i></button>`;
export const Bar = ({ value, max = 1, color, label }) => { const p = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0; return html`<div class="bar" role="progressbar" aria-label=${label} aria-valuenow=${Math.round(p * 100)} aria-valuemin="0" aria-valuemax="100" style=${color != null ? { '--accent': `var(--c${color})` } : undefined}><i style=${{ transform: `scaleX(${p})` }}></i></div>`; };
export const Ring = ({ value, size = 56, color, children }) => { const r = 20; const c = 2 * Math.PI * r; const p = Math.max(0, Math.min(1, value || 0)); return html`<span class="ring" style=${{ width: `${size}px`, height: `${size}px`, ...(color != null ? { '--accent': `var(--c${color})` } : {}) }}><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r=${r} /><circle cx="24" cy="24" r=${r} class="ring-on" stroke-dasharray=${`${c * p} ${c}`} stroke-opacity=${p ? 1 : 0} /></svg><b>${children ?? `${Math.round(p * 100)}%`}</b></span>`; };
// Só chega a 100% quando chegou mesmo.
export const pct = (a, b) => (b > 0 ? (a >= b ? 100 : Math.min(99, Math.round((a / b) * 100))) : 0);
export function useWidth(max = Infinity) {
  const ref = useRef(); const [w, setW] = useState(0);
  useLayoutEffect(() => { const fit = () => setW(Math.min(max, Math.round(ref.current.clientWidth))); fit(); const o = new ResizeObserver(fit); o.observe(ref.current); return () => o.disconnect(); }, []);
  return [ref, w];
}
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export const starText = (n) => (n ? '★'.repeat(Math.floor(n)) + (n % 1 ? '½' : '') : '');
export const StarsView = ({ value }) => (value ? html`<span class="stars" role="img" aria-label=${`Nota ${String(value).replace('.', ',')} de 5`}>${starText(value)}</span>` : null);
export const Stars = ({ value = 0, onChange, label = 'Nota' }) => html`<div class="stars-input" role="radiogroup" aria-label=${label}>${[1, 2, 3, 4, 5].map((n) => html`<button type="button" key=${n} role="radio" aria-checked=${value >= n - 0.5 && value <= n ? 'true' : 'false'} aria-label=${`${n} de 5`} class=${value >= n ? 'full' : value === n - 0.5 ? 'half' : ''}
  onClick=${(e) => { const box = e.currentTarget.getBoundingClientRect(); const half = e.detail && e.clientX - box.left < box.width / 2; const v = half ? n - 0.5 : n; onChange(v === value ? 0 : v); }}><svg viewBox="0 0 24 24" aria-hidden="true"><path class="s-bg" d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z" /><path class="s-fg" d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z" /></svg></button>`)}</div>`;
export const Photo = ({ id, alt = '', cls }) => (id ? html`<img class=${cx('photo', cls)} src=${`/api/files/${id}`} alt=${alt} loading="lazy" />` : null);

// Capa sem foto: um desenho simples gerado pelo título, sempre o mesmo para o mesmo nome.
export function Cover({ id, title = '', cls }) {
  if (id) return html`<${Photo} id=${id} cls=${cx('cover', cls)} />`;
  let n = 7; for (const c of title) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  const a = n % 8; const b = (a + 1 + ((n >>> 4) % 6)) % 8;
  return html`<span class=${cx('cover', cls)} style=${{ '--a': `var(--c${a})`, '--b': `var(--c${b})` }} aria-hidden="true"><svg viewBox="0 0 40 58" preserveAspectRatio="xMidYMid slice">${n % 3 === 0 ? html`<circle cx=${12 + (n % 17)} cy="38" r=${10 + (n % 7)} />` : n % 3 === 1 ? html`<path d=${`M0 ${34 + (n % 9)} Q12 ${20 + (n % 8)} 22 ${38} T40 ${30 + (n % 6)} V58 H0Z`} />` : html`<path d=${`M${6 + (n % 8)} 58 V34 a${10} 10 0 0 1 20 0 V58Z`} />`}</svg></span>`;
}

// ---- Avisos ----
export function ToastHost() {
  const [, tick] = useState(0);
  useEffect(() => onToasts(() => tick((n) => n + 1)), []);
  return html`<div class="toasts" role="status" aria-live="polite">${toasts().map((t) => html`<div class=${cx('toast', `toast-${t.tone}`)} key=${t.id}><span>${t.text}</span>${t.action && html`<button type="button" onClick=${t.run}>${t.action}</button>`}<button type="button" class="toast-x" aria-label="Fechar aviso" onClick=${() => dismiss(t.id)}><${Icon} name="x" size=${16} /></button></div>`)}</div>`;
}

// ---- Folhas: sobem de baixo no celular, abrem a partir do botão no computador ----
let stack = [];
let nextId = 1;
let skipPop = 0;
const hostListeners = new Set();
const emitStack = () => hostListeners.forEach((fn) => fn());
let lastPress = null;
addEventListener('pointerdown', (e) => { lastPress = { x: e.clientX, y: e.clientY, t: performance.now() }; }, true);

export function openSheet(content, { title = '', wide = false, full = false, onDismiss, label } = {}) {
  const sheet = { id: nextId++, content, title, wide, full, onDismiss, label, opener: document.activeElement, from: lastPress && performance.now() - lastPress.t < 700 ? lastPress : null };
  stack = [...stack, sheet];
  history.pushState({ ...(history.state || {}), sheet: sheet.id }, '');
  emitStack();
  return () => sheet.close?.();
}
function drop(sheet) {
  if (!stack.includes(sheet)) return;
  stack = stack.filter((s) => s !== sheet);
  emitStack();
  sheet.opener?.focus?.({ preventScroll: true });
}
export const sheetOpen = () => stack.length > 0;
function closeAll() { stack = []; emitStack(); }
addEventListener('popstate', () => { if (skipPop > 0) { skipPop -= 1; return; } stack.at(-1)?.close?.(true); });

export function SheetHost() {
  const [, tick] = useState(0);
  useEffect(() => { const fn = () => tick((n) => n + 1); hostListeners.add(fn); return () => hostListeners.delete(fn); }, []);
  useEffect(() => { document.documentElement.classList.toggle('has-sheet', stack.length > 0); document.getElementById('shell')?.toggleAttribute('inert', stack.length > 0); });
  return stack.map((s, i) => html`<${SheetView} key=${s.id} sheet=${s} depth=${stack.length - 1 - i} />`);
}
function SheetView({ sheet, depth }) {
  const panel = useRef(); const scrim = useRef(); const motion = useRef(null);
  const [, tick] = useState(0);
  useLayoutEffect(() => {
    const el = panel.current; const wide = isWide() && !sheet.full;
    let leaving = false;
    if (wide && sheet.from) { const b = el.getBoundingClientRect(); el.style.transformOrigin = `${sheet.from.x - b.left}px ${sheet.from.y - b.top}px`; }
    const size = () => (wide ? 100 : el.offsetHeight + 24);
    const spring = new Spring(size(), (y) => {
      const p = Math.max(0, Math.min(1, 1 - y / size()));
      scrim.current.style.opacity = p;
      if (wide) { el.style.transform = `scale(${0.9 + 0.1 * (1 - y / size())})`; el.style.opacity = Math.min(1, p * 1.4); el.style.filter = p < 0.98 ? `blur(${(1 - p) * 8}px)` : ''; } else el.style.transform = `translateY(${y}px)`;
    });
    spring.set(size());
    spring.to(0, { response: 0.36 });
    if (reduced()) { el.style.animation = 'fade .2s ease'; }
    motion.current = { spring, size, wide };
    sheet.close = (viaHistory) => {
      if (leaving) return; leaving = true;
      // O botão Voltar do celular fecha a folha; fechar por outro caminho desfaz esse passo.
      if (viaHistory !== true && history.state?.sheet === sheet.id) { skipPop += 1; history.back(); }
      el.style.pointerEvents = 'none'; scrim.current.style.pointerEvents = 'none';
      spring.to(size(), { response: 0.3, onRest: () => drop(sheet) });
    };
    (el.querySelector('[data-autofocus]') && isWide() ? el.querySelector('[data-autofocus]') : el).focus({ preventScroll: true });
    // Sem isto, um arrasto rápido vira "rolagem" para o navegador, que engole o toque seguinte.
    const hold = (e) => { if (e.cancelable && e.target.closest('.grab,.sheet-head') && !e.target.closest('input')) e.preventDefault(); };
    el.addEventListener('touchmove', hold, { passive: false });
    return () => { spring.stop(); el.removeEventListener('touchmove', hold); };
  }, []);
  const dismissSheet = () => { sheet.onDismiss?.(); sheet.close(); };
  const drag = (e) => {
    const m = motion.current;
    if (m.wide || e.target.closest('button,input,a') || e.button) return;
    const el = e.currentTarget; el.setPointerCapture(e.pointerId);
    m.spring.stop();
    const grab = e.clientY - m.spring.value; const track = new Tracker(); track.add(0, e.clientY);
    const move = (ev) => { track.add(0, ev.clientY); const y = ev.clientY - grab; m.spring.velocity = 0; m.spring.value = y < 0 ? rubberband(y, 300) : y; m.spring.onUpdate(m.spring.value); };
    const up = () => {
      el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      const v = track.velocity()[1];
      m.spring.velocity = v;
      if (m.spring.value + project(v) > m.size() * 0.5) dismissSheet();
      else m.spring.to(0, { velocity: v, damping: Math.abs(v) > 200 ? 0.8 : 1, response: 0.3 });
    };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  };
  const keys = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); dismissSheet(); }
    if (e.key === 'Tab') {
      const list = [...panel.current.querySelectorAll('button,input,select,textarea,a[href],[tabindex="0"]')].filter((x) => !x.disabled && x.offsetParent !== null && x.tabIndex >= 0);
      if (!list.length) return;
      const first = list[0]; const last = list.at(-1);
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  };
  return html`<div class=${cx('sheet-layer', depth > 0 && 'sheet-behind')} inert=${depth > 0}>
    <div class="scrim" ref=${scrim} onClick=${dismissSheet}></div>
    <div class=${cx('sheet', sheet.wide && 'sheet-wide', sheet.full && 'sheet-full')} role="dialog" aria-modal="true" aria-label=${sheet.title || sheet.label} tabindex="-1" ref=${panel} onKeyDown=${keys}>
      ${!sheet.full && html`<div class="grab" onPointerDown=${drag}><i></i></div>`}
      <${sheet.content} close=${() => sheet.close()} dismiss=${dismissSheet} drag=${drag} title=${sheet.title} refresh=${() => tick((n) => n + 1)} />
    </div></div>`;
}
export const SheetHead = ({ title, left, right, drag }) => html`<header class="sheet-head" onPointerDown=${drag}><div>${left}</div><h2>${title}</h2><div>${right}</div></header>`;

// Lista de ações ("…")
export function openMenu(title, actions) {
  openSheet(({ close, drag, dismiss: out }) => html`<${SheetHead} title=${title} drag=${drag} right=${html`<${IconBtn} icon="x" label="Fechar" onClick=${out} />`} />
    <div class="menu-list">${actions.filter(Boolean).map((a) => html`<button type="button" class=${a.danger ? 'danger' : ''} onClick=${() => { close(); setTimeout(a.run, 180); }}><${Icon} name=${a.icon} /><span>${a.label}</span></button>`)}</div>`, { title });
}
// Faixa com os sete dias, cada um com o quanto já foi feito.
export const WeekStrip = ({ days, value, now, onChange, label, mark }) => html`<div class="week-strip" role="group" aria-label="Dia da semana">${days.map((d) => { const p = mark ? mark(d) : 0; return html`<button type="button" class=${cx('press', d === now && 'now')} aria-pressed=${d === value ? 'true' : 'false'} onClick=${() => onChange(d)}><small>${label(d)}</small><b class="num">${Number(d.slice(8))}</b><i><u style=${{ transform: `scaleX(${p})` }}></u></i></button>`; })}</div>`;
