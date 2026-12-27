// Assembly-step pictures of Otto DIY (navody/otto-sestaveni, en/guides/otto-assembly), 1200 × 900.
// Composed from the vector drawings of the authors' manual V04 and, for the printed parts, drawn from their STL files.
// Both: Otto DIY, CC BY-SA 4.0, see img/assembly/otto/NOTICE.txt for the source and the list of our changes.
//
// Usage (needs Playwright and pdftoppm; the source files are not in this repository):
//   python3 -m http.server 8123 &
//   node tools/render-kit/otto-steps.mjs src=/path/with/OTTO_InstructionsManual_V04_arduino.pdf-and-stl [only=03-feet,…]
// Writes img/assembly/otto/<id>-1200.{webp,jpg} and <id>-600.{webp,jpg} (each must stay < 120 KB).
//
// A crop is [page, x, y, w, h] in units of 1/359 of the page width (the page is 359 × 666.4 units).
// line: an edge that is out of place in the manual, drawn where it belongs.
// wipe: rectangles painted white (the manual's own letters and tags). Numbers in the pictures match the legend in the guide.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const OUT = path.join(ROOT, 'img/assembly/otto');
const BASE = process.env.BASE || 'http://127.0.0.1:8123';
const arg = (k) => (process.argv.slice(2).find((a) => a.startsWith(k + '=')) || '').slice(k.length + 1);
const SRC = arg('src'), only = arg('only').split(',').filter(Boolean), LIMIT = 120 * 1024;
if (!SRC) throw new Error('src=<folder with the manual (PDF) and the STL files> is missing');

// the wiring page (13): positions measured on its drawing, 1000 wide, from 660/1434 of the page width down
const w = (x, y, dx, dy) => [x * 0.359, (y + 460.3) * 0.359, dx * 0.359, dy * 0.359];
const WIRING = [13, ...w(36, 168, 940, 740)], NO_AA = [w(684, 745, 300, 200)];
const FRONT = [604, 172, 368, 392];

