// /sim/robot/?id=<id>[&lang=en][&test=1] — any model of sim/models/ in the shared engine (sim/core).
// Without id (or with an unknown one): the list of models. ?test=1 pauses the clock; tests advance it through
// window.__sim.advance(sec) (software GL in CI is too slow for real time).

import { pickLang, STRINGS } from '../core/i18n.js';
import { tr } from '../core/meta.js';
import { hasWebGL, loadMeta, loadRobot, RobotSim } from '../core/engine.js';
import { JointPanel } from '../core/panel.js';
import { Controls } from '../core/controls.js';
import { MODELS_DIR } from '../core/mujoco.js';
import { track } from '../core/track.js';

const params = new URLSearchParams(location.search);
const lang = pickLang();
const S = STRINGS[lang];
const TEST = params.get('test') === '1';
const id = params.get('id') || '';
const $ = (s) => document.getElementById(s);
const api = window.__sim = { ready: false, error: null, lang };

document.documentElement.lang = lang;
for (const l of ['cs', 'en']) {
  const a = $('l-' + l), q = new URLSearchParams(params); q.set('lang', l); q.delete('test');
  a.href = '?' + q.toString();
  if (l === lang) a.setAttribute('aria-current', 'true');
  a.addEventListener('click', () => { try { localStorage.setItem('pr-lang', l); } catch (e) { /* private mode */ } });
}
const text = { 'loader-t': S.loading, 'joints-h': S.joints, 'b-home': S.home, 'b-play': S.play, 'b-view': S.view,
  keys: S.keys, 'list-h': S.other, 'bar-t': S.title, 'kit-t': S.kit, 'tasks-t': S.tasks };
for (const [k, v] of Object.entries(text)) $(k).textContent = v;

function fail(msg, err, reason = 'error') {
  if (id) track('sim_load_failed', { sim: 'robot', robot: id, reason }, { once: true });
  api.error = msg + (err ? ': ' + err.message : '');
  $('loader').hidden = true;
  $('err').hidden = false; $('err').textContent = msg;
  if (err) console.error(err);
}

async function showList(heading) {
  $('robot-h').textContent = heading;
  $('list-h').textContent = S.pick;
  for (const k of ['joints-h', 'b-home', 'b-play', 'b-view', 'keys']) $(k).hidden = true;
  $('level').parentElement.hidden = true;
  const ul = $('list-ul');
  try {
    const idx = await (await fetch(new URL('index.json', MODELS_DIR))).json();
    for (const m of idx.models) {
      const li = document.createElement('li'), a = document.createElement('a');
      const q = new URLSearchParams({ id: m }); if (params.get('lang')) q.set('lang', lang);
      a.href = '?' + q.toString(); a.textContent = m;
      li.append(a); ul.append(li);
    }
  } catch (e) { /* the list is a convenience */ }
  $('list').hidden = false;
  $('loader').hidden = true;
  api.ready = true;
}

