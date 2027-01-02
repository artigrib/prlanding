// Otto build guide (draft, public): stage times equal data/components/otto.json build_time, both languages have the same
// structure, every internal anchor and image exists, the page says it is an untested draft, and the plan links to it.
// Run: node --test tests/guide-otto.test.mjs   (part of npm run test:unit; run node tools/build.mjs first)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import guide from '../tools/guides/otto.mjs';
import { buildTime } from '../assets/plan/plan-core.mjs';

const at = f => new URL('../' + f, import.meta.url);
const read = f => fs.readFileSync(at(f), 'utf8');
const MAP = JSON.parse(read('data/components/otto.json'));
const PAGES = { cs: 'navody/otto-sestaveni/index.html', en: 'en/guides/otto-assembly/index.html' };
const HTML = Object.fromEntries(Object.entries(PAGES).map(([L, f]) => [L, read(f)]));
const SRC = Object.fromEntries(Object.entries(HTML).map(([L, h]) => [L, h.split('<main')[1].split('</main>')[0]]));
const all = (s, re) => [...s.matchAll(re)].map(m => m[1]);

test('one short step per screen: a picture, a few actions, the details folded', () => {
  assert.equal(guide.steps.length, 19);
  assert.equal(new Set(guide.steps.map(s => s.id)).size, guide.steps.length);
  for (const s of guide.steps) for (const L of ['cs', 'en']) {
    const c = s[L], words = [...c.do, c.warn || ''].join(' ').replace(/<[^>]+>|\[[\d,]+\]/g, '').split(/\s+/).length;
    assert.ok(c.do.length >= 3 && c.do.length <= 5, `${s.id} ${L}: ${c.do.length} actions`);
    assert.ok(c.alt && s.fig, `${s.id} ${L}: picture`);
    assert.ok(words <= 95, `${s.id} ${L}: ${words} words before the folds`);
  }
});

test('the screws of the steps add up to the manual: 4 short and 8 pointed', () => {
  for (const [L, short, pointed] of [['cs', /krátký šroubek/, /špičatý šroubek/], ['en', /short screw/, /pointed screw/]]) {
    const sum = re => guide.steps.flatMap(s => s[L].need).filter(([, p]) => re.test(p)).reduce((a, [q]) => a + parseInt(q, 10), 0);
    assert.equal(sum(short), 4, L);
    assert.equal(sum(pointed), 8, L);
  }
});