// each cell: crop, wipe, n (number), at [column, row] with span [columns, rows]
const STEPS = [
  { id: '01-parts', grid: [2, 1], cells: [
    { crop: [3, 34, 139, 103, 250] }, { crop: [3, 34, 390, 103, 260] }] },
  { id: '02-print', stl: true },
  { id: '03-nano', grid: [1, 1], cells: [{ crop: [10, 113, 222, 130, 142] }] },
  { id: '04-centre', grid: [1, 1], cells: [{ crop: [13, ...w(40, 560, 660, 560)] }], only2: true },
  { id: '05-feet', grid: [2, 2], cells: [
    { crop: [4, 26, 201, 194, 190], wipe: [[48, 274, 28, 32], [50, 200, 27, 30], [208, 198, 14, 34]], n: 1 }, { crop: [4, 240, 192, 100, 124], n: 2 },
    { crop: [4, 88, 430, 202, 124], n: 3 }, { crop: [4, 228, 553, 96, 95], n: 4 }] },
  { id: '06-body', grid: [2, 1], cells: [
    { crop: [6, 114, 184, 180, 232], wipe: [[250, 250, 30, 33], [250, 366, 30, 33]], n: 1 }, { crop: [6, 112, 434, 168, 218], n: 2 }] },
  { id: '07-legs', grid: [2, 1], cells: [
    { crop: [7, 66, 177, 260, 238], wipe: [[50, 200, 27, 30], [210, 390, 40, 40]], n: 1 }, { crop: [7, 122, 394, 150, 264], wipe: [[122, 390, 68, 28], [188, 656.5, 18, 5]], line: [191.4, 654.6, 203.4, 654.4], n: 2 }] },
  { id: '08-join', grid: [1, 1], cells: [{ crop: [8, 76, 248, 242, 320] }] },
  { id: '09-labels', grid: [1, 1], cells: [{ crop: [13, ...w(...FRONT)], wipe: [w(596, 250, 22, 24)] }] },
  { id: '10-eyes', grid: [2, 1], cells: [
    { crop: [9, 104, 212, 170, 182], wipe: [[249, 200, 30, 32]], n: 1 }, { crop: [9, 104, 454, 186, 132], n: 2 }] },
  { id: '11-board', grid: [2, 1], cells: [
    { crop: [10, 86, 428, 164, 166], n: 1 }, { crop: [11, 98, 175, 182, 206], n: 2 }] },
  { id: '12-servos', grid: [1, 1], cells: [{ crop: WIRING, wipe: NO_AA, keep: [
    [483, 205, 195, 145], [369, 350, 309, 140], [333, 490, 345, 150], [369, 640, 309, 105], [374, 745, 240, 160], [215, 785, 26, 92], FRONT] }] },
  { id: '13-sensor', grid: [1, 1], cells: [{ crop: WIRING, wipe: NO_AA, keep: [
    [180, 178, 260, 132], [252, 306, 114, 184], [252, 490, 81, 208], [287, 690, 46, 55], [287, 745, 64, 128], [303, 873, 42, 32], [215, 785, 26, 92], [700, 185, 172, 88]] }] },
  { id: '14-buzzer', grid: [1, 1], resistor: true, cells: [{ crop: WIRING, wipe: NO_AA, keep: [
    [64, 580, 104, 164], [80, 717, 205, 28], [260, 700, 27, 173], [264, 873, 33, 32], [215, 785, 26, 92]] }] },
  { id: '15-battery', grid: [2, 1], cells: [
    { crop: [11, 78, 395, 184, 265], wipe: [[249, 392, 30, 36], [50, 415, 27, 34]], n: 1 }, { crop: [13, ...w(326, 770, 646, 556)], n: 2 }] },
  { id: '16-usb', grid: [1, 1], cells: [{ crop: [16, 56, 214, 252, 252] }] },
  { id: '17-trim', grid: [1, 1], keys: true, cells: [{ crop: [13, ...w(...FRONT)], wipe: [w(596, 250, 22, 24)] }] },
  { id: '18-walk', grid: [1, 1], cells: [{ crop: [2, 36, 494, 286, 140] }] },
  { id: '19-close', grid: [1, 1], cells: [{ crop: [14, 96, 244, 184, 330] }] }
];
// leader dots and lines of the parts page, in 1/900 of the page width from 500/1434 of it down
const PARTS_WIPE = [[326, 60, 30, 18], [328, 134, 30, 18], [327, 191, 30, 18], [327, 255, 30, 18], [311, 341, 40, 18], [311, 418, 40, 18], [262, 498, 90, 17], [299, 551, 50, 18], [294, 632, 60, 18],
  [301, 757, 50, 18], [322, 860, 30, 18], [180, 921, 170, 11], [293, 988, 60, 18], [264, 1060, 90, 18], [305, 1193, 50, 18], [237, 1264, 110, 18]].map(([x, y, a, b]) => [x, y + 313.8, a, b].map((v) => v * 0.3989));

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'otto-')), pages = {};
const pdf = fs.readdirSync(SRC).find((f) => /\.pdf$/i.test(f));
for (const n of new Set(STEPS.flatMap((s) => (s.cells || []).map((c) => c.crop[0])))) {
  execFileSync('pdftoppm', ['-r', '900', '-f', n, '-l', n, '-singlefile', '-png', path.join(SRC, pdf), path.join(tmp, String(n))]);
  pages[n] = 'data:image/png;base64,' + fs.readFileSync(path.join(tmp, n + '.png')).toString('base64');
}
fs.rmSync(tmp, { recursive: true });
const stl = Object.fromEntries(['head_v3', 'body_v3', 'leg_v4', 'footL_v3', 'footR_v3'].map((n) => [n, fs.readFileSync(path.join(SRC, `OTTO_${n}.stl`)).toString('base64')]));

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('pageerror', (e) => { console.error(e); process.exitCode = 1; });
await page.goto(`${BASE}/tools/render-kit/otto-steps.html`);
await page.waitForFunction(() => window.ready);
await page.evaluate((o) => window.setup(o), { pages, stl, partsWipe: PARTS_WIPE });
for (const s of STEPS) {
  if (only.length && !only.includes(s.id)) continue;
  for (const [k, url] of Object.entries(await page.evaluate((o) => window.renderStep(o), s))) {
    const buf = Buffer.from(url.split(',')[1], 'base64');
    if (buf.length > LIMIT) { console.error(`${s.id}-${k}: ${buf.length} bytes, over the limit`); process.exitCode = 1; }
    fs.writeFileSync(path.join(OUT, `${s.id}-${k}`), buf);
  }
  console.log(s.id);
}
await browser.close();
