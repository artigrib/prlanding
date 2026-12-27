// Assembly-step illustrations for the Koch v1.1 guide (navody/koch-sestaveni, en/guides/koch-assembly).
// Rendered from the authors' CAD (github.com/jess-moss/koch-v1-1, Apache-2.0): the follower is models/koch.glb, the
// leader tools/render-kit/cad/koch-leader.glb (step2glb.py with koch-leader.json, see img/assembly/koch/NOTICE.txt).
//
// Usage (repo root served on BASE; headless SwiftShader is fine):
//   python3 -m http.server 8123 &
//   node tools/render-kit/koch-steps.mjs [only=01-bought,…]
// Writes img/assembly/koch/<id>-1200.{webp,jpg} and <id>-600.{webp,jpg} (each must stay < 120 KB). The SVGs are drawn by hand.
// Needs Playwright. Drawn by openflexure-steps.html: fitted parts grey, servos dark, the parts of the step orange.
// The numbers on servos are their IDs. Screws, driver boards, the converter and cables are not in the model.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const OUT = path.join(ROOT, 'img/assembly/koch');
const BASE = process.env.BASE || 'http://127.0.0.1:8123';
const only = (process.argv.slice(2).find((a) => a.startsWith('only=')) || '').slice(5).split(',').filter(Boolean);
const LIMIT = 120 * 1024;

// unit: model units per mm (step2glb scales the bounding-box diagonal to 1); moves are in the authors' CAD axes, y up
const ARMS = {
  follower: { url: '../../models/koch.glb', unit: 1 / Math.hypot(158.6, 176, 228) },
  leader: { url: 'cad/koch-leader.glb', unit: 1 / Math.hypot(255.3, 204.3, 55) }
};
const F = {
  base: 'Follower_Base', turn: 'Follower_Shoulder_Rotation', upper: 'Follower_Shoulder_To_Elbow', fore: 'Follower_Elbow_To_Wrist_Extension',
  wrist: 'Follower_Elbow_To_Wrist', jaw: 'Follower_Gripper_Static_Part', mjaw: 'Follower_Gripper_Moving_Part',
  s1: 'XL430_W250_1', s2: 'XL430_W250_2', s3: 'XL330_M288_3', s4: 'XL330_M288_2', s5: 'XL330_M288_4', s6: 'XL330_M288_1',
  i2: 'horn_HN11_I101', i3: 'frame_FPX330_H101_1', i4: 'frame_FPX330_H101_3', i6: 'frame_FPX330_H101_2'
};
const SP1 = ['spacer_2', 'spacer_3', 'spacer_4', 'spacer_5'], SP2 = ['spacer_1', 'spacer_6', 'spacer_7', 'spacer_8'];
const L = {
  platform: 'Leader_Platform', base: 'Leader_Base', frame: 'frame_FPX330_S101_1', upper: 'Leader_Shoulder_To_Elbow', fore: 'Leader_Elbow_To_Wrist_Extension',
  wrist: 'Leader_Elbow_To_Wrist', handle: 'Leader_Gripper_Handle', trigger: 'Leader_Gripper_Trigger',
  s1: 'XL330_M077_3', s2: 'XL330_M077_4', s3: 'XL330_M077_5', s4: 'XL330_M077_6', s5: 'XL330_M077_2', s6: 'XL330_M077_1',
  i2: 'frame_FPX330_H101_3', i3: 'frame_FPX330_H101_2', i4: 'frame_FPX330_H101_1'
};
const pick = (o, s) => s.split(' ').map((k) => o[k]);
const FP = pick(F, 'base turn upper fore wrist jaw mjaw'), FS = pick(F, 's1 s2 s3 s4 s5 s6'), FI = pick(F, 'i2 i3 i4 i6');
const LP = pick(L, 'platform base frame upper fore wrist handle trigger'), LS = pick(L, 's1 s2 s3 s4 s5 s6'), LI = pick(L, 'i2 i3 i4');
const mv = (names, d) => Object.fromEntries(names.map((n) => [n, d]));
const ids = (S, off) => S.map((n, i) => [String(i + 1), n, off[i]]);
const f = (s) => pick(F, s), l = (s) => pick(L, s);

