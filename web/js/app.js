import { html, render, useState, useEffect, useLayoutEffect, useRef, useStore, Icon, IconBtn, Btn, SheetHost, ToastHost, SheetHead, openSheet, route, go, cx, Empty, sheetOpen, AreaIcon, tint } from './lib/ui.js';
import { call, openBook, closeBook, status, all, prefs, everything, get } from './lib/store.js';
import { AREAS, EDIT, FOUND } from './lib/nav.js';
import { openCapture } from './lib/capture-box.js';
import { pending } from './lib/capture.js';
import { today, addDays } from './lib/dates.js';
import { openForm } from './lib/form.js';
import { toast } from './lib/toast.js';
import { nameOf } from './lib/note-text.js';
import Inicio from './areas/inicio.js';
import Entrada from './areas/entrada.js';
import Tarefas from './areas/tarefas.js';
import Calendario from './areas/calendario.js';
import Habitos from './areas/habitos.js';
import Casa from './areas/casa.js';
import Financas, { openTx } from './areas/financas.js';
import Enem from './areas/enem.js';
import Diversao from './areas/diversao.js';
import Idiomas from './areas/idiomas.js';
import Duvidas from './areas/duvidas.js';
import Livros from './areas/livros.js';
import Filmes from './areas/filmes.js';
import Treino from './areas/treino.js';
import Cnh from './areas/cnh.js';
import Viagens from './areas/viagens.js';
import Wishlist from './areas/wishlist.js';
import Notas, { newNote } from './areas/notas.js';
import Primeiras from './areas/primeiras.js';
import Dia from './areas/dia.js';
import Diario from './areas/diario.js';
import Cuidado from './areas/cuidado.js';
import Skincare from './areas/skincare.js';
import Nerd from './areas/nerd.js';
import * as focus from './lib/focus.js';
import { careNext, careDated } from './lib/care.js';
import Metas from './areas/metas.js';
import Ajustes, { passwordFields } from './areas/ajustes.js';

const VIEWS = { inicio: Inicio, dia: Dia, diario: Diario, cuidado: Cuidado, skincare: Skincare, nerd: Nerd, entrada: Entrada, notas: Notas, tarefas: Tarefas, calendario: Calendario, habitos: Habitos, casa: Casa, financas: Financas, enem: Enem, diversao: Diversao, idiomas: Idiomas, duvidas: Duvidas, livros: Livros, filmes: Filmes, treino: Treino, cnh: Cnh, viagens: Viagens, wishlist: Wishlist, primeiras: Primeiras, metas: Metas, ajustes: Ajustes };
export const Logo = ({ size = 40 }) => html`<svg class="logo" width=${size} height=${size * 0.56} viewBox="0 0 100 56" aria-hidden="true"><defs><linearGradient id="lg" x1="0" x2="1"><stop class="rib-a" offset="0" /><stop class="rib-b" offset="1" /></linearGradient></defs><path fill="none" stroke="url(#lg)" stroke-width="13" stroke-linecap="round" d="M50 28C38 10 8 4 8 28s30 18 42 0 42-24 42 0-30 18-42 0Z" /></svg>`;

