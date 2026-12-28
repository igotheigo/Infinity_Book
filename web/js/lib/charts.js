import { html, useState, useWidth } from './ui.js';

// Rosca com vão entre as fatias. A legenda ao lado traz nome, valor e parte: nada depende só da cor.
export function Donut({ parts, format, label }) {
  const [on, setOn] = useState(null);
  const total = parts.reduce((s, p) => s + p.value, 0); const R = 42; const C = 2 * Math.PI * R; let from = 0;
  const shown = parts.find((p) => p.id === on);
  return html`<div class="donut"><svg viewBox="0 0 120 120" role="img" aria-label=${`${label}: ${parts.map((p) => `${p.label} ${format(p.value)}`).join(', ')}`}>
      ${parts.map((p) => { const len = (p.value / total) * C; const gap = parts.length > 1 ? Math.min(2.4, len * 0.4) : 0; const arc = html`<circle key=${p.id} cx="60" cy="60" r=${R} fill="none" stroke=${`var(--c${p.color})`} stroke-width=${on === p.id ? 17 : 14} stroke-dasharray=${`${Math.max(0.5, len - gap)} ${C}`} stroke-dashoffset=${-from - gap / 2} transform="rotate(-90 60 60)" opacity=${on && on !== p.id ? 0.35 : 1} onPointerEnter=${() => setOn(p.id)} onPointerLeave=${() => setOn(null)} />`; from += len; return arc; })}
      <text x="60" y="57" text-anchor="middle" class="d-l">${shown ? shown.label : 'Total'}</text><text x="60" y="71" text-anchor="middle" class="d-n">${format(shown ? shown.value : total)}</text></svg>
    <ul>${parts.map((p) => html`<li key=${p.id} class=${on === p.id ? 'on' : ''} onPointerEnter=${() => setOn(p.id)} onPointerLeave=${() => setOn(null)}><i class="dot" style=${{ '--accent': `var(--c${p.color})` }}></i><span>${p.label}</span><b class="num">${format(p.value)}</b><em class="num">${Math.round((p.value / total) * 100)}%</em></li>`)}</ul></div>`;
}

// Colunas lado a lado por mês (até duas séries), com valores no toque e em tabela para leitores de tela.
export function Pairs({ rows, series, format, label }) {
  const [on, setOn] = useState(null); const max = Math.max(1, ...rows.flatMap((r) => r.values));
  return html`<div class="pairs"><div class="legend">${series.map((s) => html`<span><i class="dot" style=${{ '--accent': `var(--c${s.color})` }}></i>${s.label}</span>`)}</div>
    <div class="pairs-plot" aria-hidden="true">${rows.map((r, i) => html`<button type="button" tabindex="-1" class=${on === i ? 'on' : ''} onPointerEnter=${() => setOn(i)} onPointerLeave=${() => setOn(null)} onClick=${() => setOn(i)}><span class="pairs-bars">${r.values.map((v, k) => html`<i style=${{ '--accent': `var(--c${series[k].color})`, height: `${v ? Math.max(2, (v / max) * 100) : 0}%` }}></i>`)}</span><small>${r.label}</small></button>`)}</div>
    <p class="pairs-read">${on != null ? html`<b>${rows[on].label}</b> ${series.map((s, k) => `${s.label.toLowerCase()} ${format(rows[on].values[k])}`).join(', ')}` : html`Toque em um mês para ver os valores.`}</p>
    <table class="sr"><caption>${label}</caption><tr><th>Mês</th>${series.map((s) => html`<th>${s.label}</th>`)}</tr>${rows.map((r) => html`<tr><td>${r.label}</td>${r.values.map((v) => html`<td>${format(v)}</td>`)}</tr>`)}</table></div>`;
}

// Linha de uma série só; o título do cartão diz o que ela mostra.
export function Line({ points, format = (v) => v, min, max, label }) {
  const [on, setOn] = useState(null); const [box, width] = useWidth();
  if (points.length < 2) return null;
  const W = Math.max(240, width); const H = 180; const L = 40; const B = 24; const T = 14; const lo = min ?? Math.min(...points.map((p) => p.value)); const hi = max ?? Math.max(...points.map((p) => p.value)); const span = hi - lo || 1;
  const x = (i) => L + ((W - L - 16) * i) / (points.length - 1); const y = (v) => T + (H - T - B) * (1 - (v - lo) / span);
  const ticks = [lo, lo + span / 2, hi]; const k = on ?? points.length - 1;
  const move = (e) => { const b = e.currentTarget.getBoundingClientRect(); const px = ((e.clientX - b.left) / b.width) * W; setOn(Math.max(0, Math.min(points.length - 1, Math.round(((px - L) / (W - L - 16)) * (points.length - 1))))); };
  return html`<div class="line-chart" ref=${box}><p class="pairs-read"><b>${format(points[k].value)}</b> ${points[k].label}</p><svg viewBox=${`0 0 ${W} ${H}`} role="img" aria-label=${`${label}: ${points.map((p) => `${p.label} ${format(p.value)}`).join(', ')}`} onPointerMove=${move} onPointerDown=${move} onPointerLeave=${() => setOn(null)}>
    ${ticks.map((t) => html`<line class="grid" x1=${L} x2=${W - 16} y1=${y(t)} y2=${y(t)} /><text class="axis" x=${L - 8} y=${y(t) + 4} text-anchor="end">${format(Math.round(t))}</text>`)}
    ${on != null && html`<line class="cross" x1=${x(k)} x2=${x(k)} y1=${T} y2=${H - B} />`}
    <polyline points=${points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')} />
    ${points.map((p, i) => html`<circle cx=${x(i)} cy=${y(p.value)} r=${i === k ? 6 : 4} />`)}
    <text class="axis" x=${x(0)} y=${H - 4} text-anchor="start">${points[0].label}</text><text class="axis" x=${x(points.length - 1)} y=${H - 4} text-anchor="end">${points.at(-1).label}</text></svg></div>`;
}
