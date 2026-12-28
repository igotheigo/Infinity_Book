// Gera web/js/data/map.json a partir do Natural Earth (domínio público).
// Uso: node tools/build-map.mjs <paises 110m> <paises 50m> <estados 50m>
import fs from 'node:fs';
const [c110, c50, s50] = process.argv.slice(2).map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));

// Projeção de Robinson
const RX = [1, 0.9986, 0.9954, 0.99, 0.9822, 0.973, 0.96, 0.9427, 0.9216, 0.8962, 0.8679, 0.835, 0.7986, 0.7597, 0.7186, 0.6732, 0.6213, 0.5722, 0.5322];
const RY = [0, 0.062, 0.124, 0.186, 0.248, 0.31, 0.372, 0.434, 0.4958, 0.5571, 0.6176, 0.6769, 0.7346, 0.7903, 0.8435, 0.8936, 0.9394, 0.9761, 1];
const W = 1000;
const K = W / (2 * Math.PI * 0.8487);
const robinson = ([lon, lat]) => {
  const a = Math.min(Math.abs(lat), 90) / 5; const i = Math.min(17, Math.floor(a)); const f = a - i;
  const x = 0.8487 * (RX[i] + (RX[i + 1] - RX[i]) * f) * (lon * Math.PI / 180);
  const y = 1.3523 * (RY[i] + (RY[i + 1] - RY[i]) * f) * Math.sign(lat);
  return [W / 2 + x * K, 1.3523 * RY[17] * K - y * K];
};
const rings = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).flat();
const area = (r) => Math.abs(r.reduce((s, [x, y], i) => { const [a, b] = r[(i + 1) % r.length]; return s + x * b - a * y; }, 0) / 2);
const toPath = (geometry, project, digits, minArea) => rings(geometry).map((r) => r.map(project)).filter((r, i, all) => all.length === 1 || area(r) > minArea)
  .map((r) => {
    let last = ''; const pts = [];
    for (const p of r) { const s = p.map((n) => +n.toFixed(digits)).join(' '); if (s !== last) pts.push(s); last = s; }
    return 'M' + pts.join('L') + 'Z';
  }).join('');
const names = new Intl.DisplayNames('pt-BR', { type: 'region' });
const code = (p) => [p.ISO_A2_EH, p.ISO_A2, p.WB_A2].find((c) => /^[A-Z]{2}$/.test(c || ''));

const countries = {};
for (const { properties: p, geometry } of c110.features) {
  const id = code(p); if (!id || id === 'AQ') continue;
  countries[id] = { n: names.of(id), c: p.CONTINENT, d: toPath(geometry, robinson, 1, 0.4) };
}
for (const { properties: p, geometry } of c50.features) {
  const id = code(p); if (!id || countries[id] || id === 'AQ' || !/Sovereign|Country/.test(p.TYPE)) continue;
  if (p.SOVEREIGNT !== p.ADMIN) continue;
  const all = rings(geometry); const big = all.sort((a, b) => area(b) - area(a))[0];
  const mid = [0, 1].map((k) => (Math.min(...big.map((q) => q[k])) + Math.max(...big.map((q) => q[k]))) / 2);
  countries[id] = { n: names.of(id), c: p.CONTINENT, p: robinson(mid).map((v) => +v.toFixed(1)) };
}
const BR = s50.features.filter((f) => f.properties.adm0_a3 === 'BRA');
const merc = ([lon, lat]) => [(lon + 74.2) * 15, (5.6 - Math.asinh(Math.tan(lat * Math.PI / 180)) * 180 / Math.PI) * 15];
const states = {};
for (const { properties: p, geometry } of BR) {
  const big = rings(geometry).sort((a, b) => area(b) - area(a))[0].map(merc);
  states[p.postal] = { n: p.postal === 'DF' ? 'Distrito Federal' : p.name_pt || p.name, d: toPath(geometry, merc, 1, 1.5), m: [0, 1].map((k) => Math.round((Math.min(...big.map((q) => q[k])) + Math.max(...big.map((q) => q[k]))) / 2)) };
}
fs.writeFileSync(new URL('../web/js/data/map.json', import.meta.url), JSON.stringify({ world: { w: W, h: Math.round(robinson([0, -56])[1]), countries }, brazil: { w: 594, h: 628, states } }));
console.log(Object.keys(countries).length, 'países', Object.keys(states).length, 'estados', Math.round(robinson([0, -56])[1]));
console.log(Object.values(states).map((s) => s.n).join(', '));
