// Step pictures for the SO-ARM 102 guide (navody/so102-sestaveni, en/guides/so102-assembly), cut from the authors'
// own material: the assembly booklet v0.11, renders and photos by Robonine, CC BY 4.0 (see img/assembly/so102/NOTICE.txt).
// Changes: the page header, parts column, progress dots and footer are painted over, the drawing is trimmed, scaled and
// centred on 1200 × 900. Nothing in the drawings themselves is redrawn.
//
// Usage: git clone https://github.com/roboninecom/SO-ARM-102 <dir> && git -C <dir> checkout 1e17154
//        node tools/render-kit/so102-figs.mjs <dir> [only=06-horns,…]
// Writes img/assembly/so102/<id>-{1200,600}.{webp,jpg}, each under 120 KB. Needs Playwright and pdfimages (poppler-utils).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const [SRC, ...rest] = process.argv.slice(2);
if (!SRC || !fs.existsSync(path.join(SRC, 'docs'))) throw new Error('usage: so102-figs.mjs <SO-ARM-102 checkout> [only=id,…]');
const only = (rest.find((a) => a.startsWith('only=')) || 'only=').slice(5).split(',').filter(Boolean);
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../img/assembly/so102');
const PDF = path.join(SRC, 'docs/SO-ARM102_assembly_A5_v0.11.pdf'), LIMIT = 120 * 1024;

// page = booklet page, 1191 × 840 px. erase = [x0, y0, x1, y1] painted white; COL = the parts column of a step page
const HEAD = [0, 0, 1191, 100], FOOT = [0, 775, 1191, 840], DOTS = [780, 715, 1191, 756], COL = [0, 100, 243, 775];
const step = (page, erase = []) => ({ page, erase: [HEAD, FOOT, DOTS, COL, ...erase] });
const FIGS = {
  '01-tools': { page: 2, erase: [FOOT] },
  '02-ids': { page: 7, erase: [FOOT, [0, 0, 440, 840]] },
  '03-rod-test': { file: 'assets/images/3d print/rod-test-plate.png' },
  '04-print-follower': { file: 'assets/images/3d print/follower_3dprint_layout.png', cover: true },
  '05-print-leader': { file: 'assets/images/3d print/leader_3dprint_layout.png', crop: [0, 0, 2044, 820], bg: '#e8e8e8', pad: 0 },
  '06-horns': { page: 8, erase: [FOOT, [0, 0, 1191, 345]] },
  '07-holder': step(9),
  '08-servo1': step(11),
  '09-base': step(12),
  '10-turn': step(13),
  '11-middle': step(14),
  '12-upper-right': step(15),
  '13-upper-left': step(16),
  '14-wrist': step(17),
  '15-wrist-on': step(18),
  '16-arm-on': step(19),
  '17-board': step(20),
  '18-cable': step(21),
  '19-camera-holder': step(22),
  '20-gear': step(23, [[880, 0, 1191, 260], [1000, 670, 1191, 715]]),
  '21-jaws': step(24),
  '22-rods': step(25),
  '23-frame': step(26),
  '24-click': step(27),
  '25-servo6': step(28),
  '26-gripper-on': { page: 29, erase: [HEAD, FOOT, DOTS, [0, 100, 243, 200]] },
  '27-camera': step(30),
  '28-horns-leader': { page: 32, erase: [FOOT, [0, 0, 1191, 345]] },
  '29-leader': { file: 'assets/images/renders/leader.jpg', cover: true },
  '30-handle': step(46),
  '31-trigger': step(47),
  '32-stretched': { file: 'assets/images/renders/follower.jpg', cover: true },
  '33-pair': { file: 'assets/images/photos/so-arm-102-live.jpg', crop: [130, 0, 1600, 900], pad: 0 }
};

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'so102-'));
const load = (f) => {
  let file = f.file && path.join(SRC, f.file);
  if (f.page) {
    const pre = path.join(tmp, `p${f.page}`);
    execFileSync('pdfimages', ['-j', '-f', f.page, '-l', f.page, PDF, pre].map(String));
    file = `${pre}-000.jpg`;
  }
  return `data:image/${file.endsWith('.png') ? 'png' : 'jpeg'};base64,${fs.readFileSync(file).toString('base64')}`;
};

fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(), page = await browser.newPage();
for (const [id, f] of Object.entries(FIGS)) {
  if (only.length && !only.includes(id)) continue;
  let q = 0.86, out;
  do {
    out = await page.evaluate(async ({ url, f, q }) => {
      const W = 1200, H = 900, img = new Image(); img.src = url; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.fillStyle = f.bg || '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0);
      g.fillStyle = '#fff'; for (const [a, b, x, y] of f.erase || []) g.fillRect(a, b, x - a, y - b);
      let box = f.crop || [0, 0, c.width, c.height];
      if (f.page) {   // trim to the drawing; > 24 below white, so JPEG noise doesn't count
        const d = g.getImageData(0, 0, c.width, c.height).data; box = [c.width, c.height, 0, 0];
        for (let y = 0, i = 0; y < c.height; y++) for (let x = 0; x < c.width; x++, i += 4)
          if (Math.min(d[i], d[i + 1], d[i + 2]) < 231) box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x + 1), Math.max(box[3], y + 1)];
      }
      const w = box[2] - box[0], h = box[3] - box[1], pad = f.pad ?? 48;
      const k = f.cover ? Math.max(W / w, H / h) : Math.min((W - 2 * pad) / w, (H - 2 * pad) / h);
      const big = document.createElement('canvas'); big.width = W; big.height = H;
      const b = big.getContext('2d'); b.imageSmoothingQuality = 'high';
      b.fillStyle = f.bg || '#fff'; b.fillRect(0, 0, W, H);
      b.drawImage(c, box[0], box[1], w, h, (W - w * k) / 2, (H - h * k) / 2, w * k, h * k);
      const small = document.createElement('canvas'); small.width = 600; small.height = 450;
      const s = small.getContext('2d'); s.imageSmoothingQuality = 'high'; s.drawImage(big, 0, 0, 600, 450);
      return { '1200.webp': big.toDataURL('image/webp', q), '1200.jpg': big.toDataURL('image/jpeg', q), '600.webp': small.toDataURL('image/webp', q), '600.jpg': small.toDataURL('image/jpeg', q) };
    }, { url: load(f), f, q });
    out = Object.entries(out).map(([k, u]) => [k, Buffer.from(u.split(',')[1], 'base64')]);
    q -= 0.05;
  } while (out.some(([, b]) => b.length > LIMIT) && q > 0.4);
  for (const [k, b] of out) {
    if (b.length > LIMIT) { console.error(`${id}-${k} is over 120 KB`); process.exitCode = 1; }
    fs.writeFileSync(path.join(OUT, `${id}-${k}`), b);
  }
  console.log(id.padEnd(20), out.map(([k, b]) => `${k} ${(b.length / 1024).toFixed(0)} KB`).join('  '));
}
await browser.close();
fs.rmSync(tmp, { recursive: true });
