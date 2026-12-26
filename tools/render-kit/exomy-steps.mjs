// Assembly-step illustrations for the ExoMy guide (navody/exomy-sestaveni, en/guides/exomy-assembly).
// Rendered from the simulation model the site already ships (sim/models/exomy/visual.glb, from the authors' STEP
// v1.0.2, GPL-3.0). The pictures are a derivative under the same licence: img/assembly/exomy/NOTICE.txt.
//
// Usage (repo root served on BASE; headless SwiftShader is fine):
//   python3 -m http.server 8123 &
//   node tools/render-kit/exomy-steps.mjs [only=01-motors,…]
// Writes img/assembly/exomy/<id>-1200.{webp,jpg} and <id>-600.{webp,jpg} (each must stay < 120 KB).
// All overlay text is language-neutral (motor numbers and codes of the authors' script, screw sizes), so one image
// set serves CZ and EN. Screws and cables are not in the model; the dots say which joint, not the exact hole.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const OUT = path.join(path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'), 'img/assembly/exomy');
const BASE = process.env.BASE || 'http://127.0.0.1:8123';
const only = (process.argv.slice(2).find((a) => a.startsWith('only=')) || 'only=').slice(5).split(',').filter(Boolean);
const LIMIT = 120 * 1024;

const STEPS = [
  // the 12 servos inside the print; numbers and codes as config_motor_pins.py asks for them
  { id: '01-motors', hot: '^(bogie|knuckle|wheel)_.*servo$', clear: '(print|accent|rubber)$', az: 60, el: 38, zoom: 0.88, pan: [0, -0.06],
    tags: [['1 fl', 137, 100, [40, 70]], ['2 fr', 137, -100, [90, 20]], ['3 cl', -23, 100, [-50, 90]], ['4 cr', -23, -100, [100, -50]], ['5 rl', -160, 100, [-90, 40]], ['6 rr', -160, -100, [-10, -110]]]
      .map(([t, x, y, off]) => ({ t, at: [x, y, 130], off })) },
  // one corner of the rear bogie, taken apart downwards
  { id: '02-corner', show: '^(bogie_rear|knuckle_rl|wheel_rl)_', hot: '^(knuckle_rl|wheel_rl)_', az: 82, el: 16, zoom: 0.84, ground: false,
    move: [['^knuckle_rl', [0, 0, -75]], ['^wheel_rl', [0, -110, -75]]],
    arrows: [[[-160, 100, 45], [-160, 100, 108]], [[-160, 12, -22], [-160, 76, -22]]],
    dots: [{ n: 1, at: [-160, 100, 133] }, { n: 2, at: [-160, 100, 46] }, { n: 3, at: [-140, 112, -8] }, { n: 4, at: [-160, -26, 14] }],
    legend: ['3× M4×10', '2× M3×8', '4× M4×10', '2× M3×8'] },
  // three bogies onto the chassis
  { id: '03-bogies', show: '^(box|bogie|knuckle)_', hot: '^(bogie|knuckle)_', az: 128, el: 26, zoom: 0.86,
    move: [['_(rear|rl|rr)_', [-110, 0, 0]], ['_(l|fl|ml)_', [0, 110, 0]], ['_(r|fr|mr)_', [0, -110, 0]]],
    arrows: [[[-180, 0, 126], [-100, 0, 126]], [[57, 165, 126], [57, 82, 126]], [[57, -165, 126], [57, -82, 126]]],
    dots: [{ n: 1, at: [57, -186, 126] }], legend: ['3× M5×30 (1+1+1)'] },
  // lid with the mast and head
  { id: '04-top', show: '.', hot: '^lid_', az: 50, el: 20, zoom: 0.96, move: [['^lid_', [0, 0, 110]]],
    arrows: [[[-20, 0, 315], [-20, 0, 225]]], dots: [{ n: 1, at: [77, -54, 213] }, { n: 1, at: [77, 54, 213] }], legend: ['4× M3×8'] }
];

fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
page.on('pageerror', (e) => { console.error(e); process.exitCode = 1; });
await page.goto(`${BASE}/tools/render-kit/exomy-steps.html`);
await page.waitForFunction(() => window.ready);
await page.evaluate(() => window.setup());
for (const s of STEPS) {
  if (only.length && !only.includes(s.id)) continue;
  let out;
  // lower the quality until every file is under the limit
  for (let q = 0.82; q > 0.5; q -= 0.06) {
    out = await page.evaluate((o) => window.renderStep(o), { ...s, q });
    if (Object.values(out).every((u) => (u.length - u.indexOf(',') - 1) * 0.75 <= LIMIT)) break;
  }
  const sizes = [];
  for (const [k, url] of Object.entries(out)) {
    const b = Buffer.from(url.split(',')[1], 'base64');
    fs.writeFileSync(path.join(OUT, `${s.id}-${k}`), b); sizes.push(`${k} ${(b.length / 1024).toFixed(1)} KB`);
    if (b.length > LIMIT) { console.error(`${s.id}-${k} is over 120 KB`); process.exitCode = 1; }
  }
  console.log(s.id.padEnd(12), sizes.join('  '));
}
await browser.close();
