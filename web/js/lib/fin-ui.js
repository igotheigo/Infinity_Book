// Peças comuns das telas de finanças: olho que esconde valores, número que conta, figura da categoria.
import { html, useState, useEffect, useRef, Icon, cx } from './ui.js';
import { money } from './money.js';
import { reduced } from './spring.js';

export const read = (k) => { try { return localStorage.getItem(k) === '1'; } catch { return false; } }; export const write = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch { /* só conveniência deste aparelho */ } };
let hidden = read('infinity-olho');
export const isHidden = () => hidden;
export const setHidden = (v) => { hidden = v; write('infinity-olho', v); };
export const show = (c) => (hidden ? 'R$ ••••' : money(c));

// Número que conta a partir do que estava na tela.
export function Count({ v }) {
  const [n, setN] = useState(0); const at = useRef(0);
  useEffect(() => { const from = at.current; const end = () => { at.current = v; setN(v); }; if (reduced() || hidden || from === v) { end(); return undefined; } let id; const t0 = performance.now(); const step = (t) => { const p = Math.min(1, Math.max(0, (t - t0) / 650)); if (p === 1) { end(); return; } at.current = Math.round(from + (v - from) * (1 - (1 - p) ** 3)); setN(at.current); id = requestAnimationFrame(step); }; id = requestAnimationFrame(step); const safe = setTimeout(end, 900); return () => { cancelAnimationFrame(id); clearTimeout(safe); }; }, [v]);
  return html`<span class="num">${show(n)}</span>`;
}
export const Pic = ({ c, small }) => html`<span class=${cx('cat-pic', small && 'small')} style=${{ '--k': c.hex }}><${Icon} name=${c.icon} size=${small ? 16 : 20} /></span>`;

export const Values = ({ on, flip }) => html`<button type="button" class="fn-show" aria-pressed=${on ? 'true' : 'false'} onClick=${flip}>${on ? 'Ocultar valores' : 'Mostrar valores'}</button>`;
