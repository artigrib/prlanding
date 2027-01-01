// Run node tests/smoke-plan-width.mjs with the site served on BASE (default http://127.0.0.1:8123).
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.env.BASE || 'http://127.0.0.1:8123';
const ids = fs.readdirSync('plan').filter(id => fs.existsSync(`plan/${id}/index.html`));
if (ids.length < 28) throw new Error(`Only ${ids.length} plans found`);

const viewport = { width: 320, height: 640 };
const overflow = [];
const browser = await chromium.launch();
try {
  for (const [dir, locale] of [['plan', 'cs-CZ'], ['en/plan', 'en-GB']]) {
    const page = await browser.newPage({ viewport, locale });
    for (const id of ids) {
      const path = `/${dir}/${id}/`;
      await page.goto(BASE + path);
      await page.waitForSelector('#plan[data-ready="1"]');
      const width = await page.evaluate(async () => {
        await new Promise(requestAnimationFrame); // app.js applies typography after the plan renders
        await document.fonts.ready;
        return document.documentElement.scrollWidth;
      });
      if (width > viewport.width) overflow.push(`${path} (${width}px)`);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
if (overflow.length) throw new Error(`Horizontal scroll at ${viewport.width}px: ${overflow.join(', ')}`);
console.log(`ok   ${ids.length * 2} plan pages fit at ${viewport.width}px`);
