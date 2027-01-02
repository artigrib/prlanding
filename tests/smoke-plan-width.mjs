// Run node tests/smoke-plan-width.mjs with the site served on BASE (default http://127.0.0.1:8123).
// Every buying plan, in Czech and English, has to fit the window without sideways scroll at three widths:
//   320 px  the narrowest phone we support;
//   375 px  a common phone, inside the range where the three-option robot switch (Koch, LeKiwi) is stacked
//           (assets/plan/plan.css stacks it at 420 px and below), so moving that breakpoint down shows up here
//           while 320 px stays green;
//   421 px  the narrowest window where that switch is still one row, the tightest point of the row layout.
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.env.BASE || 'http://127.0.0.1:8123';
const WIDTHS = [320, 375, 421];
const ids = fs.readdirSync('plan').filter(id => fs.existsSync(`plan/${id}/index.html`));
if (ids.length < 28) throw new Error(`Only ${ids.length} plans found`);

const overflow = [];
const browser = await chromium.launch();
try {
  for (const [dir, locale] of [['plan', 'cs-CZ'], ['en/plan', 'en-GB']]) {
    for (const width of WIDTHS) {
      // One page per width, loaded at that width: a phone opens the plan at its own size, it does not resize it.
      const page = await browser.newPage({ viewport: { width, height: 640 }, locale });
      for (const id of ids) {
        const path = `/${dir}/${id}/`;
        await page.goto(BASE + path);
        await page.waitForSelector('#plan[data-ready="1"]');
        const scrollWidth = await page.evaluate(async () => {
          await new Promise(requestAnimationFrame); // app.js applies typography after the plan renders
          await document.fonts.ready;
          return document.documentElement.scrollWidth;
        });
        if (scrollWidth > width) overflow.push(`${path} at ${width}px (page is ${scrollWidth}px wide)`);
      }
      await page.close();
    }
  }
} finally {
  await browser.close();
}
if (overflow.length) throw new Error(`Plan pages that scroll sideways: ${overflow.join(', ')}`);
console.log(`ok   ${ids.length * 2} plan pages fit at ${WIDTHS.join(', ')} px`);
