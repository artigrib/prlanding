// Small copies of the white catalogue renders for phones and card grids: img/<id>_white.jpg (1200×900) → img/s/<id>_white.jpg (600×450).
// Pages list both in srcset, so a phone downloads ~20 KB per card instead of ~60–90 KB. Run after adding or re-rendering a kit:
//   node tools/thumbs.mjs            (only missing or older thumbnails)   node tools/thumbs.mjs --all
// tools/build.mjs adds srcset only where the thumbnail exists, so a missing one costs bytes, never a broken image.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const IMG = path.join(ROOT, 'img'), OUT = path.join(IMG, 's');
const all = process.argv.includes('--all');
fs.mkdirSync(OUT, { recursive: true });
const todo = fs.readdirSync(IMG).filter(f => /_white\.jpg$/.test(f)).filter(f => {
  const t = path.join(OUT, f);
  return all || !fs.existsSync(t) || fs.statSync(t).mtimeMs < fs.statSync(path.join(IMG, f)).mtimeMs;
});
if (!todo.length) { console.log('thumbnails up to date'); process.exit(0); }
const browser = await chromium.launch();
const page = await browser.newPage();
for (const f of todo) {
  const data = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(IMG, f)).toString('base64');
  const url = await page.evaluate(async (src) => {
    const im = new Image(); im.src = src; await im.decode();
    const w = 600, h = Math.round(im.naturalHeight * w / im.naturalWidth);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, w, h);
    return c.toDataURL('image/jpeg', 0.82);
  }, data);
  fs.writeFileSync(path.join(OUT, f), Buffer.from(url.split(',')[1], 'base64'));
  console.log('img/s/' + f, fs.statSync(path.join(OUT, f)).size, 'bytes');
}
await browser.close();
