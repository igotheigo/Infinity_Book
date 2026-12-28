import { html, useState, Page, Card, Btn, IconBtn, Empty, Chip, Icon, Tabs } from '../lib/ui.js';
import { all, add, set } from '../lib/store.js';
import { openForm, removable } from '../lib/form.js';
import { today, relDay } from '../lib/dates.js';
import { EDIT } from '../lib/nav.js';
import { toast } from '../lib/toast.js';
import { buzz } from '../lib/spring.js';

const STATUS = [['want', 'Quero ver'], ['doing', 'Explorando'], ['done', 'Já vi']];
const IDEAS = ['Como funcionam os buracos negros', 'A história do café', 'Por que as línguas mudam', 'Como os polvos pensam', 'A arte japonesa do kintsugi', 'Quem construiu Machu Picchu', 'Como nasce uma tempestade', 'O que os sonhos dizem', 'A química do pão', 'Mitologia iorubá', 'Como funciona a memória', 'A biblioteca de Alexandria'];
export const openTopic = (t = {}) => openForm({
  title: t.id ? 'Assunto' : 'Novo assunto', value: { status: 'want', ...t },
  fields: [{ k: 'title', label: 'Assunto', required: true, placeholder: 'O que te deixou curioso?' }, { k: 'area', label: 'Tema', placeholder: 'História, ciência, arte…', list: () => [...new Set(['História', 'Ciência', 'Arte', 'Natureza', 'Tecnologia', 'Filosofia', 'Música', ...all('topic').map((x) => x.area).filter(Boolean)])] }, { k: 'status', label: 'Situação', type: 'chips', required: true, options: STATUS }, { k: 'note', label: 'O que aprendi', type: 'textarea', rows: 5 }, { k: 'links', label: 'Links', type: 'lines', rows: 2, hint: 'Um por linha.' }],
  onSave: (v) => { const data = { ...v, links: (v.links || []).map((l) => l.trim()).filter(Boolean), seen: v.status === 'done' ? t.seen || today() : null }; if (t.id) set(t.id, data); else add('topic', data); }, onDelete: removable(t, 'Assunto apagado'),
});
EDIT.topic = openTopic;
const host = (l) => { try { return new URL(l).hostname.replace(/^www\./, ''); } catch { return null; } };

export default function Diversao() {
  const [view, setView] = useState('want'); const [drawn, setDrawn] = useState(null); const list = all('topic');
  const shown = list.filter((t) => (t.status || 'want') === view).sort((a, b) => (b.seen || '').localeCompare(a.seen || '') || b.at - a.at); const want = list.filter((t) => t.status !== 'done');
  const draw = () => { buzz(); const pool = want.length ? want : IDEAS.filter((i) => !list.some((t) => t.title === i)).map((title) => ({ title })); if (pool.length) { let p; do p = pool[Math.floor(Math.random() * pool.length)]; while (pool.length > 1 && p.title === drawn?.title); setDrawn(p); } };
  const start = () => { if (drawn.id) set(drawn.id, { status: 'doing' }); else add('topic', { title: drawn.title, status: 'doing' }); toast('Boa leitura. Está em Explorando.'); setDrawn(null); setView('doing'); };
  return html`<${Page} title="Por diversão" sub="Assuntos que não caem em prova nenhuma." actions=${html`<${Btn} kind="primary" icon="plus" onClick=${() => openTopic()}>Novo assunto<//>`}>
    <div class="draw"><div class="grow"><p>${drawn ? 'Que tal' : want.length ? `${want.length} ${want.length === 1 ? 'assunto espera' : 'assuntos esperam'} por você` : 'Sem ideia do que estudar?'}</p><strong>${drawn ? drawn.title : 'Deixe a sorte escolher'}</strong></div>
      <div class="toolbar">${drawn && html`<${Btn} kind="primary" onClick=${start}>Quero esse<//>`}<${Btn} icon="shuffle" onClick=${draw}>${drawn ? 'Sortear outro' : 'Sortear assunto'}<//></div></div>
    <${Tabs} label="Situação" value=${view} onChange=${setView} options=${STATUS.map(([k, l]) => [k, l, list.filter((t) => (t.status || 'want') === k).length])} />
    ${shown.length ? html`<div class="cols cols-3 tight">${shown.map((t) => html`<article class="card topic" key=${t.id}><button type="button" class="press topic-open" onClick=${() => openTopic(t)}><strong>${t.title}</strong>${t.note && html`<p>${t.note.slice(0, 180)}</p>`}<small class="meta">${t.area && html`<${Chip}>${t.area}<//>`}${t.seen && html`<span>visto ${relDay(t.seen)}</span>`}</small></button>
      ${t.links?.filter(host).map((l) => html`<a class="topic-link" href=${l} target="_blank" rel="noreferrer noopener"><${Icon} name="external-link" size=${15} />${host(l)}</a>`)}
      ${view !== 'done' && html`<${IconBtn} icon=${view === 'want' ? 'play' : 'check'} label=${view === 'want' ? `Começar ${t.title}` : `Terminei ${t.title}`} onClick=${() => set(t.id, view === 'want' ? { status: 'doing' } : { status: 'done', seen: today() })} />`}</article>`)}</div>`
      : html`<${Card}><${Empty} icon="lightbulb" title=${view === 'want' ? 'Nenhuma curiosidade guardada' : view === 'doing' ? 'Nada em andamento' : 'Nada por aqui ainda'} text="Escreva “pesquisar sobre buracos negros” na caixa de entrada e o assunto cai aqui." /><//>`}<//>`;
}
