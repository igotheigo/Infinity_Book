// Gera web/js/lib/icon-paths.js a partir do pacote lucide-static (licença ISC).
// Uso: npm i --no-save lucide-static && node tools/build-icons.mjs node_modules/lucide-static/icons
import fs from 'node:fs';
const dir = process.argv[2];
const NAMES = `house bus ticket heart-pulse shopping-bag shapes award laptop circle-dollar-sign eye eye-off triangle-alert calendar-days credit-card graduation-cap sparkles languages circle-question-mark square-check-big calendar repeat flame wallet dumbbell utensils car
book-open clapperboard plane map-pin gift target settings plus search x chevron-left chevron-right chevron-down ellipsis trash-2 pencil check flag
grip-vertical undo-2 camera link shuffle star clock play sun moon monitor log-out users download upload lock inbox infinity cake brush-cleaning
shopping-cart piggy-bank arrow-down-left arrow-up-right trophy external-link minus footprints message-circle user cloud-off cloud-check layout-grid
party-popper compass copy tv lightbulb rotate-ccw heart image receipt globe list-checks pause droplet droplets pill medal bookmark notebook-pen hand-heart sun-moon palette telescope scissors stethoscope smile phone timer
sticky-note pen-tool pencil-line highlighter eraser redo-2 type folder pin pin-off list-todo list hand arrow-left leafy-green carrot apple wheat beef milk croissant soup cup-soda cookie spray-can bath shirt handbag sofa brush shopping-basket store zoom-in`.split(/\s+/);
const out = {};
for (const name of NAMES) {
  const svg = fs.readFileSync(`${dir}/${name}.svg`, 'utf8');
  out[name] = [...svg.matchAll(/<(path|circle|rect|line|polyline|polygon|ellipse)\s([^>]*?)\/>/g)]
    .map(([, tag, attrs]) => [tag, Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]))]);
  if (!out[name].length) throw new Error(name);
}
fs.writeFileSync(new URL('../web/js/lib/icon-paths.js', import.meta.url),
  `// Ícones Lucide (licença ISC). Gerado por tools/build-icons.mjs\nexport default ${JSON.stringify(out)};\n`);
console.log(Object.keys(out).length, 'ícones');
