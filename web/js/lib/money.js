// Dinheiro sempre em centavos inteiros.
const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const money = (cents) => BRL.format((cents || 0) / 100); // o espaço depois do R$ não quebra linha
export const moneyShort = (cents) => (cents % 100 === 0 ? money(cents).replace(/,00$/, '') : money(cents));
export const moneyInput = (cents) => (cents == null ? '' : (cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

// Aceita 1.234,56 · 1234,5 · 45.90 · 1.500 · R$ 20
export function parseMoney(text) {
  let s = String(text ?? '').replace(/[^\d.,-]/g, '');
  if (!/\d/.test(s)) return null;
  const negative = s.startsWith('-');
  s = s.replace(/-/g, '');
  const comma = s.lastIndexOf(','); const dot = s.lastIndexOf('.');
  let cut = -1;
  if (comma >= 0) cut = comma;
  else if (dot >= 0 && s.length - dot - 1 !== 3) cut = dot;
  const whole = (cut < 0 ? s : s.slice(0, cut)).replace(/\D/g, '') || '0';
  const frac = cut < 0 ? '' : s.slice(cut + 1).replace(/\D/g, '');
  const cents = Number(whole) * 100 + Math.round(Number(`0.${frac || 0}`) * 100);
  return Number.isSafeInteger(cents) ? (negative ? -cents : cents) : null;
}

// Conta dividida em dois: só a metade da pessoa entra nas somas. O centavo que sobra fica com ela.
export const mine = (value, split) => (split ? Math.ceil((value || 0) / 2) : value || 0);

export const isIn = (t) => t.type === 'in';

// Valor de um lançamento em um mês. Compra parcelada aparece uma vez por mês, e os
// centavos que sobram da divisão entram nas primeiras parcelas: a soma fecha.
export function txInMonth(t, ym, monthDiff) {
  const n = Math.max(1, t.n || 1);
  const k = monthDiff(t.date.slice(0, 7), ym);
  if (k < 0 || k >= n) return null;
  const base = Math.floor(t.value / n);
  return { value: base + (k < t.value - base * n ? 1 : 0), k: k + 1, n };
}

// Parcela de um mês com o total, a parte da pessoa e o que ainda falta depois dela.
export function partOf(t, ym, monthDiff) {
  const total = txInMonth(t, ym, monthDiff); if (!total) return null;
  const own = { ...t, value: mine(t.value, t.split) }; const share = t.split ? txInMonth(own, ym, monthDiff).value : total.value;
  const base = Math.floor(own.value / total.n); const extra = own.value - base * total.n; const left = total.n - total.k;
  return { ...total, total: total.value, value: share, left, leftValue: base * left + Math.max(0, extra - total.k) };
}
