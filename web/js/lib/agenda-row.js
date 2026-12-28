import { html, Chip } from './ui.js';
import { today, relDay, cap, fmtDay } from './dates.js';
import { TYPES } from './agenda.js';
import { EDIT } from './nav.js';
import { moneyShort } from './money.js';

export function AgendaRow({ a }) {
  const more = [a.last ? `até ${fmtDay(a.last)}` : null, a.time ? `${a.time}${a.end ? ` às ${a.end}` : ''}` : null, a.type === 'conta' && a.item.value ? moneyShort(a.item.value) : null, a.type === 'aniversario' && a.age ? `faz ${a.age} anos` : null, a.paid ? 'paga' : null].filter(Boolean);
  return html`<button type="button" class="row press agenda-row" disabled=${!a.item} onClick=${() => EDIT[a.kind]?.(a.item, a)}><i class="line" style=${{ '--accent': `var(--c${a.color})` }}></i>
    <span class="row-main"><strong>${a.title}</strong><small><span class=${a.date === today() ? 'late' : ''}>${cap(relDay(a.date))}</span>${more.map((m) => html`<span>${m}</span>`)}</small></span><${Chip} color=${a.color}>${TYPES[a.type][0]}<//></button>`;
}

