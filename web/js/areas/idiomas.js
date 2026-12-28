import { html, useState, Page, Card, Btn, IconBtn, Empty, Tabs, Bar, Chip, openSheet, SheetHead, plural, openMenu } from '../lib/ui.js';
import { all, add, set, remove } from '../lib/store.js';
import { openForm, removable } from '../lib/form.js';
import { today, addDays, monday, relDay, WEEK3, weekday } from '../lib/dates.js';
import { EDIT } from '../lib/nav.js';
import { TaskRow } from './tarefas.js';
import { buzz } from '../lib/spring.js';

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']; const SKILLS = [['ouvir', 'Ouvir'], ['falar', 'Falar'], ['ler', 'Ler'], ['escrever', 'Escrever'], ['geral', 'Misturado']];
const BOX = [0, 1, 3, 7, 16, 35]; // dias até rever, por acerto seguido
const openLang = (l = {}) => openForm({ title: l.id ? 'Idioma' : 'Novo idioma', value: { level: 'A1', goal: 60, ...l }, fields: [{ k: 'name', label: 'Idioma', required: true, list: ['Inglês', 'Espanhol', 'Francês', 'Italiano', 'Alemão', 'Japonês', 'Coreano', 'Mandarim', 'Libras'] }, { k: 'level', label: 'Nível atual', type: 'chips', required: true, options: LEVELS.map((x) => [x, x]) }, { k: 'goal', label: 'Meta por semana', type: 'number', unit: 'min', step: 5, min: 0 }], onSave: (v) => { if (l.id) set(l.id, v); else add('lang', v); }, onDelete: l.id ? () => remove([l.id, ...all('word').filter((w) => w.lang === l.id).map((w) => w.id), ...all('langlog').filter((w) => w.lang === l.id).map((w) => w.id)], `${l.name} apagado`) : undefined });
const openLog = (lang, g = {}) => openForm({ title: 'Tempo de estudo', value: { date: today(), min: 20, skill: 'geral', ...g }, fields: [{ k: 'min', label: 'Quantos minutos', type: 'number', unit: 'min', min: 1, step: 1, required: true, half: true }, { k: 'date', label: 'Dia', type: 'date', required: true, half: true }, { k: 'skill', label: 'O que praticou', type: 'chips', required: true, options: SKILLS }, { k: 'note', label: 'Com o quê', placeholder: 'Série, podcast, aula…' }], onSave: (v) => { if (g.id) set(g.id, v); else add('langlog', { ...v, lang }); }, onDelete: removable(g, 'Registro apagado') });
const openWord = (w = {}) => openForm({ title: w.id ? 'Palavra' : 'Nova palavra', value: { lang: all('lang')[0]?.id, ...w }, fields: [{ k: 'front', label: 'Palavra ou frase', required: true, autocapitalize: 'off' }, { k: 'back', label: 'Significado', required: true, autocapitalize: 'off' }, { k: 'example', label: 'Exemplo', type: 'textarea', rows: 2 }], onSave: (v) => { if (w.id) set(w.id, v); else add('word', { ...v, box: 0, next: today() }); }, onDelete: removable(w, 'Palavra apagada') });
EDIT.lang = openLang; EDIT.word = openWord;
const dueWords = (lang) => all('word').filter((w) => w.lang === lang && (w.next || '') <= today());

function practice(lang) {
  const deck = dueWords(lang.id).sort((a, b) => (a.next < b.next ? -1 : 1)).slice(0, 30); const total = deck.length;
  openSheet(({ dismiss, drag }) => {
    const [i, setI] = useState(0); const [open, setOpen] = useState(false); const [ok, setOk] = useState(0); const [cards] = useState(() => [...deck]); const w = cards[i];
    const answer = (right) => { buzz(); const box = right ? Math.min(BOX.length - 1, (w.box || 0) + 1) : 0; set(w.id, { box, next: addDays(today(), right ? BOX[box] : 0) }); if (!right && cards.length < total + 20) cards.push({ ...w, box: 0 }); else if (right) setOk(ok + 1); setOpen(false); setI(i + 1); };
    return html`<${SheetHead} title=${`${lang.name}, revisão`} drag=${drag} right=${html`<${IconBtn} icon="x" label="Fechar" onClick=${dismiss} />`} /><div class="sheet-body practice">${w ? html`<${Bar} value=${i} max=${cards.length} color=${1} label="Andamento" />
      <button type="button" class="flash press" onClick=${() => setOpen(!open)} aria-live="polite"><strong>${w.front}</strong>${open ? html`<span>${w.back}</span>${w.example && html`<em>${w.example}</em>`}` : html`<small>Toque para ver o significado</small>`}</button>
      ${open ? html`<div class="two"><${Btn} onClick=${() => answer(false)}>Ainda não<//><${Btn} kind="primary" onClick=${() => answer(true)}>Lembrei<//></div>` : html`<${Btn} kind="primary" onClick=${() => setOpen(true)}>Mostrar<//>`}`
      : html`<${Empty} icon="party-popper" title="Revisão feita" text=${`${plural(ok, 'palavra lembrada', 'palavras lembradas')}. As que você errou voltam ainda hoje.`}><${Btn} kind="primary" onClick=${dismiss}>Fechar<//><//>`}</div>`;
  }, { title: 'Revisão de palavras' });
}