for (const L of ['cs', 'en']) {
  const html = HTML[L], n = x => String(x).replace('.', L === 'cs' ? ',' : '.');
  test(`${L}: stage times equal build_time of the buying plan`, () => {
    const st = MAP.build_time.stages, [lo, hi] = buildTime(MAP, 1, 'self').work_hours;
    for (const s of st) {
      const [a, b] = s.h || s.h_per_unit, sec = SRC[L].split(`id="${s.id}"`)[1].split('<section')[0];
      assert.ok(sec.split('stage-meta')[1].split('</p>')[0].includes(`${n(a)}–${n(b)} h`), `${s.id} stage`);
      assert.match(SRC[L], new RegExp(`href="#${s.id}"><span>[^<]+</span><small>${n(a)}–${n(b)} h`), `${s.id} step list`);
    }
    assert.ok(SRC[L].includes(`≈ ${lo}–${hi} h `), 'total');
    assert.ok(SRC[L].includes(`≈ ${MAP.build_time.printer_h_per_unit} h`), 'print time');
  });
  test(`${L}: links inside the page have a target, sources and pictures exist, old anchors work`, () => {
    const ids = all(html, / id="([^"]+)"/g), set = new Set(ids);
    assert.equal(ids.length, set.size, 'duplicate id');
    for (const h of all(SRC[L], /href="#([^"]+)"/g)) assert.ok(set.has(h), '#' + h);
    const old = ['e1', 'e2', 'e3', 'e4', 'pin-10', ...(L === 'cs' ? ['prehled', 'dily', 'zapojeni', 'zdroje'] : ['overview', 'parts', 'wiring', 'sources'])];
    for (const h of old) assert.ok(set.has(h), 'old #' + h);
    const sources = (SRC[L].split('id="sources"')[1].match(/<li>/g) || []).length;
    for (const s of all(SRC[L], /<sup><a href="#sources">([^<]+)/g)) for (const x of s.split(',')) assert.ok(+x >= 1 && +x <= sources, 'source ' + x);
    assert.doesNotMatch(SRC[L], /\[\d(,\d)*\]/, 'unexpanded source mark');
    const figs = new Set(all(SRC[L], /(img\/assembly\/otto\/[^" ]+)/g));
    assert.equal(figs.size, 19 * 4 + 1);
    for (const f of figs) assert.ok(fs.statSync(at(f)).size < 120 * 1024, f);
  });
  test(`${L}: says it is an untested draft, credits the authors, and the plan links to it`, () => {
    assert.match(html, L === 'cs' ? /Tohle je koncept/ : /This is a draft/);
    assert.match(html, /CC BY-SA 4\.0/);
    assert.match(html, /https:\/\/www\.ottodiy\.com/);
    assert.equal(MAP.build_time.guide[L] + 'index.html', PAGES[L]);
    for (const a of MAP.arrivals) assert.ok(html.includes(`id="${a.guide_stage}"`), a.id);
  });
}

test('Otto print row and step 2 use the same five files for six parts', () => {
  const folder = '34bdbaafc3e2b33659bed06a2583d0872da2bd69/OTTO_V02_BOM_STP_STL';
  const files = ['OTTO_head_v3.stl', 'OTTO_body_v3.stl', 'OTTO_footL_v3.stl', 'OTTO_footR_v3.stl', 'OTTO_leg_v4.stl'];
  const plan = JSON.parse(read('plan/otto/data.json'));
  assert.equal(plan.printing.self.stl_url, `https://github.com/makezonefablab/OttoDIY/tree/${folder}`);
  for (const L of ['cs', 'en']) {
    const step = SRC[L].split('id="print"')[1].split('</article>')[0];
    const links = [...step.matchAll(/<li><b>(\d+)×<\/b>\s*<a href="([^"]+)">([^<]+)<\/a><\/li>/g)];
    assert.deepEqual(links.map(([, qty, url, label]) => [qty, url, label]), files.map(file =>
      [file === 'OTTO_leg_v4.stl' ? '2' : '1', `https://raw.githubusercontent.com/makezonefablab/OttoDIY/${folder}/${file}`, file]), L);
  }
});

test('the plan buys a passive buzzer and the stacked battery holder the guide describes', () => {
  assert.equal(MAP.components.find(c => c.id === 'otto.buzzer').part, 'buzzer-passive-5v');
  assert.match(JSON.parse(read('data/parts/battery-holder-4xaa-leads.json')).sources[0].note, /2×2/);
});

test('the USB route points to the wiring check even when the buyer skips the holder', () => {
  const step = guide.steps.findIndex(s => s.id === 'battery') + 1;
  assert.ok(step, 'missing battery and wiring check');
  for (const [lang, kit, optional, ref] of [
    ['cs', 'sada/otto/', /volitelný/i, `kroku ${step}`],
    ['en', 'en/kit/otto/', /optional/i, `step ${step}`]
  ]) {
    const holder = MAP.page.short['otto.battery'][lang];
    assert.match(holder, optional);
    assert.doesNotMatch(holder, /[()]/, lang + ' Buy and Details already wrap the name in parentheses');
    assert.ok(read(kit + 'index.html').includes(holder), lang + ' kit list');
    const note = MAP.page[lang].tip_short;
    assert.match(note, lang === 'cs' ? /Nano.*připájenými piny.*konektor mini USB/ : /Nano.*pins already soldered on.*mini USB socket/);
    assert.match(note, lang === 'cs' ? /cena.*kabelem mini USB.*držákem baterií.*odškrtávat/ : /total.*mini USB cable.*battery holder.*unticked/);
    assert.ok(note.includes(ref), lang + ' wiring step');
    const plan = read((lang === 'cs' ? '' : 'en/') + 'plan/otto/index.html');
    const tip = plan.indexOf(`<p class="pc-tip">${note}</p>`);
    assert.ok(tip >= 0 && tip < plan.indexOf('id="nakup"'), lang + ' USB tip before the shopping list');
  }
});

// LaskaKit, 2 January 2027: soldered pins come only with the mini USB socket (#247). Until then the plan asked for
// "a USB data cable, USB-C or mini USB" among the tools, and a buyer found out at step 3 which one.
test('the Nano row names the mini USB variant, and its cable is a row of the plan and a part of the guide', () => {
  const part = id => JSON.parse(read(`data/parts/${id}.json`)), offer = p => p.sources.find(s => s.id === 'laskakit');
  const lines = MAP.configs.robot.lines.map(l => l.component), cable = part(MAP.components.find(c => c.id === 'otto.usb').part);
  const pick = offer(part('arduino-nano-r3-clone')).pick;
  assert.match(pick.cs, /„Konektor: miniUSB“.*„Provedení: Připájené piny“/, 'Czech: the two choices as the shop labels them');
  assert.match(pick.en, /miniUSB.*soldered pins.*LA100004S/, 'English: the shop has no English labels, so the code');
  assert.equal(lines[lines.indexOf('otto.nano') + 1], 'otto.usb', 'the cable is listed right after the board it fits');
  assert.equal(offer(cable).supplier, offer(part('arduino-nano-r3-clone')).supplier, 'one order brings both');
  assert.ok(!MAP.tools.some(t => /kabel|cable/i.test(t.name_cs + t.name)), 'the cable is bought, not assumed to be at home');
  assert.ok(guide.steps.find(s => s.id === 'nano').parts.includes('otto.usb'), 'the row leads to the step that plugs the cable in');
  for (const L of ['cs', 'en']) {
    assert.match(L === 'cs' ? cable.name_cs : cable.name, /mini USB.*30 cm/i, L + ' part name');
    assert.match(MAP.page.short['otto.usb'][L], /mini USB.*30 cm/i, L + ' row name');
    assert.match(offer(cable)[L === 'cs' ? 'note_cs' : 'note'], L === 'cs' ? /přeskočte.*Nikdo z nás ho nezkoušel.*30 cm/ : /Skip this row.*Nobody here has tried it.*30 cm/, L + ': skippable, untried, short');
    const ready = guide.steps.flatMap(s => s[L].need.map(([, what]) => what)).filter(x => /USB/.test(x));
    assert.equal(ready.length, 4, L + ': steps 1, 3, 16 and 19 ask for the cable');
    for (const x of ready) assert.match(x, /mini USB/, `${L}: ${x}`);
    assert.match(guide.steps.find(s => s.id === 'trim')[L].fix.map(f => f.join(' ')).join(' '), /30 cm/, L + ': the first floor test says how short the cable is');
  }
});

test('every part of the plan is used in a step, and the short plan keeps the safety note', () => {
  const used = new Set(guide.steps.flatMap(s => s.parts || []));
  for (const c of [...MAP.components.map(x => x.id), 'otto.printed']) { assert.ok(used.has(c), c); assert.ok(MAP.page.short[c], 'short name ' + c); }
  for (const f of ['plan/otto/index.html', 'en/plan/otto/index.html']) assert.match(read(f), /class="gs-warn" role="note"[^>]*><ul class="plan-safety" id="plan-safety">/);
});

test('cs and en have the same structure', () => {
  for (const re of [/<(h2|h3|li|tr|td|figure|sup|details)\b/g, /<sup><a href="#sources">([^<]+)/g, /(img\/assembly\/[^" ]+)/g, /<code>([^<]+)<\/code>/g, /href="(https?:[^"]+)"/g])
    assert.deepEqual(all(SRC.cs, re), all(SRC.en, re), String(re));
});

test('the resistor is bought with the other parts, and its step is known', () => {
  assert.ok(MAP.configs.robot.lines.some(l => l.component === 'otto.resistor'));
  assert.ok(!MAP.tools.some(t => t.id === 'resistor'), 'not hidden among the tools');
  assert.match(read('plan/otto/index.html'), /150 Ω/);
});

test('the guide has a question form and a hidden "built it" screen in both languages', () => {
  for (const L of ['cs', 'en']) {
    assert.match(SRC[L], /<section class="gs-fin" id="gs-fin"[^>]* hidden>/, L);
    for (const k of ['help', 'done']) assert.ok(SRC[L].includes(`data-soft="${k}" data-robot="Otto DIY"`), `${L} ${k}`);
  }
});
