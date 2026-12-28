import { html, Card, Check, Icon, IconBtn, Bar, Cover, Chip, go, cx, pct } from '../lib/ui.js';
import { all, get, prefs, toggle } from '../lib/store.js';
import { today, greeting, fmtLong, cap, addDays, relDay, countdown, diffDays } from '../lib/dates.js';
import { CaptureBox } from '../lib/capture-box.js';
import { pending } from '../lib/capture.js';
import { agenda, nextBirthday } from '../lib/agenda.js';
import { AgendaRow } from '../lib/agenda-row.js';
import { Ribbon } from '../lib/ribbon.js';
import { TaskRow, openTask, byDue } from './tarefas.js';
import { openEvent, openBirthday } from './calendario.js';
import { habitsToday, habitDayId } from './habitos.js';
import { progressOf } from './livros.js';
import { goalState } from './metas.js';

export default function Inicio({ user }) {
  const now = today(); const hidden = prefs().hidden || [];
  const show = (id) => !hidden.includes(id);
  const tasks = all('task').filter((t) => !t.done); const due = tasks.filter((t) => (t.due && t.due <= now) || (t.flag && !t.due)).sort(byDue);
  const habits = habitsToday(); const doneHabits = habits.filter((x) => get(habitDayId(x.id, now)));
  const coming = agenda(now, addDays(now, 14), { routine: false, tasks: false, spans: false }).filter((a) => a.type !== 'aniversario' && !a.paid).slice(0, 6);
  const todayRoutine = agenda(now, now, { tasks: false, bills: false }).filter((a) => a.item?.repeat === 'weekly');
  const birthdays = all('birthday').map((b) => ({ ...b, next: nextBirthday(b, now) })).sort((a, b) => (a.next < b.next ? -1 : 1)).slice(0, 4);
  const books = all('book'); const reading = books.filter((b) => b.status === 'reading'); const read = books.filter((b) => b.status === 'done' && b.end?.startsWith(now.slice(0, 4)));
  const series = all('watch').filter((w) => w.status === 'watching'); const goals = all('goal').filter((g) => g.year === Number(now.slice(0, 4)) && !goalState(g).done && goalState(g).target).slice(0, 3);
  const waiting = pending().length;
  const stats = [[tasks.length, 'tarefas pendentes', 'tarefas'], show('habitos') && habits.length > 0 && [html`${doneHabits.length}<small>/${habits.length}</small>`, 'hábitos feitos hoje', 'habitos'], show('livros') && [read.length, `${read.length === 1 ? 'livro lido' : 'livros lidos'} em ${now.slice(0, 4)}`, 'livros'], waiting > 0 && [waiting, 'na caixa para decidir', 'entrada']].filter(Boolean);
  return html`<div class="page home"><header class="hello"><p class="muted">${cap(fmtLong(now))}</p><h1>${greeting()}, ${user.name.split(' ')[0]}.</h1></header>
    <${CaptureBox} />
    <div class="cols cols-side">
      <div class="stack">
        <${Ribbon} />
        <${Card} title="Para hoje" count=${due.length || null} action=${html`<${IconBtn} icon="plus" label="Nova tarefa para hoje" onClick=${() => openTask({ due: now })} />`}>
          ${due.length ? html`<div class="rows">${due.slice(0, 8).map((t) => html`<${TaskRow} key=${t.id} t=${t} showCat />`)}</div>` : html`<p class="nothing">Nada marcado para hoje.</p>`}
          ${due.length > 8 && html`<button type="button" class="link small" onClick=${() => go('tarefas')}>Ver as ${due.length}</button>`}
          ${todayRoutine.length > 0 && html`<div class="today-blocks">${todayRoutine.map((a) => html`<${Chip} color=${a.color}>${a.time ? `${a.time} ` : ''}${a.title}<//>`)}</div>`}<//>
        ${(reading.length > 0 || series.length > 0 || goals.length > 0) && html`<${Card} title="Em andamento"><div class="rows">
          ${show('livros') && reading.slice(0, 3).map((b) => html`<button type="button" class="row press" onClick=${() => go('livros')}><${Cover} id=${b.cover} title=${b.title} cls="cover-s" /><span class="row-main"><strong>${b.title}</strong><${Bar} value=${progressOf(b)} label=${`Lido de ${b.title}`} color=${0} /></span><span class="row-end num">${Math.round(progressOf(b) * 100)}%</span></button>`)}
          ${show('filmes') && series.slice(0, 3).map((w) => html`<button type="button" class="row press" onClick=${() => go('filmes')}><${Cover} id=${w.cover} title=${w.title} cls="cover-s" /><span class="row-main"><strong>${w.title}</strong><${Bar} value=${w.ep || 0} max=${w.eps || 1} label=${`Visto de ${w.title}`} color=${1} /></span><span class="row-end num">ep. ${w.ep || 0}${w.eps ? `/${w.eps}` : ''}</span></button>`)}
          ${show('metas') && goals.map((g) => { const s = goalState(g); return html`<button type="button" class="row press" onClick=${() => go('metas')}><span class="tile-icon"><${Icon} name="target" /></span><span class="row-main"><strong>${g.title}</strong><${Bar} value=${s.current} max=${s.target} label=${g.title} color=${3} /></span><span class="row-end num">${pct(s.current, s.target)}%</span></button>`; })}</div><//>`}
      </div>
      <div class="stack">
        <${Card} cls="stats"><div class="stat-line">${stats.map(([n, label, to]) => html`<button type="button" class="stat press" onClick=${() => go(to)}><b>${n}</b><span>${label}</span></button>`)}</div><//>
        ${show('habitos') && habits.length > 0 && html`<${Card} title="Hábitos de hoje"><div class="habit-dots">${habits.map((x) => { const on = Boolean(get(habitDayId(x.id, now))); return html`<div class=${cx('habit-dot', on && 'on')}><${Check} round color=${x.color ?? 0} on=${on} label=${x.name} onChange=${() => toggle('habitday', habitDayId(x.id, now), { habit: x.id, date: now })} /><span>${x.name}</span></div>`; })}</div><//>`}
        <${Card} title="Próximos dias" action=${html`<${IconBtn} icon="plus" label="Novo evento" onClick=${() => openEvent()} />`}>
          ${coming.length ? html`<div class="rows">${coming.map((a) => html`<${AgendaRow} a=${a} />`)}</div>` : html`<p class="nothing">Sem compromissos nas próximas duas semanas.</p>`}<//>
        <${Card} title="Aniversários" action=${html`<${IconBtn} icon="plus" label="Novo aniversário" onClick=${() => openBirthday()} />`}>
          ${birthdays.length ? html`<div class="rows">${birthdays.map((b) => html`<button type="button" class="row press" onClick=${() => openBirthday(b)}><span class="row-main"><strong>${b.name}</strong><small><span>${relDay(b.next)}</span></small></span><span class=${cx('row-end', diffDays(now, b.next) <= 7 && 'late')}>${countdown(b.next)}</span></button>`)}</div>` : html`<p class="nothing">Guarde aqui as datas de quem importa.</p>`}<//>
      </div></div></div>`;
}
