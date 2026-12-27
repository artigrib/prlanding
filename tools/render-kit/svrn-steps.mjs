// Assembly-step illustrations for the Project SVRN guide (navody/svrn-sestaveni, en/guides/svrn-assembly).
// Rendered from our own arena model (models/svrn.glb, tools/robots-cad/svrn.py), which follows the published concept of
// the robot and not the author's files: img/assembly/svrn/NOTICE.txt.
//
// Usage (repo root served on BASE; headless SwiftShader is fine):
//   python3 -m http.server 8123 &
//   node tools/render-kit/svrn-steps.mjs [only=04-print,…] [list]
// Writes img/assembly/svrn/<id>-1200.{webp,jpg} and <id>-600.{webp,jpg} (each must stay < 120 KB).
// Overlays are numbers and arrows only, so one image set serves CZ and EN. "list" prints the parts with their boxes.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const OUT = path.join(path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'), 'img/assembly/svrn');
const BASE = process.env.BASE || 'http://127.0.0.1:8123';
const only = (process.argv.slice(2).find((a) => a.startsWith('only=')) || 'only=').slice(5).split(',').filter(Boolean);
const LIMIT = 120 * 1024;

// az 0 looks at the front of the robot (+z), x is to the right of the model
const STEPS = [
  // what to print: the base (highlighted) and one of the three front modules
  { id: '04-print', show: '^(frame|lid|opt_modul|jaw|opt_armour_tpu)_', hot: '^(frame_print|lid_accent|opt_armour_tpu)', az: 0, el: 42, zoom: 0.72,
    move: [['flipper', [-130, 0, 60]], ['klin', [0, 0, 85]], ['chapadlo|jaw', [130, 0, 60]]],
    dots: [{ n: 1, at: [0, 14, -5] }, { n: 2, at: [-130, -8, 122] }, { n: 3, at: [0, -8, 155] }, { n: 4, at: [130, -8, 135] }] },
  { id: '05-tpu', show: '^(frame|lid|wheel|opt_modul_klin|opt_armour_tpu)', hot: 'tpu', clear: '^(frame|lid|wheel|opt_modul_klin)', az: 52, el: 22, zoom: 0.84 },
  { id: '14-module', show: '^(frame|lid|opt_modul_flipper)', hot: 'flipper', az: 38, el: 28, zoom: 0.82, move: [['flipper', [0, 0, 60]]],
    arrows: [[[-22, 8, 100], [-22, 8, 62]], [[22, 8, 100], [22, 8, 62]]] },
  { id: '15-wheels', show: '^(frame|lid|wheel|opt_modul_flipper)', hot: '^wheel', az: 32, el: 30, zoom: 0.8, move: [['wheel_[13]', [-45, 0, 0]], ['wheel_[24]', [45, 0, 0]]],
    arrows: [[[82, -7, 28], [58, -7, 28]], [[82, -7, -28], [58, -7, -28]]] },
  { id: '16-close', show: '^(frame|lid|wheel|opt_modul_flipper|opt_armour_tpu)', hot: '^(lid|opt_armour_tpu)', az: 38, el: 26, zoom: 0.96, pan: [0, -0.04], move: [['^lid', [0, 55, 0]]],
    arrows: [[[0, 62, -4], [0, 16, -4]]], dots: [{ n: 1, at: [20, 68, 10] }, { n: 2, at: [59, -4, 0] }] },
  { id: '18-failsafe', show: '^(frame|lid|wheel|opt_modul_flipper|opt_armour_tpu)', block: [56, 45, 70], az: 42, el: 16, zoom: 0.86 },
  { id: '19-drive', show: '^(frame|lid|wheel|opt_modul_flipper|opt_armour_tpu)', az: 38, el: 24, zoom: 0.86 }
];

fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
page.on('pageerror', (e) => { console.error(e); process.exitCode = 1; });
await page.goto(`${BASE}/tools/render-kit/svrn-steps.html`);
await page.waitForFunction(() => window.ready);
const boxes = await page.evaluate(() => window.setup());
if (process.argv.includes('list')) console.log(boxes);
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
