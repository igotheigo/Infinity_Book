import { html, useState, Page, Card, Tabs, Btn, IconBtn, Empty, Chip, Ring, go, cx, plural } from '../lib/ui.js';
import { all, add, addMany, set, prefs, setPrefs } from '../lib/store.js';
import { openForm, removable } from '../lib/form.js';
import { today, addDays, diffDays, fmtDay, relDay } from '../lib/dates.js';
import { AREAS, STATUS, PRIO, COMPETENCES, starter } from '../data/enem.js';
import { EDIT } from '../lib/nav.js';
import { Line } from '../lib/charts.js';
import { toast } from '../lib/toast.js';
import { buzz } from '../lib/spring.js';

const NEXT = [1, 7, 15, 30, 60]; // dias até a próxima revisão
export const reviewDue = (s) => (s.last && s.status !== 'none' ? addDays(s.last, NEXT[Math.min(NEXT.length - 1, Math.max(0, (s.times || 1) - 1))]) : null);
export const openSubject = (s = {}) => openForm({
  title: s.id ? 'Conteúdo' : 'Novo conteúdo', value: { area: 'mat', prio: 'main', status: 'none', ...s },
  fields: [{ k: 'title', label: 'Conteúdo', required: true }, { k: 'area', label: 'Área', type: 'chips', required: true, options: AREAS }, { k: 'prio', label: 'Prioridade', type: 'chips', required: true, options: PRIO }, { k: 'status', label: 'Situação', type: 'chips', required: true, options: STATUS }, { k: 'last', label: 'Última revisão', type: 'date' }, { k: 'link', label: 'Link do material', type: 'url', autocapitalize: 'off' }, { k: 'note', label: 'Anotações', type: 'textarea', rows: 4 }],
  onSave: (v) => { if (s.id) set(s.id, v); else add('subject', { ...v, order: Date.now() }); }, onDelete: removable(s, 'Conteúdo apagado'),
});
EDIT.subject = openSubject;
const openExam = () => openForm({ title: 'Dia da prova', value: { d: prefs().examDate }, fields: [{ k: 'd', label: 'Primeiro dia do ENEM', type: 'date', hint: 'Confira a data no edital, no site do Inep. Ela entra no calendário.' }], onSave: (v) => { setPrefs({ examDate: v.d || null }); } });
const review = (s) => { const before = { last: s.last || null, times: s.times || null, status: s.status }; const times = (s.times || 0) + 1; buzz(); set(s.id, { last: today(), times, status: s.status === 'done' ? 'done' : s.status === 'none' ? 'doing' : 'review' }); toast(`Revisado. Próxima em ${plural(NEXT[Math.min(NEXT.length - 1, times - 1)], 'dia', 'dias')}`, { action: 'Desfazer', onAction: () => set(s.id, before) }); };