export default function Idiomas() {
  const langs = all('lang'); const [id, setId] = useState(null); const lang = langs.find((l) => l.id === id) || langs[0];
  if (!lang) return html`<${Page} title="Idiomas"><${Card}><${Empty} icon="languages" title="Qual idioma você quer aprender?" text="Acompanhe os minutos por semana e revise palavras no intervalo certo para não esquecer."><${Btn} kind="primary" icon="plus" onClick=${() => openLang()}>Adicionar idioma<//><//><//><//>`;
  const now = today(); const week = Array.from({ length: 7 }, (_, i) => addDays(monday(now), i)); const logs = all('langlog').filter((g) => g.lang === lang.id).sort((a, b) => (a.date < b.date ? 1 : -1));
  const perDay = week.map((d) => logs.filter((g) => g.date === d).reduce((s, g) => s + g.min, 0)); const total = perDay.reduce((a, b) => a + b, 0); const max = Math.max(30, ...perDay); const words = all('word').filter((w) => w.lang === lang.id).sort((a, b) => b.at - a.at); const due = dueWords(lang.id).length; const tasks = all('task').filter((t) => t.lang === lang.id && !t.done); const skill = Object.fromEntries(SKILLS);
  return html`<${Page} title="Idiomas" actions=${html`<${Btn} icon="plus" onClick=${() => openLang()}>Idioma<//><${Btn} kind="primary" icon="clock" onClick=${() => openLog(lang.id)}>Anotar tempo<//>`}>
    <div class="toolbar">${langs.length > 1 && html`<${Tabs} label="Idioma" value=${lang.id} onChange=${setId} options=${langs.map((l) => [l.id, l.name])} />`}</div>
    <div class="cols"><${Card} title=${lang.name} note=${`nível ${lang.level}`} action=${html`<${IconBtn} icon="pencil" label=${`Editar ${lang.name}`} onClick=${() => openLang(lang)} />`}>
        <p class="lead"><b>${total} min</b> nesta semana${lang.goal ? `, meta de ${lang.goal}` : ''}</p>${lang.goal ? html`<${Bar} value=${total} max=${lang.goal} color=${1} label="Meta da semana" />` : null}
        <div class="columns week-cols" role="img" aria-label=${week.map((d, i) => `${WEEK3[weekday(d)]} ${perDay[i]} minutos`).join(', ')}>${week.map((d, i) => html`<div class=${d === now ? 'on' : ''}><em>${perDay[i] || ''}</em><i style=${{ height: `${(perDay[i] / max) * 100}%` }}></i><span>${WEEK3[weekday(d)]}</span></div>`)}</div><//>
      <${Card} title="Palavras" count=${words.length || null} action=${html`<${IconBtn} icon="plus" label="Nova palavra" onClick=${() => openWord({ lang: lang.id })} />`}>
        ${due ? html`<div class="review-call"><div class="grow"><strong>${plural(due, 'palavra', 'palavras')} para revisar</strong></div><${Btn} kind="primary" icon="play" onClick=${() => practice(lang)}>Revisar<//></div>` : words.length ? html`<p class="nothing">Tudo revisado por hoje.</p>` : html`<${Empty} title="Guarde a primeira palavra" text=${`Na caixa de entrada: “${lang.name.toLowerCase()}: palavra = significado”.`} />`}
        ${words.length > 0 && html`<div class="rows">${words.slice(0, 8).map((w) => html`<button type="button" class="row press" key=${w.id} onClick=${() => openWord(w)}><span class="row-main"><strong>${w.front}</strong><small><span>${w.back}</span></small></span><span class="boxes" title=${`Acertos seguidos: ${w.box || 0}`}>${[1, 2, 3, 4, 5].map((n) => html`<i class=${(w.box || 0) >= n ? 'on' : ''}></i>`)}</span></button>`)}</div>${words.length > 8 && html`<button type="button" class="link small" onClick=${() => openMenu('Todas as palavras', words.map((w) => ({ icon: 'languages', label: `${w.front}: ${w.back}`, run: () => openWord(w) })))}>Ver todas (${words.length})</button>`}`}<//></div>
    ${tasks.length > 0 && html`<${Card} title="Para fazer"><div class="rows">${tasks.map((t) => html`<${TaskRow} key=${t.id} t=${t} />`)}</div><//>`}
    ${logs.length > 0 && html`<${Card} title="Últimos estudos"><div class="rows">${logs.slice(0, 10).map((g) => html`<button type="button" class="row press" key=${g.id} onClick=${() => openLog(lang.id, g)}><span class="row-main"><strong>${g.note || skill[g.skill] || 'Estudo'}</strong><small><span>${relDay(g.date)}</span></small></span><${Chip}>${g.min} min<//></button>`)}</div><//>`}<//>`;
}