const visible = () => { const hidden = prefs().hidden || []; return AREAS.filter((a) => a.fixed || !hidden.includes(a.id)); };
const badge = (id) => {
  if (id === 'entrada') { const n = pending().length; return n ? html`<span class="badge badge-hot">${n}</span>` : null; }
  if (id === 'tarefas') { const n = all('task').filter((t) => !t.done && t.due && t.due <= today()).length; return n ? html`<span class="badge">${n}</span>` : null; }
  if (id === 'cuidado') { const n = all('care').filter((c) => !c.paused && careDated(c) && careNext(c) <= addDays(today(), 7)).length; return n ? html`<span class="badge">${n}</span>` : null; }
  return null;
};
function Nav({ area }) {
  let group = null;
  return html`<nav aria-label="Telas">${visible().map((a) => { const head = a.group && a.group !== group ? html`<p class="nav-group">${a.group}</p>` : a.id === 'ajustes' ? html`<div class="nav-gap"></div>` : null; group = a.group; return html`${head}<a class="nav-item" key=${a.id} href=${`#/${a.id}`} data-nav=${a.id} aria-current=${a.id === area ? 'page' : undefined}><${AreaIcon} id=${a.id} /><span>${a.label}</span>${badge(a.id)}</a>`; })}</nav>`;
}
function openAll(area, user) {
  const groups = [...new Set(visible().map((a) => a.group || ''))];
  openSheet(({ dismiss, drag }) => html`<${SheetHead} title=${`Livro de ${user.name.split(' ')[0]}`} drag=${drag} right=${html`<${IconBtn} icon="x" label="Fechar" onClick=${dismiss} />`} /><div class="sheet-body all-areas">${groups.map((g) => html`<div>${g && html`<h3 class="group-title">${g}</h3>`}<div class="area-grid">${visible().filter((a) => (a.group || '') === g).map((a) => html`<button type="button" class=${cx('press', a.id === area && 'on')} onClick=${() => go(a.id)}>${tint(a.id) != null ? html`<${AreaIcon} id=${a.id} size=${26} />` : html`<span><${Icon} name=${a.icon} size=${22} /></span>`}${a.label}${badge(a.id)}</button>`)}</div></div>`)}</div>`, { title: 'Todas as telas' });
}
const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function openSearch() {
  openSheet(({ dismiss, drag }) => {
    const [q, setQ] = useState(''); const needle = fold(q.trim());
    const hits = needle.length > 1 ? everything().filter((i) => FOUND[i.kind]).map((i) => { const [field] = FOUND[i.kind]; const t = fold(i.kind === 'note' ? nameOf(i.data) : i.data[field]); const rest = fold([i.data.note, i.data.body, i.data.answer, i.data.back, i.data.author, i.data.who].filter(Boolean).join(' ')); return { i, score: t.startsWith(needle) ? 3 : t.includes(needle) ? 2 : rest.includes(needle) ? 1 : 0 }; }).filter((x) => x.score).sort((a, b) => b.score - a.score || (b.i.data.at || 0) - (a.i.data.at || 0)).slice(0, 40) : [];
    const areas = needle ? visible().filter((a) => fold(a.label).includes(needle)) : [];
    const open = ({ i }) => { go(FOUND[i.kind][1]); setTimeout(() => EDIT[i.kind]?.(get(i.id)), 220); };
    return html`<${SheetHead} title="Buscar em tudo" drag=${drag} right=${html`<${IconBtn} icon="x" label="Fechar" onClick=${dismiss} />`} /><div class="sheet-body search"><input type="search" data-autofocus placeholder="Tarefa, livro, gasto, palavra…" aria-label="Buscar em tudo" value=${q} onInput=${(e) => setQ(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Enter' && hits[0]) open(hits[0]); }} />
      <div class="rows">${areas.map((a) => html`<button type="button" class="row press" onClick=${() => go(a.id)}><span class="tile-icon"><${Icon} name=${a.icon} size=${18} /></span><span class="row-main"><strong>${a.label}</strong><small>abrir tela</small></span></button>`)}
      ${hits.map((x) => { const [field, to, icon] = FOUND[x.i.kind]; return html`<button type="button" class="row press" key=${x.i.id} onClick=${() => open(x)}><span class="tile-icon"><${Icon} name=${icon} size=${18} /></span><span class="row-main"><strong>${x.i.kind === 'note' ? nameOf(x.i.data) : x.i.data[field]}</strong><small>${AREAS.find((a) => a.id === to.split('/')[0])?.label}</small></span></button>`; })}</div>
      ${needle.length > 1 && !hits.length && !areas.length && html`<${Empty} icon="search" title="Nada com esse nome" />`}</div>`;
  }, { title: 'Buscar em tudo' });
  requestAnimationFrame(() => document.querySelector('.sheet .search input')?.focus());
}
const Sync = () => (status.value === 'offline' ? html`<span class="sync sync-offline"><${Icon} name="cloud-off" size=${16} />Sem conexão, guardado aqui</span>` : html`<span class="sync only-wide">${status.value === 'saving' ? 'Salvando…' : html`<${Icon} name="cloud-check" size=${16} />Salvo`}</span>`);