function Subjects() {
  const [area, setArea] = useState(''); const [prio, setPrio] = useState(''); const [q, setQ] = useState(''); const now = today();
  const list = all('subject');
  if (!list.length) return html`<${Card}><${Empty} icon="graduation-cap" title="Monte a sua lista de conteúdos" text="Comece com os assuntos do ENEM já separados em principais, secundários e os que pouco caem. A prioridade é uma sugestão: mude como preferir."><div class="toolbar center"><${Btn} kind="primary" onClick=${() => addMany('subject', starter())}>Usar a lista do ENEM<//><${Btn} icon="plus" onClick=${() => openSubject()}>Começar do zero<//></div><//><//>`;
  const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const shown = list.filter((s) => (!area || s.area === area) && (!prio || s.prio === prio) && (!q || fold(s.title).includes(fold(q))));
  const due = list.filter((s) => { const d = reviewDue(s); return d && d <= now && s.last !== now; }).sort((a, b) => (reviewDue(a) < reviewDue(b) ? -1 : 1));
  const count = STATUS.map(([k]) => list.filter((s) => (s.status || 'none') === k).length); const doneShare = (count[2] + count[3]) / list.length;
  return html`<div class="cols"><${Card} title="Quanto já estudei"><div class="studied"><${Ring} value=${doneShare} size=${92} color=${0} /><div class="grow"><div class="split" role="img" aria-label=${STATUS.map(([, l], i) => `${l} ${count[i]}`).join(', ')}>${STATUS.map(([k], i) => (count[i] ? html`<i class=${`st-${k}`} style=${{ flexGrow: count[i] }}></i>` : null))}</div><ul class="split-key">${STATUS.map(([k, l], i) => html`<li><i class=${`st-${k}`}></i>${l}<b class="num">${count[i]}</b></li>`)}</ul></div></div><//>
      <${Card} title="Revisar agora" count=${due.length || null}>${due.length ? html`<div class="rows">${due.slice(0, 4).map((s) => html`<div class="row" key=${s.id}><button type="button" class="row-main press" onClick=${() => openSubject(s)}><strong>${s.title}</strong><small><span>visto ${relDay(s.last)}</span></small></button><${Btn} small kind="primary" onClick=${() => review(s)}>Revisei<//></div>`)}</div>` : html`<p class="nothing">Nada vencido. Quando você marca “Revisei”, o assunto volta depois de 1, 7, 15, 30 e 60 dias.</p>`}<//></div>
    <div class="toolbar"><input class="find" type="search" placeholder="Filtrar conteúdos" aria-label="Filtrar conteúdos" value=${q} onInput=${(e) => setQ(e.target.value)} /><div class="filters">${[['', 'Todas'], ...PRIO].map(([k, l]) => html`<button type="button" class="filter" aria-pressed=${prio === k ? 'true' : 'false'} onClick=${() => setPrio(k)}>${l}</button>`)}</div></div>
    <div class="filters">${[['', 'Todas as áreas'], ...AREAS].map(([k, l]) => html`<button type="button" class="filter" aria-pressed=${area === k ? 'true' : 'false'} onClick=${() => setArea(k)}>${l}</button>`)}</div>
    ${AREAS.filter(([k]) => shown.some((s) => s.area === k)).map(([k, name, color]) => { const l = shown.filter((s) => s.area === k).sort((a, b) => PRIO.findIndex(([p]) => p === a.prio) - PRIO.findIndex(([p]) => p === b.prio) || (a.order || 0) - (b.order || 0)); const ok = l.filter((s) => ['review', 'done'].includes(s.status)).length;
      return html`<${Card} key=${k} title=${name} accent=${color} note=${`${ok} de ${l.length} revisados`} action=${html`<${IconBtn} icon="plus" label=${`Novo conteúdo em ${name}`} onClick=${() => openSubject({ area: k })} />`}><div class="rows">${l.map((s) => html`<div class="row subject" key=${s.id}><button type="button" class="row-main press" onClick=${() => openSubject(s)}><strong>${s.title}</strong><small><span class=${s.prio === 'main' ? 'prio-main' : ''}>${PRIO.find(([p]) => p === s.prio)?.[1]}</span>${s.last && html`<span>revisto ${relDay(s.last)}</span>`}</small></button>
        <select class=${cx('status', `st-${s.status || 'none'}`)} aria-label=${`Situação de ${s.title}`} value=${s.status || 'none'} onChange=${(e) => set(s.id, { status: e.target.value })}>${STATUS.map(([v, t]) => html`<option value=${v} selected=${v === (s.status || 'none')}>${t}</option>`)}</select><${IconBtn} icon="check" label=${`Revisei ${s.title} hoje`} onClick=${() => review(s)} /></div>`)}</div><//>`; })}
    ${!shown.length && html`<p class="nothing">Nenhum conteúdo com esse filtro.</p>`}`;
}

const openMock = (m = {}) => openForm({ title: m.id ? 'Simulado' : 'Novo simulado', value: { date: today(), ...m }, fields: [{ k: 'name', label: 'Qual prova', placeholder: 'ENEM 2025, 1º dia' }, { k: 'date', label: 'Dia', type: 'date', required: true }, ...AREAS.map(([k, l]) => ({ k, label: l, type: 'number', max: 1000, half: true, check: (x) => (x > 1000 ? 'Até 1000.' : null) })), { k: 'note', label: 'O que rever', type: 'textarea' }], onSave: (v) => { if (!AREAS.some(([k]) => v[k] > 0)) throw new Error('Coloque a nota de pelo menos uma área.'); if (m.id) set(m.id, v); else add('mock', v); }, onDelete: removable(m, 'Simulado apagado') });
const avg = (m) => { const l = AREAS.map(([k]) => m[k]).filter((x) => x > 0); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0; };
function Mocks() {
  const list = all('mock').sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!list.length) return html`<${Card}><${Empty} icon="trophy" title="Nenhum simulado ainda" text="Anote as notas por área e veja a média subir."><${Btn} kind="primary" icon="plus" onClick=${() => openMock()}>Anotar simulado<//><//><//>`;
  return html`<${Card} title="Média dos simulados" action=${html`<${IconBtn} icon="plus" label="Novo simulado" onClick=${() => openMock()} />`}>${list.length > 1 ? html`<${Line} label="Média" points=${list.map((m) => ({ label: fmtDay(m.date), value: avg(m) }))} format=${(v) => Math.round(v)} />` : html`<p class="nothing">A linha aparece a partir do segundo simulado.</p>`}<//>
    <${Card} title="Simulados"><div class="table-wrap"><table class="table"><thead><tr><th>Prova</th>${AREAS.map(([, l]) => html`<th class="r">${l}</th>`)}<th class="r">Média</th></tr></thead><tbody>${[...list].reverse().map((m) => html`<tr key=${m.id}><td><button type="button" class="link strong" onClick=${() => openMock(m)}>${m.name || 'Simulado'}</button><small>${fmtDay(m.date)}</small></td>${AREAS.map(([k]) => html`<td class="r num">${m[k] || ''}</td>`)}<td class="r num"><b>${Math.round(avg(m))}</b></td></tr>`)}</tbody></table></div><//>`;
}
const openEssay = (e = {}) => openForm({ title: e.id ? 'Redação' : 'Nova redação', value: { date: today(), ...e }, fields: [{ k: 'theme', label: 'Tema', type: 'textarea', rows: 2, required: true }, { k: 'date', label: 'Dia', type: 'date', required: true }, ...COMPETENCES.map((c, i) => ({ k: `c${i + 1}`, label: `${i + 1}. ${c}`, type: 'select', half: i < 4, empty: 'Sem nota', options: [0, 40, 80, 120, 160, 200].map((n) => [String(n), String(n)]) })), { k: 'note', label: 'O que melhorar', type: 'textarea' }], onSave: (v) => { if (e.id) set(e.id, v); else add('essay', v); }, onDelete: removable(e, 'Redação apagada') });
const scoreOf = (e) => COMPETENCES.reduce((s, c, i) => s + Number(e[`c${i + 1}`] || 0), 0);
function Essays() {
  const list = all('essay').sort((a, b) => (a.date < b.date ? 1 : -1)); const scored = [...list].reverse().filter((e) => scoreOf(e));
  if (!list.length) return html`<${Card}><${Empty} icon="pencil" title="Nenhuma redação ainda" text="Guarde o tema, a nota de cada competência e o que melhorar na próxima."><${Btn} kind="primary" icon="plus" onClick=${() => openEssay()}>Anotar redação<//><//><//>`;
  return html`${scored.length > 1 && html`<${Card} title="Nota das redações"><${Line} label="Redação" points=${scored.map((e) => ({ label: fmtDay(e.date), value: scoreOf(e) }))} min=${0} max=${1000} /><//>`}
    <${Card} title="Redações" action=${html`<${IconBtn} icon="plus" label="Nova redação" onClick=${() => openEssay()} />`}><div class="rows">${list.map((e) => html`<button type="button" class="row press" key=${e.id} onClick=${() => openEssay(e)}><span class="row-main"><strong>${e.theme}</strong><small><span>${fmtDay(e.date)}</span>${e.note && html`<span>${e.note.slice(0, 80)}</span>`}</small></span>${scoreOf(e) ? html`<b class="num value">${scoreOf(e)}</b>` : html`<${Chip}>sem nota<//>`}</button>`)}</div><//>`;
}
export default function Enem({ tab }) {
  const view = ['simulados', 'redacao'].includes(tab) ? tab : 'conteudos'; const exam = prefs().examDate; const left = exam && diffDays(today(), exam);
  return html`<${Page} title="ENEM" sub=${exam ? (left > 0 ? `Faltam ${left} dias para a prova, ${fmtDay(exam)}.` : left === 0 ? 'A prova é hoje. Vai com calma.' : `A prova foi em ${fmtDay(exam)}.`) : 'Marque o dia da prova para ver a contagem.'} actions=${html`<${Btn} icon="calendar" onClick=${openExam}>${exam ? 'Mudar data' : 'Dia da prova'}<//>`}>
    <${Tabs} label="Partes do ENEM" value=${view} onChange=${(v) => go(v === 'conteudos' ? 'enem' : `enem/${v}`)} options=${[['conteudos', 'Conteúdos'], ['simulados', 'Simulados'], ['redacao', 'Redação']]} />
    ${view === 'conteudos' ? html`<${Subjects} />` : view === 'simulados' ? html`<${Mocks} />` : html`<${Essays} />`}<//>`;
}
