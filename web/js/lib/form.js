// Um formulário só para tudo: cada tela descreve os campos e recebe o valor pronto.
import { html, openSheet, SheetHead, Btn, IconBtn, Icon, Stars, Switch, Photo, useState, useRef, cx } from './ui.js';
import { parseMoney, moneyInput } from './money.js';
import { today, addDays, relDay } from './dates.js';
import { remove, uploadPhoto } from './store.js';
import { toast } from './toast.js';

const blank = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);

export function openForm({ title, fields, value = {}, onSave, onDelete, saveLabel = 'Salvar', extra, derive }) {
  let draft = null;
  const initial = value;
  const reopen = (saved) => openForm({ title, fields, value: saved, onSave, onDelete, saveLabel, extra, derive });
  openSheet(({ close, dismiss, drag }) => {
    const [v, setV] = useState(() => ({ ...Object.fromEntries(fields.filter((f) => f.default !== undefined).map((f) => [f.k, f.default])), ...initial }));
    const [errors, setErrors] = useState({});
    const [busy, setBusy] = useState(false);
    const change = (k, x) => { const next = derive ? derive({ ...v, [k]: x }, k) : { ...v, [k]: x }; draft = next; setV(next); if (errors[k]) setErrors({ ...errors, [k]: null }); };
    const shown = fields.filter((f) => !f.when || f.when(v));
    const submit = async (e) => {
      e?.preventDefault();
      if (busy) return;
      const bad = {};
      for (const f of shown) {
        if (f.required && blank(v[f.k])) bad[f.k] = f.missing || 'Preencha este campo.';
        else if (f.check && !blank(v[f.k])) { const m = f.check(v[f.k], v); if (m) bad[f.k] = m; }
      }
      setErrors(bad);
      if (Object.keys(bad).length) { document.getElementById(`f-${Object.keys(bad)[0]}`)?.focus(); return; }
      const out = { ...v };
      for (const f of fields) if (f.when && !f.when(v)) out[f.k] = null;
      setBusy(true);
      try { const r = await onSave(out); draft = null; if (r !== false) close(); } catch (error) { toast(error.message, { tone: 'error' }); }
      setBusy(false);
    };
    return html`<${SheetHead} title=${title} drag=${drag} left=${html`<${Btn} kind="plain" onClick=${dismiss}>Cancelar<//>`} right=${html`<${Btn} kind="primary" small onClick=${submit} disabled=${busy}>${saveLabel}<//>`} />
      <form class="form" onSubmit=${submit} novalidate>
        <div class="form-grid">${shown.map((f, i) => html`<${Field} key=${f.k} f=${f} v=${v} value=${v[f.k]} error=${errors[f.k]} onChange=${(x) => change(f.k, x)} first=${i === 0 && !initial.id} />`)}</div>
        ${extra && extra(v, change, close)}
        ${onDelete && html`<${Btn} kind="danger" icon="trash-2" cls="form-delete" onClick=${() => { draft = null; close(); onDelete(); }}>Apagar<//>`}
        <button type="submit" hidden></button>
      </form>`;
  }, {
    title,
    onDismiss: () => { const saved = draft; if (saved) toast('Rascunho descartado', { action: 'Voltar a ele', onAction: () => reopen(saved) }); },
  });
}

function Field({ f, v, value, error, onChange, first }) {
  const id = `f-${f.k}`;
  const describe = error ? `${id}-e` : f.hint ? `${id}-h` : undefined;
  const common = { id, 'aria-invalid': error ? 'true' : undefined, 'aria-describedby': describe, placeholder: f.placeholder, 'data-autofocus': first ? '' : undefined };
  const options = typeof f.options === 'function' ? f.options(v) : f.options;
  let control;
  let group = false;
  switch (f.type) {
    case 'textarea': control = html`<textarea ...${common} rows=${f.rows || 3} value=${value ?? ''} onInput=${(e) => onChange(e.target.value)}></textarea>`; break;
    case 'lines': control = html`<textarea ...${common} rows=${f.rows || 4} value=${Array.isArray(value) ? value.join('\n') : value ?? ''} onInput=${(e) => onChange(e.target.value.split('\n'))}></textarea>`; break;
    case 'number': control = html`<div class="with-unit"><input ...${common} type="number" inputmode="decimal" step=${f.step || 'any'} min=${f.min ?? 0} max=${f.max} value=${value ?? ''} onInput=${(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />${f.unit && html`<span>${f.unit}</span>`}</div>`; break;
    case 'money': control = html`<${MoneyInput} common=${common} value=${value} onChange=${onChange} />`; break;
    case 'date': control = html`<div class="date-field"><input ...${common} type="date" value=${value ?? ''} onInput=${(e) => onChange(e.target.value)} />${f.quick && html`<div class="quick">${[[today(), 'Hoje'], [addDays(today(), 1), 'Amanhã'], [addDays(today(), 7), relDay(addDays(today(), 7))], ['', 'Sem data']].map(([d, l]) => html`<button type="button" aria-pressed=${(value || '') === d ? 'true' : 'false'} onClick=${() => onChange(d)}>${l}</button>`)}</div>`}</div>`; break;
    case 'time': control = html`<input ...${common} type="time" value=${value ?? ''} onInput=${(e) => onChange(e.target.value)} />`; break;
    case 'select': control = html`<select ...${common} value=${value ?? ''} onChange=${(e) => onChange(e.target.value)}>${f.empty && html`<option value="">${f.empty}</option>`}${options.map(([k, l]) => html`<option value=${k} selected=${k === value}>${l}</option>`)}</select>`; break;
    case 'chips': group = true; control = html`<div class="chips" role="radiogroup" aria-labelledby=${`${id}-l`}>${options.map(([k, l]) => html`<button type="button" role="radio" aria-checked=${k === value ? 'true' : 'false'} onClick=${() => onChange(k === value && !f.required && f.default === undefined ? '' : k)}>${l}</button>`)}</div>`; break;
    case 'cats': group = true; control = html`<div class="cats" role="radiogroup" aria-labelledby=${`${id}-l`}>${options.map((c) => html`<button type="button" role="radio" key=${c.id} aria-checked=${c.id === value ? 'true' : 'false'} style=${{ '--k': c.hex }} onClick=${() => onChange(c.id)}><span class="cat-pic"><${Icon} name=${c.icon} /></span>${c.name}</button>`)}</div>`; break;
    case 'swatch': group = true; control = html`<div class="pick" role="radiogroup" aria-labelledby=${`${id}-l`}>${options.map((o) => html`<button type="button" role="radio" key=${o.k} aria-label=${o.label} title=${o.label} aria-checked=${o.k === value ? 'true' : 'false'} style=${{ '--k': o.hex || v.hex }} onClick=${() => onChange(o.k)}>${o.icon ? html`<${Icon} name=${o.icon} />` : html`<i></i>`}</button>`)}</div>`; break;
    case 'days': group = true; control = html`<div class="chips chips-days" role="group" aria-labelledby=${`${id}-l`}>${[[1, 'S', 'segunda'], [2, 'T', 'terça'], [3, 'Q', 'quarta'], [4, 'Q', 'quinta'], [5, 'S', 'sexta'], [6, 'S', 'sábado'], [0, 'D', 'domingo']].map(([d, l, full]) => { const on = (value || []).includes(d); return html`<button type="button" aria-label=${full} aria-pressed=${on ? 'true' : 'false'} onClick=${() => onChange(on ? value.filter((x) => x !== d) : [...(value || []), d])}>${l}</button>`; })}</div>`; break;
    case 'toggle': return html`<div class="field field-row"><label id=${`${id}-l`}>${f.label}${f.hint && html`<small>${f.hint}</small>`}</label><${Switch} on=${Boolean(value)} onChange=${onChange} label=${f.label} /></div>`;
    case 'stars': group = true; control = html`<${Stars} value=${value} onChange=${onChange} label=${f.label} />`; break;
    case 'color': group = true; control = html`<div class="swatches" role="radiogroup" aria-labelledby=${`${id}-l`}>${['Roxo', 'Rosa claro', 'Violeta', 'Rosa forte', 'Lilás', 'Ameixa', 'Rosa lilás', 'Azul violeta'].map((name, i) => html`<button type="button" role="radio" aria-label=${name} title=${name} aria-checked=${(value ?? 0) === i ? 'true' : 'false'} style=${{ '--accent': `var(--c${i})` }} onClick=${() => onChange(i)}></button>`)}</div>`; break;
    case 'photo': group = true; control = html`<${PhotoInput} id=${id} value=${value} onChange=${onChange} />`; break;
    default: control = html`<input ...${common} type=${f.type === 'password' ? 'password' : f.type === 'url' ? 'url' : 'text'} autocomplete=${f.autocomplete || 'off'} autocapitalize=${f.autocapitalize || 'sentences'} maxlength=${f.max || 300} list=${f.list ? `${id}-list` : undefined} value=${value ?? ''} onInput=${(e) => onChange(e.target.value)} />${f.list && html`<datalist id=${`${id}-list`}>${(typeof f.list === 'function' ? f.list(v) : f.list).map((o) => html`<option value=${o}></option>`)}</datalist>`}`;
  }
  return html`<div class=${cx('field', f.half && 'half', error && 'has-error')}>
    ${group ? html`<span class="label" id=${`${id}-l`}>${f.label}</span>` : html`<label for=${id}>${f.label}</label>`}${control}
    ${error ? html`<p class="field-error" id=${`${id}-e`}>${error}</p>` : f.hint && html`<p class="hint" id=${`${id}-h`}>${f.hint}</p>`}</div>`;
}
export function MoneyInput({ common = {}, value, onChange, cls }) {
  const [text, setText] = useState(() => moneyInput(value || value === 0 ? value : null));
  return html`<div class=${cx('with-unit money', cls)}><span>R$</span><input ...${common} type="text" inputmode="decimal" autocomplete="off" placeholder=${common.placeholder || '0,00'} value=${text} onInput=${(e) => { setText(e.target.value); onChange(parseMoney(e.target.value)); }} onBlur=${() => setText(moneyInput(parseMoney(text)))} /></div>`;
}
function PhotoInput({ id, value, onChange }) {
  const input = useRef(); const [busy, setBusy] = useState(false);
  const pick = async (e) => {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    setBusy(true);
    try { onChange(await uploadPhoto(file)); } catch (error) { toast(error.message, { tone: 'error' }); }
    setBusy(false);
  };
  return html`<div class="photo-input"><input id=${id} ref=${input} type="file" accept="image/*" hidden onChange=${pick} />
    ${value ? html`<${Photo} id=${value} alt="Foto escolhida" /><${IconBtn} icon="x" label="Tirar foto" onClick=${() => onChange(null)} />` : html`<button type="button" class="photo-add" onClick=${() => input.current.click()} disabled=${busy}><${Icon} name="camera" /><span>${busy ? 'Enviando…' : 'Escolher foto'}</span></button>`}</div>`;
}
export const removable = (item, label) => (item?.id ? () => remove(item.id, label) : undefined);