function Shell({ user, setUser, signOut }) {
  useStore();
  const [r, setR] = useState(route()); const main = useRef(); const first = useRef(true);
  useEffect(() => { const fn = () => setR(route()); addEventListener('hashchange', fn); return () => removeEventListener('hashchange', fn); }, []);
  const area = VIEWS[r.area] ? r.area : 'inicio'; const label = AREAS.find((a) => a.id === area).label;
  useEffect(() => { document.title = area === 'inicio' ? 'Infinity Book' : `${label} | Infinity Book`; if (first.current) { first.current = false; return; } scrollTo(0, 0); if (!sheetOpen()) main.current?.focus({ preventScroll: true }); }, [area]);
  useLayoutEffect(() => { document.documentElement.dataset.area = area; return () => { delete document.documentElement.dataset.area; }; }, [area]);
  const tone = prefs().finTheme || 'cereja'; useLayoutEffect(() => { document.documentElement.dataset.fin = tone; }, [tone]);
  const theme = prefs().theme; useEffect(() => { if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme; else delete document.documentElement.dataset.theme; try { localStorage.setItem('infinity-tema', theme || ''); } catch { /* tudo bem */ } }, [theme]);
  useEffect(() => {
    const keys = (e) => { if (sheetOpen()) return; const typing = e.target.closest?.('input,textarea,select'); if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) { e.preventDefault(); openSearch(); } else if (e.key === 'n' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); openCapture(); } };
    addEventListener('keydown', keys); return () => removeEventListener('keydown', keys);
  }, []);
  const View = VIEWS[area]; const tab = (id, icon, text) => html`<a href=${`#/${id}`} data-nav=${id} aria-current=${area === id ? 'page' : undefined}><${Icon} name=${icon} size=${23} />${text}${badge(id)}</a>`;
  return html`<div id="shell"><a class="skip" href="#conteudo" onClick=${(e) => { e.preventDefault(); main.current.focus(); }}>Pular para o conteúdo</a>
    <aside class="side"><div class="brand"><${Logo} /><div><strong>Infinity Book</strong><span>Livro de ${user.name.split(' ')[0]}</span></div></div><${Nav} area=${area} /></aside>
    <div class="content"><div class="top"><button type="button" class="search-btn press" onClick=${openSearch}><${Icon} name="search" size=${18} /><span>Buscar em tudo</span><kbd class="only-wide">Ctrl K</kbd></button><${Sync} /><span class="only-wide"><${Btn} kind="primary" icon="plus" onClick=${openCapture}>Guardar<//></span></div>
      <main id="conteudo" tabindex="-1" ref=${main}><${View} key=${area} tab=${r.tab} user=${user} setUser=${setUser} signOut=${signOut} /></main></div>
    <nav class="tabbar" aria-label="Atalhos">${tab('inicio', 'house', 'Início')}${tab('dia', 'sun', 'Meu dia')}<button type="button" class="tab-plus" data-nav="entrada" aria-label=${area === 'financas' ? 'Novo lançamento' : area === 'notas' ? 'Nova anotação' : 'Guardar algo'} onClick=${area === 'financas' ? () => openTx() : area === 'notas' ? () => newNote() : openCapture}><span><${Icon} name="plus" size=${26} /></span></button>${tab('calendario', 'calendar', 'Agenda')}<button type="button" data-nav="menu" onClick=${() => openAll(area, user)}><${Icon} name="layout-grid" size=${23} />Tudo${pending().length > 0 && badge('entrada')}</button></nav></div>`;
}

