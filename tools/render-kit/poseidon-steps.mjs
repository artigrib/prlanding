// Assembly-step illustrations for the Poseidon guide (navody/poseidon-sestaveni, en/guides/poseidon-assembly).
// Printed parts: the authors' STL files at a fixed commit (pachterlab/poseidon, BSD-2-Clause), downloaded at render time.
// Bought parts: simple shapes from their nominal sizes, drawn in poseidon-steps.html. No photos or video frames are used.
//
// Usage (repo root served on BASE; headless SwiftShader is fine):
//   python3 -m http.server 8123 &
//   node tools/render-kit/poseidon-steps.mjs [only=05-motor,…]
// Writes img/assembly/poseidon/<id>-1200.{webp,jpg} and <id>-600.{webp,jpg} (each must stay < 120 KB). The .svg files are drawn by hand.
// Needs Playwright (require('playwright') / NODE_PATH).
//
// Conventions as in openflexure-steps.mjs: parts already fitted grey, the parts of the step in the accent orange. The labels
// are numbers explained in the caption, so one image set serves CZ and EN.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const OUT = path.join(ROOT, 'img/assembly/poseidon');
const BASE = process.env.BASE || 'http://127.0.0.1:8123';
const only = (process.argv.slice(2).find((a) => a.startsWith('only=')) || '').slice(5).split(',').filter(Boolean);
const LIMIT = 120 * 1024;
const STL = 'https://raw.githubusercontent.com/pachterlab/poseidon/5a139fed350bbf5d775ffa9650f465e557b6ccb0/HARDWARE/pump/stl/';
const PRINTED = { base: 'Pump Base v51', carriage: 'Pump Carriage Sled v51', cover: 'Pump Cover Slide v51', brace: 'Pump Syringe Brace v51' };

