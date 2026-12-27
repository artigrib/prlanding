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
    tags: [['1 fl', 137, 100, [150, 30]], ['2 fr', 137, -100, [150, 70]], ['3 cl', -23, 100, [160, -120]], ['4 cr', -23, -100, [-170, 90]], ['5 rl', -160, 100, [150, -110]], ['6 rr', -160, -100, [-140, -90]]]
      .map(([t, x, y, off]) => ({ t, at: [x, y, 130], off })) },
  // three bogies onto the chassis
  { id: '03-bogies', show: '^(box|bogie|knuckle)_', hot: '^(bogie|knuckle)_', az: 128, el: 26, zoom: 0.86,
    move: [['_(rear|rl|rr)_', [-110, 0, 0]], ['_(l|fl|ml)_', [0, 110, 0]], ['_(r|fr|mr)_', [0, -110, 0]]],
    arrows: [[[-180, 0, 126], [-100, 0, 126]], [[57, 165, 126], [57, 82, 126]], [[57, -165, 126], [57, -82, 126]]],
    dots: [{ n: 1, at: [57, -186, 126] }] },
  // lid with the mast and head
  { id: '04-top', show: '.', hot: '^lid_', az: 50, el: 20, zoom: 0.96, move: [['^lid_', [0, 0, 110]]],
    arrows: [[[-20, 0, 315], [-20, 0, 225]]], dots: [{ n: 1, at: [77, -54, 213] }, { n: 1, at: [77, 54, 213] }] },
  // before the build: what is bought (servos, Raspberry Pi) among the printed parts
  { id: '05-bought', hot: 'servo$|_pi_', clear: '(shell|port|drill|holder|battery|top|head)_|(knuckle|wheel|bogie).*(print|rubber)$', az: 50, el: 30, zoom: 0.96, pan: [0, -0.04] },
  // the test print: wheel, bracket with its plate, bogie
  { id: '06-test', show: '^(bogie_rear_print|knuckle_rl_print|wheel_rl_(print|rubber))$', hot: '.', az: 62, el: 22, zoom: 0.82,
    move: [['^knuckle_rl', [40, -30, -85]], ['^wheel_rl', [60, -150, -85]]] },
  { id: '07-printed', show: '(print|accent|rubber)$', hot: '.', az: 52, el: 24, zoom: 0.98, pan: [0, -0.06],
    move: [['^lid_', [0, 0, 110]], ['^lid_head', [0, 0, 60]], ['_(rear|rl|rr)_', [-90, 0, 0]], ['_(l|fl|ml)_', [0, 90, 0]], ['_(r|fr|mr)_', [0, -90, 0]], ['^(knuckle|wheel)', [0, 0, -40]], ['^wheel_(fl|ml|rl)', [0, 60, 0]], ['^wheel_(fr|mr|rr)', [0, -60, 0]], ['^box_drill', [70, 0, 0]]] },
  { id: '08-inserts', show: '^box_shell', az: 50, el: 42, zoom: 0.84, dots: [[76, -54], [76, 54], [-60, -41], [-60, 41]].map(([x, y]) => ({ n: 1, at: [x, y, 208] })) },
  { id: '09-bearings', show: '^box_shell', az: 222, el: 14, zoom: 0.84, dots: [{ n: 1, at: [57, 67, 126] }, { n: 1, at: [-84, 0, 126] }] },
  { id: '24-converters', show: '^box_shell', az: 90, el: 78, zoom: 0.76, dots: [{ n: 1, at: [-8, -29, 122] }, { n: 1, at: [-8, 29, 122] }] },
  { id: '10-holders', show: '^box_(shell|battery|holder)', hot: '^box_(battery|holder)', clear: 'shell', az: 40, el: 38, zoom: 0.86,
    dots: [{ n: 1, at: [28, 0, 154] }, { n: 1, at: [64, 6, 166] }, { n: 1, at: [14, 6, 166] }] },
  // steering servos into the rear bogie
  { id: '11-steer', show: '^bogie_rear', hot: 'servo$', az: 82, el: 24, zoom: 0.84, move: [['^bogie_rear_servo', [0, 0, 70]]],
    arrows: [[[-160, 100, 178], [-160, 100, 140]], [[-160, -100, 178], [-160, -100, 140]]], dots: [{ n: 1, at: [-160, 100, 215] }, { n: 1, at: [-160, -100, 215] }] },
  // drive servos into the brackets
  { id: '13-drive', show: '^knuckle_(rl|rr)_(print|servo)', hot: 'servo$', az: 60, el: 18, zoom: 0.84,
    move: [['^knuckle_rl_servo', [0, -80, 0]], ['^knuckle_rr_servo', [0, 80, 0]]], dots: [{ n: 1, at: [-160, 30, 60] }] },
  { id: '14-brackets', show: '^(bogie_rear|knuckle_(rl|rr))_', hot: '^knuckle_.._(print|servo)', az: 82, el: 16, zoom: 0.84, move: [['^knuckle_.._(print|servo)', [0, 0, -75]]],
    arrows: [[[-160, 100, 45], [-160, 100, 108]], [[-160, -100, 45], [-160, -100, 108]]], dots: [{ n: 1, at: [-160, 100, 40] }, { n: 1, at: [-160, -100, 40] }] },
  { id: '15-head', show: '^lid_head', az: 72, el: 8, zoom: 0.84, ground: false, dots: [{ n: 1, at: [74, -52, 393] }, { n: 1, at: [74, 52, 393] }, { n: 2, at: [74, 0, 373] }] },
  { id: '16-top', show: '^lid_', hot: '^lid_head', az: 50, el: 20, zoom: 0.84, move: [['^lid_head', [0, 0, 60]]], arrows: [[[52, 0, 392], [52, 0, 340]]],
    dots: [{ n: 1, at: [52, 0, 392] }, { n: 2, at: [52, 0, 225] }, { n: 3, at: [30, -110, 212] }] },
  { id: '17-covers', show: '^(box|bogie|knuckle)_', hot: '^bogie_.*print', az: 128, el: 40, zoom: 0.9, pan: [0, -0.04],
    dots: [[-18, 100], [57, 78], [133, 100]].map(([x, y], i) => ({ n: i === 1 ? 2 : 1, at: [x, y, 133] })) },
  // the board on three standoffs; the free corner is next to the aerial
  { id: '18-pi', show: '^box_', hot: '_pi_', clear: 'shell', az: 90, el: 62, zoom: 0.8, dots: [[14, 36], [63, 36], [63, -21]].map(([x, y]) => ({ n: 1, at: [x, y, 179] })), tags: [{ t: 'Wi-Fi', at: [14, -21, 168], off: [-150, -90] }] },
  { id: '21-centre', show: '^(box|bogie|knuckle)_', hot: 'servo$', flip: true, az: 40, el: 28, zoom: 0.9, pan: [0, -0.04] },
  { id: '22-wheels', show: '^(box|bogie|knuckle|wheel)_', hot: '^wheel_', az: 40, el: 20, zoom: 0.88, pan: [0, -0.06] },
  { id: '23-drive', block: [150, 100, 150], az: 50, el: 16, zoom: 1, pan: [0, -0.1] }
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