async function start() {
  if (!id) return showList(S.title);
  if (!hasWebGL()) return fail(S.noWebGL, null, 'no_webgl');
  const t0 = performance.now();
  loadMeta(id).then(() => track('sim_load_start', { sim: 'robot', robot: id }), () => { /* a wrong id is not a simulation */ });
  let parts;
  try {
    parts = await loadRobot(id, (f) => { $('prog').style.width = Math.round(f * 100) + '%'; });
  } catch (e) {
    if (e.notFound || /bad model id/.test(e.message)) { api.error = null; return showList(S.none); }
    return fail(S.failed, e);
  }
  const { meta } = parts;
  const name = tr(meta.name, lang);
  document.title = `${name} · ${S.title} | printedrobotics.cz`;
  $('robot-h').textContent = name;
  $('bar-t').textContent = `${name} · ${S.title}`;
  $('c').setAttribute('aria-label', `${S.model} ${name}`);
  // the generic page runs S3 models at S2: tasks live on their own page
  $('level').textContent = S.level[meta.level];
  $('level-hint').textContent = S.levelHint[meta.kinematic ? 'still' : meta.level];
  if (meta.page) { $('tasks').href = new URL('../..' + meta.page + (lang === 'en' ? (meta.page.includes('?') ? '&' : '?') + 'lang=en' : ''), location.href).href; $('tasks-p').hidden = false; }
  const kit = $('kit'); kit.href = lang === 'en' ? `../../en/kit/${meta.id}/` : `../../sada/${meta.id}/`; kit.hidden = false;
  if (!meta.joints.length) { $('joints-h').hidden = true; $('b-play').hidden = true; $('keys').textContent = S.keysCar; $('b-home').textContent = S.homeCar; }
  const src = $('source'); src.textContent = '';
  const a = document.createElement('a'); a.href = meta.source.cad; a.rel = 'noopener'; a.textContent = S.source;
  src.append(a, ` · ${meta.source.authors} · ${S.licence} ${meta.source.license}`);

  let controls;
  const sim = new RobotSim(parts, {
    canvas: $('c'),
    onFrame: (dt) => controls.tick(dt),
    onContextLost: () => fail(S.failed, null, 'context_lost'),
    onContextRestored: () => { $('err').hidden = true; api.error = null; }
  });
  const J = sim.joints;
  const panel = new JointPanel($('joints'), J, meta, lang);
  // driving: the camera sits behind the robot and turns with it; otherwise the view of meta.view
  const forward = (meta.tasks && meta.tasks.lerobot && meta.tasks.lerobot.base && meta.tasks.lerobot.base.forward) || [1, 0];
  const view = () => sim.view.setChase(controls.input.mode.kind === 'drive' ? forward : null);
  controls = new Controls(sim, {
    stage: $('c').parentElement, lang, panel, coach: !TEST || params.get('guide') === '1',
    onAction: (name) => { if (name === 'restart') sim.reset(); if (name === 'camera' || name === 'restart') sim.view.resetView(); syncPlay(); },
    onMode: view
  });
  const { input } = controls;
  view();
  const play = $('b-play');
  const syncPlay = () => { play.setAttribute('aria-pressed', String(J.playing)); play.textContent = J.playing ? S.stop : S.play; };
  $('b-home').addEventListener('click', () => { if (J.count) J.goHome(); else input.home(); syncPlay(); });
  play.addEventListener('click', () => { J.play(); syncPlay(); });
  $('b-view').addEventListener('click', () => sim.view.resetView());
  const draw = () => { if (sim.disposed) return; panel.update(); controls.paint(); if (!J.playing && play.getAttribute('aria-pressed') === 'true') syncPlay(); requestAnimationFrame(draw); };
  requestAnimationFrame(draw);

  sim.paused = TEST;
  Object.assign(api, {
    sim, meta, joints: J, input, controls,
    advance: (sec) => { sim.advance(sec); panel.update(); controls.paint(); },
    state: () => ({ id: meta.id, level: meta.level, physics: J.physics, time: sim.d.time, resets: sim.resets,
      drive: sim.drive ? { fwd: sim.drive.fwd, turn: sim.drive.turn, strafe: sim.drive.strafe, omni: sim.drive.holonomic } : null,
      root: sim.view.followBody >= 0 ? Array.from(sim.d.xpos.subarray(3 * sim.view.followBody, 3 * sim.view.followBody + 3)) : null,
      mode: input.mode.id, picked: input.picked ? input.sel : -1,
      camTarget: sim.view.controls.target.toArray(),
      joints: J.list.map((j, i) => ({ name: j.name, q: J.q(i), target: J.target(i), lo: j.lo, hi: j.hi })), geoms: sim.view.geoms.length,
      detailed: sim.view.geoms.filter((x) => x[2]).length })
  });
  $('loader').hidden = true;
  api.ready = true;
  track('sim_loaded', { sim: 'robot', robot: meta.id, ms: Math.round(performance.now() - t0) });
}

start().catch((e) => fail(S.failed, e));
