// Os dados da pessoa ficam na memória do navegador; cada mudança aparece na hora
// e segue para o servidor em segundo plano. Sem conexão, a fila fica guardada no aparelho.
import { toast, clearToasts } from './toast.js';

export async function call(method, url, body) {
  let res;
  try {
    res = await fetch(url, {
      method, credentials: 'same-origin',
      headers: { 'X-Infinity': '1', ...(body && !(body instanceof Blob) ? { 'Content-Type': 'application/json' } : {}) },
      body: body === undefined ? undefined : body instanceof Blob ? body : JSON.stringify(body),
    });
  } catch { throw Object.assign(new Error('Sem conexão com o servidor.'), { offline: true }); }
  const data = (res.headers.get('content-type') || '').includes('json') ? await res.json().catch(() => ({})) : {};
  if (!res.ok) throw Object.assign(new Error(data.error || 'O servidor não respondeu direito.'), { status: res.status, offline: res.status >= 502 });
  return data;
}

const items = new Map();
let byKind = new Map();
let listeners = new Set();
let rev = 0;
let queue = [];
let sending = 0;
let timer = 0;
let retry = 0;
let owner = '';
export const status = { value: 'ok' }; // ok | saving | offline
let onSignedOut = () => {};

const emit = () => { byKind = new Map(); for (const fn of listeners) fn(); };
export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

const queueKey = () => `infinity-fila-${owner}`;
const saveQueue = () => { try { if (queue.length) localStorage.setItem(queueKey(), JSON.stringify(queue)); else localStorage.removeItem(queueKey()); } catch { /* segue só na memória */ } };

function applyLocal(op, into = items, bin = trash) {
  const current = into.get(op.id);
  if (op.op === 'put') into.set(op.id, { id: op.id, kind: op.kind, data: { ...op.data } });
  else if (op.op === 'patch' && current) {
    const data = { ...current.data };
    for (const [k, v] of Object.entries(op.data)) if (v === null) delete data[k]; else data[k] = v;
    into.set(op.id, { ...current, data });
  } else if (op.op === 'del' && current) { bin.set(op.id, current); into.delete(op.id); }
  else if (op.op === 'restore' && bin.has(op.id)) into.set(op.id, bin.get(op.id));
}
const trash = new Map();

// Exemplo: valores inventados em uma memória à parte. Enquanto ele está aberto, nada vai para a fila nem para o servidor.
let demo = null;
const live = () => (demo ? demo.items : items);
export const isDemo = () => Boolean(demo);
export function startDemo(list) { clearToasts(); demo = { items: new Map(list.map((i) => [i.id, i])), trash: new Map() }; emit(); }
export function stopDemo() { if (!demo) return; clearToasts(); demo = null; emit(); }

function merge(list) {
  const waiting = new Set(queue.map((o) => o.id));
  for (const item of list) {
    if (waiting.has(item.id)) continue;
    if (item.deleted) items.delete(item.id);
    else items.set(item.id, { id: item.id, kind: item.kind, data: item.data });
  }
}

export async function openBook(userId, signedOut) {
  demo = null; owner = userId; onSignedOut = signedOut; items.clear(); trash.clear(); rev = 0; queue = []; sending = 0;
  try { queue = JSON.parse(localStorage.getItem(queueKey()) || '[]'); } catch { queue = []; }
  const state = await call('GET', '/api/state');
  rev = state.rev;
  const waiting = queue; queue = [];
  merge(state.items);
  queue = waiting;
  for (const op of queue) applyLocal(op);
  emit();
  if (queue.length) flush();
}
export function closeBook() { demo = null; items.clear(); trash.clear(); owner = ''; queue = []; clearTimeout(timer); emit(); }

export async function pull() {
  if (!owner || queue.length || sending) return;
  const me = owner;
  try {
    const state = await call('GET', `/api/state?since=${rev}`);
    if (owner !== me || queue.length || sending) return;
    if (state.rev === rev && !state.full) { setStatus('ok'); return; }
    if (state.full) items.clear();
    merge(state.items);
    rev = state.rev;
    setStatus('ok');
    emit();
  } catch (error) { if (error.status === 401) onSignedOut(); else if (error.offline) setStatus('offline'); }
}
function setStatus(value) { if (status.value !== value) { status.value = value; for (const fn of listeners) fn(); } }