function Door({ info, onEnter }) {
  const [mode, setMode] = useState(info.setup ? 'setup' : 'login'); const [v, setV] = useState({ name: '', username: '', password: '' }); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const field = (k, label, props) => html`<label class="field"><span class="label">${label}</span><input name=${k} required value=${v[k]} onInput=${(e) => setV({ ...v, [k]: e.target.value })} ...${props} /></label>`;
  const submit = async (e) => { e.preventDefault(); setBusy(true); setError(''); try { const r = await call('POST', `/api/${mode}`, v); onEnter(r.user); } catch (x) { setError(x.message); setBusy(false); } };
  const create = mode !== 'login';
  return html`<div class="door"><form class="door-card" onSubmit=${submit}><${Logo} size=${92} /><h1>${mode === 'setup' ? 'Seu Infinity Book' : mode === 'signup' ? 'Criar conta' : 'Infinity Book'}</h1>
    <p class="muted">${mode === 'setup' ? 'Crie a primeira conta. É ela que administra e cria as contas das outras pessoas.' : mode === 'signup' ? 'Seu livro começa vazio e só você abre.' : 'Entre para abrir o seu livro.'}</p>
    ${create && field('name', 'Seu nome', { autocomplete: 'name', placeholder: 'Como o painel vai te chamar', maxlength: 60 })}${field('username', 'Usuário', { autocomplete: 'username', autocapitalize: 'off', spellcheck: false, maxlength: 31 })}${field('password', 'Senha', { type: 'password', autocomplete: create ? 'new-password' : 'current-password', minlength: create ? 8 : undefined })}
    ${create && html`<p class="hint">Usuário sem espaço nem acento. Senha com pelo menos 8 caracteres.</p>`}${error && html`<p class="field-error" role="alert">${error}</p>`}
    <${Btn} kind="primary" type="submit" disabled=${busy}>${busy ? 'Um instante…' : create ? 'Criar e abrir' : 'Entrar'}<//>
    ${!info.setup && info.signup && html`<button type="button" class="link" onClick=${() => { setMode(create ? 'login' : 'signup'); setError(''); }}>${create ? 'Já tenho conta' : 'Criar uma conta'}</button>`}</form></div>`;
}

function App() {
  const [info, setInfo] = useState(null); const [user, setUser] = useState(null); const [ready, setReady] = useState(false); const [broken, setBroken] = useState('');
  const load = async (u) => { setBroken(''); try { await openBook(u.id, () => { closeBook(); setReady(false); setUser(null); check(); toast('Sua sessão terminou. Entre de novo.'); }); focus.boot(u.id); setReady(true); } catch (e) { setBroken(e.message); } };
  const enter = (u) => { setUser(u); if (u.mustChange) return; load(u); };
  const check = async () => { setBroken(''); try { const s = await call('GET', '/api/session'); setInfo(s); if (s.user) enter(s.user); } catch (e) { setBroken(e.message); } };
  useEffect(() => { try { const t = localStorage.getItem('infinity-tema'); if (t) document.documentElement.dataset.theme = t; } catch { /* segue o sistema */ } check(); }, []);
  const signOut = async () => { try { await call('POST', '/api/logout', {}); } catch { /* sai deste aparelho mesmo assim */ } focus.halt(); closeBook(); setReady(false); setUser(null); location.hash = '#/inicio'; check(); };
  const change = () => openForm({ title: 'Escolha a sua senha', value: {}, fields: [{ ...passwordFields[0], label: 'Senha provisória' }, passwordFields[1]], onSave: async (v) => { const r = await call('PATCH', '/api/account', v); enter(r.user); } });
  let body;
  if (broken) body = html`<div class="door"><div class="door-card"><${Logo} size=${92} /><h1>Não abriu</h1><p>${broken}</p><${Btn} kind="primary" onClick=${() => (user ? load(user) : check())}>Tentar de novo<//></div></div>`;
  else if (!info) body = html`<p class="boot">Abrindo o seu livro…</p>`;
  else if (!user) body = html`<${Door} info=${info} onEnter=${enter} />`;
  else if (user.mustChange) body = html`<div class="door" id="shell"><div class="door-card"><${Logo} size=${92} /><h1>Olá, ${user.name.split(' ')[0]}.</h1><p class="muted">Você entrou com uma senha provisória. Escolha a sua para abrir o livro.</p><${Btn} kind="primary" onClick=${change}>Escolher senha<//><button type="button" class="link" onClick=${signOut}>Sair</button></div></div>`;
  else if (!ready) body = html`<p class="boot">Abrindo o seu livro…</p>`;
  else body = html`<${Shell} key=${user.id} user=${user} setUser=${setUser} signOut=${signOut} />`;
  return html`${body}<${SheetHost} /><${ToastHost} />`;
}
document.getElementById('app').textContent = '';
render(html`<${App} />`, document.getElementById('app'));
