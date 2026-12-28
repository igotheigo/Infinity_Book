import { html, useState, Page, Card, Btn, Check, Bar, IconBtn, Empty, plural, cx, pct } from '../lib/ui.js';
import { all, add, set } from '../lib/store.js';
import { openForm, removable } from '../lib/form.js';
import { today, diffDays, fmtDay, MONTHS, cap } from '../lib/dates.js';
import { EDIT } from '../lib/nav.js';
import { toast } from '../lib/toast.js';
import { seenIn } from './filmes.js';
import { doneFirsts } from './primeiras.js';

export const GOAL_AREAS = [['estudos', 'Estudos', 0], ['idiomas', 'Idiomas', 2], ['leitura', 'Leitura', 5], ['saude', 'Saúde', 3], ['financas', 'Finanças', 1], ['casa', 'Casa', 6], ['viagens', 'Viagens', 7], ['cnh', 'CNH', 3], ['pessoal', 'Pessoal', 4]];
const AUTO = [['', 'Eu atualizo'], ['books', 'Livros lidos no ano'], ['watch', 'Filmes e séries vistos no ano'], ['firsts', '52 primeiras vezes feitas']];
export function goalState(g) {
  const when = g.month ? `${g.year}-${String(g.month).padStart(2, '0')}` : String(g.year);
  const current = g.auto === 'books' ? all('book').filter((b) => b.status === 'done' && b.end?.startsWith(when)).length : g.auto === 'watch' ? seenIn(when).length : g.auto === 'firsts' ? doneFirsts(g.year) : g.current || 0;
  return { current, target: g.target || 0, done: Boolean(g.done || (g.target && current >= g.target)) };
}
const yearNow = () => Number(today().slice(0, 4));
export const openGoal = (g = {}) => openForm({ title: g.id ? 'Meta' : `Meta para ${g.year || yearNow()}`, value: { year: yearNow(), area: 'pessoal', current: 0, auto: '', ...g }, fields: [{ k: 'title', label: 'Meta', required: true, placeholder: 'Ler 20 livros' }, { k: 'area', label: 'Área', type: 'chips', required: true, options: GOAL_AREAS }, { k: 'year', label: 'Ano', type: 'number', min: 2020, max: 2100, step: 1, half: true, required: true, check: (x) => (x < 2020 || x > 2100 ? 'Confira o ano.' : null) }, { k: 'month', label: 'Só para um mês', type: 'select', half: true, empty: 'O ano inteiro', options: MONTHS.map((m, i) => [String(i + 1), cap(m)]) }, { k: 'target', label: 'Número a alcançar', type: 'number', half: true, hint: 'Vazio se não tem número.' }, { k: 'unit', label: 'De quê', half: true, placeholder: 'livros', when: (v) => v.target > 0 }, { k: 'current', label: 'Já fiz', type: 'number', half: true, when: (v) => v.target > 0 && !v.auto }, { k: 'auto', label: 'Quem conta', type: 'select', options: AUTO, when: (v) => v.target > 0, hint: 'O painel pode contar sozinho pelo que você registra.' }, { k: 'note', label: 'Por que essa meta', type: 'textarea', rows: 2 }], onSave: (v) => { if (g.id) set(g.id, v); else add('goal', v); }, onDelete: removable(g, 'Meta apagada') });
EDIT.goal = openGoal;

