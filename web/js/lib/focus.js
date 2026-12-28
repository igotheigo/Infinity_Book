// Um cronômetro só para o painel inteiro. Guarda a hora de terminar, então trocar de tela ou
// bloquear o celular não atrapalha a conta.
import { useState, useEffect } from './ui.js';
import { add } from './store.js';
import { today } from './dates.js';
import { toast } from './toast.js';
import { buzz } from './spring.js';

let key = ''; let state = null; let timer = 0; let audio = null; let title = '';
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn());
const keep = () => { try { if (state) localStorage.setItem(key, JSON.stringify(state)); else localStorage.removeItem(key); } catch { /* segue sem guardar */ } };
export const left = () => (state ? Math.max(0, Math.ceil((state.paused != null ? state.paused : state.end - Date.now()) / 1000)) : 0);
export const clockText = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

function chime() {
  buzz([60, 80, 60]);
  if (!audio) return;
  [[660, 0], [880, 0.18], [1320, 0.36]].forEach(([f, t]) => { const o = audio.createOscillator(); const g = audio.createGain(); const at = audio.currentTime + t; o.frequency.value = f; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.18, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.5); o.connect(g).connect(audio.destination); o.start(at); o.stop(at + 0.55); });
}
function log(s, min, end) {
  if (min < 1 || s.kind === 'pausa') return;
  const date = today(new Date(end));
  if (s.kind === 'nerd') add('nerdtime', { date, min, what: s.label, cat: s.cat, hobby: s.hobby }); else add('focus', { date, min, label: s.label });
}
function tick() {
  clearInterval(timer);
  if (!state) { if (title) { document.title = title; title = ''; } emit(); return; }
  if (state.paused == null && Date.now() >= state.end) {
    const done = state; state = null; keep(); log(done, done.min, done.end); chime();
    toast(done.kind === 'pausa' ? 'Pausa terminada. Bora voltar?' : done.kind === 'nerd' ? `${done.min} min longe das telas` : `${done.min} min de foco registrados`, done.kind === 'foco' ? { action: 'Pausa de 5 min', onAction: () => start({ min: 5, kind: 'pausa' }) } : {});
    tick(); return;
  }
  if (state.paused == null) { if (!title) title = document.title; document.title = `${clockText(left())} ${state.kind === 'pausa' ? 'pausa' : 'foco'}`; timer = setInterval(tick, 500); }
  emit();
}
export function boot(userId) { key = `infinity-foco-${userId}`; state = null; try { state = JSON.parse(localStorage.getItem(key) || 'null'); } catch { state = null; } tick(); }
export function halt() { clearInterval(timer); state = null; }
export function start({ min = 25, kind = 'foco', label, cat, hobby }) {
  try { audio = audio || new AudioContext(); audio.resume(); } catch { audio = null; }
  buzz(); state = { min, kind, label, cat, hobby, end: Date.now() + min * 60000 }; keep(); tick();
}
export function pause() { if (!state) return; if (state.paused != null) { state.end = Date.now() + state.paused; delete state.paused; } else state.paused = Math.max(0, state.end - Date.now()); keep(); tick(); }
// Parar antes registra o tempo que já passou.
export function stop() { if (!state) return; const s = state; const min = Math.floor((s.min * 60 - left()) / 60); state = null; keep(); log(s, min, Date.now()); if (min >= 1 && s.kind !== 'pausa') toast(`${min} min registrados`); tick(); }
export function useFocus() { const [, n] = useState(0); useEffect(() => { const fn = () => n((x) => x + 1); listeners.add(fn); return () => listeners.delete(fn); }, []); return state; }
