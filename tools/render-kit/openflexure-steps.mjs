// Assembly-step illustrations for the OpenFlexure guide (navody/openflexure-sestaveni, en/guides/openflexure-assembly).
// Rendered from the CAD model the site already ships (models/openflexure.glb, from the authors' OpenSCAD sources,
// tag v7.0.0-beta5, CERN-OHL-S-2.0, see models/NOTICE.txt). None of the authors' own renders or photos are used.
//
// Usage (repo root served on BASE; headless SwiftShader is fine):
//   python3 -m http.server 8123 &
//   node tools/render-kit/openflexure-steps.mjs [only=01-actuators,…]
// Writes img/assembly/openflexure/<id>-1200.{webp,jpg} and <id>-600.{webp,jpg} (each must stay < 120 KB).
// Needs Playwright (require('playwright') / NODE_PATH).
//
// Conventions as in so101-steps.mjs: parts already fitted grey, the parts of the step in the accent orange. The labels
// are numbers explained in the caption, so one image set serves CZ and EN. Screws, nuts, bands, lenses, cables and
// the cable tidy caps are not in the model.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const OUT = path.join(ROOT, 'img/assembly/openflexure');
const BASE = process.env.BASE || 'http://127.0.0.1:8123';
const only = (process.argv.slice(2).find((a) => a.startsWith('only=')) || '').slice(5).split(',').filter(Boolean);
const LIMIT = 120 * 1024;

const AXES = ['x', 'y', 'z'], each = (p) => AXES.map((a) => `${p}_${a}`);
const BODY = ['main_body', ...each('foot'), ...each('large_gear')];
const OPTICS = ['optics_module', 'objective', 'camera', 'camera_cover'];
const LIGHT = ['illumination_dovetail', 'condenser', 'condenser_lid', 'condenser_thumbscrew'];
const MOTORS = [...each('motor'), ...each('small_gear')];
export const STEPS = [
  { id: '01-actuators', base: ['main_body'], add: [...each('large_gear'), ...each('foot')], az: 150, el: 22, zoom: 1.12,
    move: Object.fromEntries([...each('large_gear').map((n) => [n, [0, 30, 0]]), ...each('foot').map((n) => [n, [0, -30, 0]])]),
    labels: [['1', 'large_gear_x', [0, -100]], ['2', 'foot_x', [0, 90]]] },
  { id: '02-optics', add: OPTICS, az: 35, el: 14, zoom: 0.94, move: { objective: [0, 14, 0], camera: [0, -16, 0], camera_cover: [0, -32, 0] },
    labels: [['1', 'objective', [190, 0]], ['2', 'optics_module', [190, 0]], ['3', 'camera', [190, 0]], ['4', 'camera_cover', [-190, 0]]] },
  { id: '03-mount', base: [...each('foot'), ...each('large_gear')], glass: ['main_body', 'stand'], add: OPTICS, az: 35, el: 20, zoom: 1.2 },
  { id: '04-illumination', base: [...BODY, 'stand'], add: LIGHT, az: 60, el: 18, zoom: 1.05,
    labels: [['1', 'illumination_dovetail', [170, 0]], ['2', 'condenser', [-190, 0]], ['3', 'condenser_lid', [-150, -60]]] },
  { id: '05-motors', base: [...BODY, 'stand', ...LIGHT, 'objective'], add: MOTORS, az: 150, el: 26, zoom: 1.05,
    labels: AXES.map((a) => [a.toUpperCase(), `motor_${a}`, [0, -120]]) },
  { id: '06-electronics', base: ['stand'], add: ['electronics_drawer', 'raspberry_pi', 'sangaboard'], az: 60, el: 30, zoom: 1.25,
    move: Object.fromEntries(['electronics_drawer', 'raspberry_pi', 'sangaboard'].map((n) => [n, [110, n === 'raspberry_pi' ? 25 : n === 'sangaboard' ? 55 : 0, 0]])),
    labels: [['1', 'electronics_drawer', [0, 120]], ['2', 'raspberry_pi', [200, 0]], ['3', 'sangaboard', [200, -40]]] }
];

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('pageerror', (e) => { console.error(e); process.exitCode = 1; });
await page.goto(`${BASE}/tools/render-kit/openflexure-steps.html`);
await page.waitForFunction(() => window.ready);
const unit = 0.00337862247;   // model units per mm (scale of the root node of models/openflexure.glb)
await page.evaluate(() => window.setup());
fs.mkdirSync(OUT, { recursive: true });
for (const s of STEPS) {
  if (only.length && !only.includes(s.id)) continue;
  const files = await page.evaluate((o) => window.renderStep(o), { ...s, unit });
  for (const [k, url] of Object.entries(files)) {
    const buf = Buffer.from(url.split(',')[1], 'base64');
    if (buf.length > LIMIT) { console.error(`${s.id}-${k}: ${buf.length} bytes, over the limit`); process.exitCode = 1; }
    fs.writeFileSync(path.join(OUT, `${s.id}-${k}`), buf);
  }
  console.log(s.id);
}
await browser.close();
