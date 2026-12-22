// Link previews for kit pages: img/og/<id>.<cs|en>.jpg, 1200×630 (the size messengers and social sites expect),
// the white render with the robot's name, type and the site name. Without it a shared kit link showed the bare 4:3 render,
// cropped by the messenger and with no name on it. tools/build.mjs uses a card where it exists, the render otherwise.
//   node tools/og-cards.mjs [id …]      (all kits without arguments; needs Playwright and fonts.gstatic.com)
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
function data(lang) {
  const ctx = { window: {} };
  vm.runInNewContext(read('assets/data.js'), ctx);
  if (lang === 'en') { vm.runInNewContext(read('assets/data.en.js'), ctx); ctx.window.PR_EN_APPLY(); }
  return ctx.window.PR_ROBOTS;
}
const T = {
  cs: { sim: 'Simulace zdarma v prohlížeči', open: 'Otevřený projekt ke stavbě' },
  en: { sim: 'Free simulation in your browser', open: 'Open-source project to build' }
};
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const only = process.argv.slice(2);
fs.mkdirSync(path.join(ROOT, 'img/og'), { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const L of ['cs', 'en']) {
  for (const r of data(L)) {
    if (!r.render || (only.length && !only.includes(r.id))) continue;
    const img = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(ROOT, `img/${r.id}_white.jpg`)).toString('base64');
    await page.setContent(`<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@500;600&display=block" rel="stylesheet">
<style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;overflow:hidden;background:#EEEFEA;font-family:'Inter Tight',Arial,sans-serif;color:#0E0E0E}
.img{position:absolute;right:0;top:45px;width:720px;height:540px;background:url(${img}) center/100% 100% no-repeat;-webkit-mask-image:linear-gradient(90deg,transparent,#000 120px),linear-gradient(transparent,#000 50px,#000 490px,transparent);-webkit-mask-composite:source-in;mask-image:linear-gradient(90deg,transparent,#000 120px),linear-gradient(transparent,#000 50px,#000 490px,transparent);mask-composite:intersect}
.t{position:absolute;left:64px;top:56px;bottom:56px;width:430px;display:flex;flex-direction:column}
.brand{display:flex;align-items:center;gap:12px;font-size:26px;font-weight:600;letter-spacing:-.02em}.brand i{width:18px;height:18px;background:#E8461E;display:block}
h1{margin:auto 0 12px;font-size:${r.name.length > 10 ? 60 : 76}px;line-height:.98;font-weight:600;letter-spacing:-.045em}
.ty{font-size:30px;font-weight:500;color:#3A3A36;letter-spacing:-.01em}
.pill{margin-top:36px;align-self:flex-start;display:flex;align-items:center;gap:12px;padding:14px 22px;border-radius:999px;background:#fff;font-size:24px;font-weight:500}
.pill i{width:12px;height:12px;border-radius:50%;background:#E8461E;display:block}
</style></head><body><div class="img"></div>
<div class="t"><div class="brand"><i></i>printedrobotics</div><h1>${esc(r.name)}</h1><div class="ty">${esc(r.type)}</div>
<div class="pill"><i></i>${r.sim ? T[L].sim : T[L].open}</div></div></body></html>`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const out = path.join(ROOT, `img/og/${r.id}.${L}.jpg`);
    await page.screenshot({ path: out, type: 'jpeg', quality: 84 });
    console.log(path.relative(ROOT, out), fs.statSync(out).size, 'bytes');
  }
}
await browser.close();