async function stlTris(url) {   // binary STL -> flat vertex list, mm
  const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`);
  const b = Buffer.from(await r.arrayBuffer()), n = b.readUInt32LE(80), v = [];
  if (b.length !== 84 + 50 * n) throw new Error('not a binary STL: ' + url);
  for (let i = 0; i < n; i++) for (let j = 0; j < 9; j++) v.push(b.readFloatLE(84 + 50 * i + 12 + 4 * j));
  return v;
}

const two = (p) => [p + '_l', p + '_r'], four = (p) => ['ml', 'mr', 'sl', 'sr'].map((k) => p + '_' + k), MS = [1, 2, 3, 4].map((i) => 'motorscrew_' + i);
const SLED = ['carriage', ...two('bearing'), 'nut_sled'], CLAMP = [...four('clamp'), ...four('clampnut')];
const PUMP = ['base', 'motor', ...MS, 'coupler', ...SLED, 'leadscrew', ...two('rod'), ...CLAMP];
const lift = (names, v) => Object.fromEntries(names.map((n) => [n, v]));
const EXPLODED = { motor: [-55, 0, 0], ...lift(MS, [22, 25, 0]), coupler: [0, 62, 0], ...lift(['carriage'], [0, 105, 0]), cover: [40, 118, 0], bearing_l: [0, 105, -38], bearing_r: [0, 105, 38], nut_sled: [0, 82, 0],
  leadscrew: [15, 45, 0], rod_l: [0, 45, -10], rod_r: [0, 45, 10], ...lift(four('clamp'), [0, 32, 0]), ...lift(four('clampnut'), [0, 22, 0]), knob: [0, 35, 35], nut_arm: [0, 26, -26], brace: [0, 60, 0] };
export const STEPS = [
  { id: '01-bought', base: ['base', 'carriage', 'cover', 'brace'], add: PUMP.filter((n) => !['base', 'carriage'].includes(n)).concat('knob', 'nut_arm'), car: 60, az: 28, el: 26, zoom: 1.35, move: EXPLODED },
  { id: '02-printed', add: ['base', 'carriage', 'cover', 'brace'], car: 40, az: 28, el: 32, zoom: 1.2, move: { carriage: [0, 45, 0], cover: [62, 50, 0], brace: [0, 48, 0] },
    labels: [['1', 'base', [-150, 130], [-50, 7, 33]], ['2', 'carriage', [-170, -70]], ['3', 'cover', [90, -130]], ['4', 'brace', [120, -70]]] },
  { id: '03-holes', add: ['base'], az: -52, el: 38, zoom: 1.2,
    labels: [['1', 'base', [-110, 130], [-123.5, 27, -26.5]], ['2', 'base', [-60, -130], [-114.5, 51, -26.5]], ['3', 'base', [150, -110], [104.5, 74, 1]]] },
  { id: '05-motor', base: ['base'], add: ['motor', ...MS], az: 38, el: 34, zoom: 1.12, move: { motor: [-32, 0, 0], ...lift(MS, [34, 0, 0]) }, frame: ['motor', ...MS], labels: [['1', 'motor', [-60, -190]], ['2', 'motorscrew_4', [130, -90]]] },
  { id: '06-coupler', base: ['base', 'motor', ...MS], add: ['coupler'], az: 42, el: 36, zoom: 1.25, frame: ['motor', 'coupler', ...MS] },
  { id: '07-bearings', base: ['carriage'], add: two('bearing'), az: 48, el: 22, zoom: 1.3, move: { bearing_l: [0, 0, -30], bearing_r: [0, 0, 30] } },
  { id: '08-nut', base: ['carriage', ...two('bearing')], add: ['nut_sled', 'leadscrew'], az: 40, el: -24, zoom: 1.35, car: 60, move: { nut_sled: [0, -26, 0], leadscrew: [80, 0, 0] }, frame: ['carriage', 'nut_sled', ...two('bearing')], labels: [['1', 'nut_sled', [-130, 60]], ['2', 'leadscrew', [40, 130], [10, 28, 0]]] },
  { id: '09-rods', base: ['base', 'motor', ...MS, 'coupler', ...SLED, 'leadscrew'], add: two('rod'), az: -40, el: 34, zoom: 1.2, car: 60, move: { rod_l: [-95, 0, 0], rod_r: [-95, 0, 0] } },
  { id: '10-clamps', base: PUMP.filter((n) => !CLAMP.includes(n)), add: CLAMP, az: 28, el: 32, zoom: 1.3, car: 60, move: { ...lift(four('clamp'), [0, 24, 0]), ...lift(['clampnut_ml', 'clampnut_mr'], [22, 0, 0]), ...lift(['clampnut_sl', 'clampnut_sr'], [-22, 0, 0]) }, labels: [['1', 'clamp_sr', [90, -110]], ['2', 'clampnut_sr', [-120, 90]]] },
  { id: '11-couple', base: ['motor', ...SLED, ...two('rod')], glass: ['base'], add: ['coupler', 'leadscrew'], az: 24, el: 24, zoom: 1.7, car: 60, frame: ['motor', 'coupler', 'carriage'], labels: [['1', 'coupler', [-20, -190]], ['2', 'leadscrew', [30, 150], [-83, 28, 0]]] },
  { id: '20-jog', base: PUMP.filter((n) => !SLED.includes(n)), add: SLED, car: 60, az: 28, el: 28, zoom: 1.35 },
  { id: '21-syringe', base: [...PUMP], add: ['cover', 'syringe', 'plunger', 'brace', 'knob', 'nut_arm'], car: 40, az: 128, el: 30, zoom: 1.75, frame: ['base', 'syringe', 'knob'],
    labels: [['1', 'cover', [60, -120], [-79, 56, -10]], ['2', 'syringe', [-190, 60], [150, 45, -5]], ['3', 'brace', [170, 130]], ['4', 'knob', [-130, -60], [104.5, 88, 47]]] },
  { id: '22-water', base: [...PUMP, 'cover', 'brace', 'knob', 'nut_arm'], add: ['syringe', 'plunger'], car: 70, az: 32, el: 24, zoom: 1.4 }
];

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
page.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
await page.goto(BASE + '/tools/render-kit/poseidon-steps.html');
await page.waitForFunction('window.ready === true');
const tris = {}; for (const [k, f] of Object.entries(PRINTED)) tris[k] = await stlTris(STL + encodeURIComponent(f) + '.stl');
await page.evaluate((t) => window.setup(t), tris);
fs.mkdirSync(OUT, { recursive: true });
for (const s of STEPS) {
  if (only.length && !only.includes(s.id)) continue;
  const files = await page.evaluate((x) => window.renderStep(x), s);
  for (const [f, url] of Object.entries(files)) {
    const b = Buffer.from(url.split(',')[1], 'base64');
    if (b.length > LIMIT) throw new Error(`${s.id}-${f}: ${b.length} B`);
    fs.writeFileSync(path.join(OUT, `${s.id}-${f}`), b);
  }
  console.log(s.id);
}
await browser.close();