export function commit(ops) {
  if (!ops.length) return;
  if (demo) { for (const op of ops) applyLocal(op, demo.items, demo.trash); emit(); return; }
  for (const op of ops) { applyLocal(op); queue.push(op); }
  saveQueue();
  if (status.value === 'ok') status.value = 'saving';
  emit();
  clearTimeout(timer);
  timer = setTimeout(flush, 120);
}

async function flush() {
  clearTimeout(timer);
  if (sending || !queue.length || !owner) return;
  const me = owner;
  const batch = queue.slice(0, 500);
  sending = batch.length;
  try {
    const result = await call('POST', '/api/ops', { ops: batch });
    if (owner !== me) return;
    queue = queue.slice(batch.length);
    sending = 0; retry = 0;
    merge(result.items);
    // Outra tela pode ter gravado no meio: só avança se não pulou nenhuma mudança.
    if (result.rev === rev + batch.length) rev = result.rev; else setTimeout(pull, 50);
    saveQueue();
    setStatus(queue.length ? 'saving' : 'ok');
    if (queue.length) flush();
  } catch (error) {
    if (owner !== me) return;
    sending = 0;
    if (error.status === 401) { onSignedOut(); return; }
    if (error.offline || error.status === 500 || error.status === 429) {
      setStatus('offline');
      retry = Math.min(retry + 1, 6);
      timer = setTimeout(flush, 1000 * 2 ** retry);
      return;
    }
    // O servidor recusou o conteúdo: descarta só este lote e volta ao que está salvo.
    queue = queue.slice(batch.length);
    saveQueue();
    toast(`Não deu para salvar: ${error.message}`, { tone: 'error' });
    rev = 0;
    setTimeout(pull, 50);
  }
}
addEventListener('online', () => { retry = 0; flush(); pull(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { flush(); pull(); } });
setInterval(() => { if (!document.hidden) pull(); }, 25000);
addEventListener('beforeunload', (e) => { if (queue.length && status.value !== 'offline') { flush(); e.preventDefault(); } });

// ---- Leitura ----
export function all(kind) {
  if (!byKind.has(kind)) byKind.set(kind, [...live().values()].filter((i) => i.kind === kind).map((i) => ({ id: i.id, ...i.data })));
  return byKind.get(kind);
}
export const get = (id) => { const i = live().get(id); return i ? { id: i.id, ...i.data } : null; };
export const kindOf = (id) => live().get(id)?.kind;
export const everything = () => [...live().values()];

// ---- Escrita ----
const clean = (data) => Object.fromEntries(Object.entries(data).filter(([k, v]) => k !== 'id' && v !== undefined && v !== null && v !== ''));
export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''));
export const putOp = (kind, data, id = uid()) => ({ op: 'put', id, kind, data: { at: Date.now(), ...clean(data) } });
export function add(kind, data, id) { const op = putOp(kind, data, id); commit([op]); return op.id; }
export function addMany(kind, list) { commit(list.map((d) => putOp(kind, d))); }
export function set(id, patch) {
  const data = Object.fromEntries(Object.entries(patch).filter(([k]) => k !== 'id').map(([k, v]) => [k, v === undefined || v === '' ? null : v]));
  commit([{ op: 'patch', id, data }]);
}
export const save = (kind, value) => (value.id && live().has(value.id) ? (set(value.id, value), value.id) : add(kind, value, value.id));
export const del = (id) => commit([{ op: 'del', id }]);
export function remove(ids, label = 'Apagado') {
  const list = [].concat(ids).filter((id) => live().has(id));
  if (!list.length) return;
  commit(list.map((id) => ({ op: 'del', id })));
  toast(label, { action: 'Desfazer', onAction: () => commit(list.map((id) => ({ op: 'restore', id }))) });
}
// Marca que liga e desliga com identificador fixo (hábito do dia, conta paga no mês…).
export const toggle = (kind, id, data) => (live().has(id) ? del(id) : add(kind, data, id));

// ---- Preferências ----
const PREFS = 'prefs';
export const prefs = () => get(PREFS) || {};
export const setPrefs = (patch) => (live().has(PREFS) ? set(PREFS, patch) : add('prefs', patch, PREFS));

export async function uploadPhoto(file, max = 1400) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => { throw new Error('Não consegui abrir essa foto.'); });
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.85));
  return (await call('POST', '/api/files', blob)).id;
}
export const setMany = (pairs) => commit(pairs.map(([id, data]) => ({ op: 'patch', id, data })));