export const goalsOf = (ym) => all('goal').filter((g) => g.year === Number(ym.slice(0, 4)) && Number(g.month) === Number(ym.slice(5)));
export function Goal({ g }) {
  const s = goalState(g); const color = (GOAL_AREAS.find(([k]) => k === g.area) || GOAL_AREAS[8])[2]; const n = (x) => Number(x).toLocaleString('pt-BR');
  const [text, setText] = useState(null);
  const update = (raw) => { const v = Math.max(0, Number(String(raw).replace(',', '.')) || 0); setText(null); if (v === s.current) return; const hit = v >= g.target && s.current < g.target; set(g.id, { current: v, doneAt: v >= g.target ? g.doneAt || today() : null }); if (hit) toast(`Meta alcançada: ${g.title}`); };
  const check = (v) => { set(g.id, { done: v, doneAt: v ? today() : null, ...(!v && g.target && !g.auto && s.current >= g.target ? { current: g.target - 1 } : {}) }); if (v) toast(`Meta alcançada: ${g.title}`, { action: 'Desfazer', onAction: () => set(g.id, { done: null, doneAt: null }) }); };
  return html`<div class=${cx('goal', s.done && 'done')}><${Check} on=${s.done} color=${color} label=${`Alcancei: ${g.title}`} onChange=${check} /><div class="grow"><button type="button" class="row-main press" onClick=${() => openGoal(g)}><strong>${g.title}</strong>${g.month && html`<small>só em ${MONTHS[g.month - 1]}</small>`}${s.done && g.doneAt ? html`<small>alcançada em ${fmtDay(g.doneAt)}</small>` : g.note && html`<small>${g.note}</small>`}</button>
    ${s.target > 0 && html`<${Bar} value=${s.current} max=${s.target} color=${color} label=${g.title} /><div class="goal-n">${g.auto ? html`<b class="num">${n(s.current)}</b>` : html`<div class="stepn"><${IconBtn} icon="minus" size=${16} label=${`Menos um em ${g.title}`} disabled=${s.current <= 0} onClick=${() => update(s.current - 1)} /><input type="text" inputmode="decimal" aria-label=${`Progresso de ${g.title}`} value=${text ?? String(s.current).replace('.', ',')} onInput=${(e) => setText(e.target.value)} onBlur=${(e) => text != null && update(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Enter') e.target.blur(); }} /><${IconBtn} icon="plus" size=${16} label=${`Mais um em ${g.title}`} onClick=${() => update(s.current + 1)} /></div>`}<span>de ${n(s.target)} ${g.unit || ''}</span><b class="num pct">${pct(s.current, s.target)}%</b></div>`}</div></div>`;
}
export default function Metas() {
  const now = today(); const y0 = yearNow(); const list = all('goal'); const years = [...new Set([y0, y0 + 1, ...list.map((g) => g.year)])].sort(); const reached = list.filter((g) => goalState(g).done).length;
  const when = (y) => (y === y0 ? `ainda este ano, ${diffDays(now, `${y}-12-31`) === 0 ? 'último dia' : `faltam ${plural(diffDays(now, `${y}-12-31`), 'dia', 'dias')}`}` : y === y0 + 1 ? 'próximo ano' : y > y0 ? `daqui a ${y - y0} anos` : `há ${plural(y0 - y, 'ano', 'anos')}`);
  return html`<${Page} title="Metas" sub=${list.length ? `${plural(list.length, 'meta planejada', 'metas planejadas')}, ${plural(reached, 'alcançada', 'alcançadas')}` : 'Ano a ano. Atualize o número e a barra anda.'} actions=${html`<${Btn} kind="primary" icon="plus" onClick=${() => openGoal({ year: now.slice(5, 7) === '12' ? y0 + 1 : y0 })}>Nova meta<//>`}>
    <div class="cols">${years.map((y) => { const inYear = list.filter((g) => g.year === y); const done = inYear.filter((g) => goalState(g).done).length;
      return html`<${Card} key=${y} cls=${cx('year-card', y < y0 && 'past')}><header class="year-head"><b>${y}</b><span>${when(y)}</span>${inYear.length > 0 && html`<em class="chip">${done} de ${inYear.length}</em>`}</header>
        ${inYear.length ? GOAL_AREAS.filter(([k]) => inYear.some((g) => (g.area || 'pessoal') === k)).map(([k, l, c]) => html`<h3 class="group-title"><i class="dot" style=${{ '--accent': `var(--c${c})` }}></i>${l}</h3>${inYear.filter((g) => (g.area || 'pessoal') === k).sort((a, b) => a.at - b.at).map((g) => html`<${Goal} key=${g.id} g=${g} />`)}`) : html`<${Empty} icon="target" title=${`Nenhuma meta para ${y}`} text=${`Escreva “ler 20 livros em ${y}” na caixa de entrada ou adicione aqui.`} />`}
        <div class="more"><${Btn} icon="plus" kind="plain" onClick=${() => openGoal({ year: y })}>Meta para ${y}<//></div><//>`; })}</div><//>`;
}