export const STEPS = [
  { id: '01-bought', arm: 'follower', base: FP, add: [...FS, ...FI, ...SP1, ...SP2], az: 50, el: 16, zoom: 1.15 },
  { id: '02-ids', arm: 'follower', base: FP, add: FS, az: 50, el: 16, zoom: 1.15, labels: ids(FS, [[200, 60], [220, -40], [170, -70], [-120, -120], [-200, 0], [-190, 60]]) },
  { id: '03-print-follower', arm: 'follower', base: [...FS, ...FI, ...SP1, ...SP2], add: FP, az: 50, el: 16, zoom: 1.15 },
  { id: '04-print-leader', arm: 'leader', base: [...LS, ...LI], add: LP, az: 30, el: 18, zoom: 1.15 },
  { id: '05-ids-leader', arm: 'leader', base: LP, add: LS, az: 30, el: 18, zoom: 1.15, labels: ids(LS, [[190, -30], [190, -40], [150, -90], [-120, -120], [-190, -20], [-170, 60]]) },
  { id: '06-idlers', arm: 'follower', base: f('s3'), add: f('i3'), az: 35, el: 20, zoom: 0.8, paths: f('i3'), move: { [F.i3]: [26, 0, -2] } },
  // follower
  { id: '10-f-base', arm: 'follower', base: f('base'), add: [F.s1, ...SP1], az: 50, el: 24, paths: [F.s1, ...SP1], move: { [F.s1]: [0, 50, 0], ...mv(SP1, [0, 18, 0]) } },
  { id: '11-f-turn', arm: 'follower', base: [...f('base s1'), ...SP1], add: f('turn'), az: 50, el: 28, paths: f('turn'), move: { [F.turn]: [0, 40, 0] } },
  { id: '12-f-shoulder', arm: 'follower', base: [...f('base s1 turn'), ...SP1], add: [...f('s2 i2'), ...SP2], az: 50, el: 22, paths: f('s2'), move: { ...mv([F.s2, F.i2, ...SP2], [0, 55, 0]) } },
  { id: '13-f-upper', arm: 'follower', base: [...f('base s1 turn s2 i2'), ...SP1, ...SP2], add: f('upper'), az: 50, el: 18, paths: f('upper'), move: { [F.upper]: [0, 50, 0] } },
  { id: '14-f-elbow', arm: 'follower', base: [...f('base s1 turn s2 i2 upper'), ...SP1, ...SP2], add: f('s3 i3'), az: 50, el: 18, paths: f('s3'), move: mv(f('s3 i3'), [0, 40, 0]) },
  { id: '15-f-forearm', arm: 'follower', base: f('upper s3 i3'), add: f('fore'), az: 50, el: 20, paths: f('fore'), move: { [F.fore]: [0, 0, 45] } },
  { id: '16-f-wrist', arm: 'follower', base: f('upper s3 i3 fore'), add: f('s4 i4 wrist'), az: 50, el: 18, paths: f('s4 wrist'), move: { ...mv(f('s4 i4'), [0, 0, 40]), [F.wrist]: [0, -45, 40] } },
  { id: '17-f-roll', arm: 'follower', base: f('fore s4 i4 wrist'), add: f('s5'), az: 50, el: 16, paths: f('s5'), move: { [F.s5]: [0, -45, 0] } },
  { id: '18-f-gripper', arm: 'follower', base: f('fore s4 i4 wrist s5'), add: f('jaw s6 i6'), az: 50, el: 14, paths: f('jaw s6'), move: { [F.jaw]: [0, -40, 0], ...mv(f('s6 i6'), [45, -40, 0]) } },
  { id: '19-f-jaw', arm: 'follower', base: f('wrist s5 jaw s6 i6'), add: f('mjaw'), az: 50, el: 14, paths: f('mjaw'), move: { [F.mjaw]: [0, -40, 0] } },
  // leader
  { id: '20-l-base', arm: 'leader', base: l('base'), add: l('s1 frame'), az: 30, el: 24, paths: l('s1 frame'), move: { [L.s1]: [0, 32, 0], [L.frame]: [0, 60, 0] } },
  { id: '21-l-shoulder', arm: 'leader', base: l('base s1 frame'), add: l('s2 i2 upper'), az: 30, el: 18, paths: l('s2 upper'), move: { ...mv(l('s2 i2'), [0, 30, 0]), [L.upper]: [0, 62, 0] } },
  { id: '22-l-forearm', arm: 'leader', base: l('base s1 frame s2 i2 upper'), add: l('s3 i3 fore'), az: 30, el: 18, paths: l('s3 fore'), move: { ...mv(l('s3 i3'), [0, 34, 0]), [L.fore]: [-50, 0, 0] } },
  { id: '23-l-wrist', arm: 'leader', base: l('upper s3 i3 fore'), add: l('s4 i4 wrist s5'), az: 30, el: 18, paths: l('s4 wrist s5'), move: { ...mv(l('s4 i4'), [-38, 0, 0]), [L.wrist]: [-38, -36, 0], [L.s5]: [-38, -74, 0] } },
  { id: '24-l-handle', arm: 'leader', base: l('fore s4 i4 wrist s5'), add: l('handle s6 trigger'), az: 30, el: 14, paths: l('handle s6 trigger'), move: { [L.handle]: [0, -34, 0], [L.s6]: [0, -34, 45], [L.trigger]: [0, -34, 85] } },
  { id: '25-l-platform', arm: 'leader', base: LP.slice(1).concat(LS, LI), add: l('platform'), az: 30, el: 14, paths: l('platform'), move: { [L.platform]: [0, -45, 0] } },
  // first motion
  { id: '30-clamp', arm: 'follower', base: [...FP.slice(1), ...FS, ...FI, ...SP2], add: f('base'), az: 130, el: 24, zoom: 1.15 },
  { id: '31-middle', arm: 'follower', base: [...FP, ...FS, ...FI, ...SP1, ...SP2], add: f('s2 s3 s4 s6'), az: 50, el: 16, zoom: 1.15,
    labels: [['2', F.s2, [220, -40]], ['3', F.s3, [170, -70]], ['4', F.s4, [-120, -120]], ['6', F.s6, [-190, 60]]] }
];

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('pageerror', (e) => { console.error(e); process.exitCode = 1; });
await page.goto(`${BASE}/tools/render-kit/openflexure-steps.html`);
await page.waitForFunction(() => window.ready);
fs.mkdirSync(OUT, { recursive: true });
for (const [arm, { url, unit }] of Object.entries(ARMS)) {
  const list = STEPS.filter((s) => s.arm === arm && (!only.length || only.includes(s.id)));
  if (!list.length) continue;
  await page.evaluate((u) => window.setup(u, '^XL'), url);
  for (const s of list) {
    const files = await page.evaluate((o) => window.renderStep(o), { ...s, base: (s.base || []).filter((n) => !s.add.includes(n)), unit });
    for (const [k, data] of Object.entries(files)) {
      const buf = Buffer.from(data.split(',')[1], 'base64');
      if (buf.length > LIMIT) { console.error(`${s.id}-${k}: ${buf.length} bytes, over the limit`); process.exitCode = 1; }
      fs.writeFileSync(path.join(OUT, `${s.id}-${k}`), buf);
    }
    console.log(s.id);
  }
}
await browser.close();
