let list = [];
const listeners = new Set();
let next = 1;
export const toasts = () => list;
export const onToasts = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach((fn) => fn());
export function toast(text, { action, onAction, tone = 'ok', ms = action ? 7000 : 3500 } = {}) {
  const t = { id: next++, text, action, tone };
  t.run = () => { dismiss(t.id); onAction?.(); };
  list = [...list.slice(-2), t];
  emit();
  setTimeout(() => dismiss(t.id), ms);
  return t.id;
}
export function clearToasts() { if (list.length) { list = []; emit(); } }
export function dismiss(id) { if (list.some((t) => t.id === id)) { list = list.filter((t) => t.id !== id); emit(); } }
