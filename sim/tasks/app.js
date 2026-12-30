// /sim/tasks/?id=<id>[&lang=en][&seed=n][&mission=reach|push|drive|aim][&test=1] — S3 page of the shared engine: missions,
// demonstration recording and the LeRobot export for every model of sim/models/ with a meta.tasks block
// (docs/pipeline/sim-tasks.md). The SO-101 keeps its own page (/sim/so101/). ?test=1 pauses the clock: tests advance
// it through window.__sim.advance(sec).

import { pickLang, STRINGS } from '../core/i18n.js';
import { tr } from '../core/meta.js';
import { hasWebGL, loadRobot, loadMeta, RobotSim } from '../core/engine.js';
import { JointPanel } from '../core/panel.js';
import { Controls } from '../core/controls.js';
import { modeFor, heading } from '../core/scheme.js';
import { valueText } from '../core/joints.js';
import { Guide } from './guide.js';
import { Eyepiece } from './eyepiece.js';
import { MODELS_DIR } from '../core/mujoco.js';
import { fetchBytes } from '../core/fetch.js';
import { taskReader, workspace, Mission, Recorder, missionText } from '../core/tasks.js';
import { exportLeRobotZip } from '../core/lerobot.js';
import { downloadBytes } from '../core/dataset.js';
import { track } from '../core/track.js';

const params = new URLSearchParams(location.search);
const lang = pickLang();
const S = STRINGS[lang];
const L = {
  cs: { title: 'Mise a LeRobot', missions: 'Mise', restart: 'Znovu', rec: 'Nahrávat ukázku', recStop: 'Zastavit nahrávání', recording: 'Nahrávám',
    data: 'Dataset LeRobot', none: 'Zatím žádné ukázky. Zapněte nahrávání a splňte misi.', zip: 'Stáhnout dataset (.zip)', clear: 'Smazat',
    eps: (n, ok, s) => `${n} ${n === 1 ? 'ukázka' : n < 5 ? 'ukázky' : 'ukázek'} (${ok} splněno), ${s} s záznamu.`,
    note: 'Ukázky zůstávají jen v této záložce. ZIP je dataset LeRobot v2.1 (Parquet), JSON jsou surové ukázky.',
    goalN: (k, n) => `Cíl ${Math.min(k + 1, n)} z ${n}`, done: 'Hotovo!', time: (t) => `Čas ${t.toFixed(1).replace('.', ',')} s`,
    saved: 'Ukázka uložena do datasetu.', next: 'Další kolo', model: 'Jen model', kit: 'Stránka stavebnice',
    noTasks: 'Tento robot zatím nemá mise. Model s klouby je na stránce simulace.', eye: 'Pohled do okuláru (schéma)', focus: 'ostření', pick: 'Roboti s misemi', open: 'Otevřít simulaci' },
  en: { title: 'Missions and LeRobot', missions: 'Missions', restart: 'Restart', rec: 'Record a demo', recStop: 'Stop recording', recording: 'Recording',
    data: 'LeRobot dataset', none: 'No demonstrations yet. Turn recording on and complete a mission.', zip: 'Download dataset (.zip)', clear: 'Clear',
    eps: (n, ok, s) => `${n} demonstration${n === 1 ? '' : 's'} (${ok} completed), ${s} s recorded.`,
    note: 'Demonstrations stay in this tab only. The ZIP is a LeRobot v2.1 dataset (Parquet), the JSON holds the raw demos.',
    goalN: (k, n) => `Target ${Math.min(k + 1, n)} of ${n}`, done: 'Done!', time: (t) => `Time ${t.toFixed(1)} s`,
    saved: 'Demonstration saved to the dataset.', next: 'Next round', model: 'Model only', kit: 'Kit page',
    noTasks: 'This robot has no missions yet. The jointed model is on the simulation page.', eye: 'View through the eyepiece (schematic)', focus: 'focus', pick: 'Robots with missions', open: 'Open the simulation' }
}[lang];
const TEST = params.get('test') === '1';
const id = params.get('id') || '';
const $ = (s) => document.getElementById(s);
const api = window.__sim = { ready: false, error: null, lang };
const q = (extra) => { const p = new URLSearchParams(extra); if (params.get('lang')) p.set('lang', lang); return '?' + p.toString(); };

document.documentElement.lang = lang;
for (const l of ['cs', 'en']) {
  const a = $('l-' + l), p = new URLSearchParams(params); p.set('lang', l); p.delete('test');
  a.href = '?' + p.toString();
  if (l === lang) a.setAttribute('aria-current', 'true');
  a.addEventListener('click', () => { try { localStorage.setItem('pr-lang', l); } catch (e) { /* private mode */ } });
}
const text = { 'loader-t': S.loading, 'bar-t': L.title, 'robot-h': L.title, 'kit-t': L.kit, 'missions-h': L.missions, 'b-restart': L.restart,
  'b-rec-t': L.rec, 'rec-t': L.recording, 'data-h': L.data, eps: L.none, 'b-zip-t': L.zip, 'b-clear-t': L.clear, 'data-note': L.note,
  'joints-h': S.joints, 'b-home': S.home, 'b-view': S.view, 'b-next-t': L.next, 'model-a': L.model, level: S.level.S3 };
for (const [k, v] of Object.entries(text)) $(k).textContent = v;

/** White tick on a dark disc. */
function tickImage() {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 128;
  x.fillStyle = '#0E0E0E'; x.beginPath(); x.arc(64, 64, 60, 0, 2 * Math.PI); x.fill();
  x.strokeStyle = '#fff'; x.lineWidth = 14; x.lineCap = x.lineJoin = 'round';
  x.beginPath(); x.moveTo(36, 66); x.lineTo(56, 86); x.lineTo(92, 44); x.stroke();
  return c;
}

function fail(msg, err, reason = 'error') {
  track('sim_load_failed', { sim: 'tasks', robot: id, reason }, { once: true });
  api.error = msg + (err ? ': ' + err.message : '');
  $('loader').hidden = true;
  $('err').hidden = false; $('err').textContent = msg;
  if (err) console.error(err);
}

/** No id, an unknown one or a model without tasks: the list of robots that have missions. */
async function showList(heading, note, other) {
  $('robot-h').textContent = heading;
  $('list-h').textContent = L.pick;
  $('level').parentElement.hidden = !other;
  if (other) { $('model-a').textContent = L.open; $('model-a').href = '../robot/' + q({ id: other }); $('level').hidden = true; }
  if (note) { const p = document.createElement('p'); p.textContent = note; $('list').before(p); }
  try {
    const idx = await (await fetch(new URL('index.json', MODELS_DIR))).json();
    const metas = await Promise.all(idx.models.map((m) => loadMeta(m).then((r) => r.meta, () => null)));
    for (const m of metas) {
      if (!m || !m.page) continue;
      const li = document.createElement('li'), a = document.createElement('a');
      a.href = new URL('../..' + m.page, location.href).href.replace(/\?.*$/, '') + (m.tasks ? q({ id: m.id }) : (lang === 'en' ? '?lang=en' : ''));
      a.textContent = tr(m.name, lang);
      li.append(a); $('list-ul').append(li);
    }
  } catch (e) { /* the list is a convenience */ }
  $('list').hidden = false;
  $('loader').hidden = true;
  api.ready = true;
}

async function start() {
  if (!id) return showList(L.title);
  let meta;
  try { meta = (await loadMeta(id)).meta; } catch (e) {
    if (e.notFound || /bad model id/.test(e.message)) return showList(S.none);
    return fail(S.failed, e);
  }
  if (!meta.tasks) {
    if (meta.page && !meta.page.startsWith('/sim/tasks/')) { location.replace(new URL('../..' + meta.page, location.href).href + (lang === 'en' ? '?lang=en' : '')); return; }
    return showList(tr(meta.name, lang), L.noTasks, id);
  }
  if (!hasWebGL()) return fail(S.noWebGL, null, 'no_webgl');
  const t0 = performance.now();
  track('sim_load_start', { sim: 'tasks', robot: id });
  let parts;
  try {
    parts = await loadRobot(id, (f) => { $('prog').style.width = Math.round(f * 100) + '%'; },
      { reader: (m, url) => taskReader(fetchBytes, m, new URL(m.files[m.model], url)) });
  } catch (e) { return fail(S.failed, e); }
  meta = parts.meta;
  const name = tr(meta.name, lang);
  document.title = `${name} · ${L.title} | printedrobotics.cz`;
  $('robot-h').textContent = name;
  $('bar-t').textContent = `${name} · ${L.title}`;
  $('c').setAttribute('aria-label', `${S.model} ${name}`);
  $('model-a').href = '../robot/' + q({ id });
  const kit = $('kit'); kit.href = lang === 'en' ? `../../en/kit/${meta.id}/` : `../../sada/${meta.id}/`; kit.hidden = false;
  $('keys').textContent = meta.joints.length ? S.keys : S.keysCar;
  if (!meta.joints.length) { $('joints-d').hidden = true; $('b-home').hidden = true; }
  const src = $('source'); src.textContent = '';
  const a = document.createElement('a'); a.href = meta.source.cad; a.rel = 'noopener'; a.textContent = S.source;
  src.append(a, ` · ${meta.source.authors} · ${S.licence} ${meta.source.license}`);

  let controls, mission = null, rec, recOn = false, touched = false;
  const episodes = [];
  const sim = new RobotSim(parts, {
    canvas: $('c'),
    onFrame: (dt) => controls.tick(dt),
    afterStep: (dt) => step(dt),
    onContextLost: () => fail(S.failed, null, 'context_lost'),
    onContextRestored: () => { $('err').hidden = true; api.error = null; }
  });
  const { mj } = parts, m = sim.m, d = sim.d, J = sim.joints;
  const ws = workspace(mj, m, d, meta);
  rec = new Recorder({ mj, m, d, joints: J, drive: sim.drive }, meta);
  const panel = new JointPanel($('joints'), J, meta, lang);
  // driving: the camera sits behind the robot and turns with it; otherwise the view of meta.view
  const view = () => sim.view.setChase(controls.input.mode.kind === 'drive' ? meta.tasks.lerobot.base?.forward || [1, 0] : null);
  controls = new Controls(sim, {
    stage: $('c').parentElement, lang, panel, coach: !TEST || params.get('guide') === '1',
    onAction: (name) => {
      if (name === 'camera') sim.view.resetView();
      else if (name === 'restart') begin();
      else if (name === 'enter' && mission && mission.done) begin(seed + 1);
    },
    onMode: view
  });
  const { input } = controls;
  view();
  $('b-home').addEventListener('click', () => J.goHome());
  $('b-view').addEventListener('click', () => sim.view.resetView());

  /* ---------- markers (three.js, in MuJoCo coordinates inside view.world) ---------- */
  const T = sim.view.T, markers = new T.Group(); sim.view.world.add(markers);
  const matOn = new T.MeshStandardMaterial({ color: 0xE8461E, transparent: true, opacity: 0.55, roughness: 0.4, emissive: 0xE8461E, emissiveIntensity: 0.35 });
  const matNext = new T.MeshStandardMaterial({ color: 0xE8461E, transparent: true, opacity: 0.18, roughness: 0.6 });
  const matDone = new T.MeshStandardMaterial({ color: 0x2E8B57, transparent: true, opacity: 0.45, roughness: 0.6 });
  const tipMat = new T.MeshStandardMaterial({ color: 0x0E0E0E, roughness: 0.5 });
  // a tick over every target already reached: green against orange alone is hard to tell apart with red-green colour blindness
  const tickTex = new T.CanvasTexture(tickImage());
  const tickBall = new T.SpriteMaterial({ map: tickTex, depthTest: false, transparent: true });     // faces the camera, inside the ball
  const tickFlat = new T.MeshBasicMaterial({ map: tickTex, transparent: true });                    // lies on the floor, the robot stands on it
  let marks = [], ticks = [], tips = [];
  const guide = new Guide(sim);
  const eye = meta.tasks.aim && meta.tasks.aim.focus ? new Eyepiece($('c').parentElement, L.eye) : null;
  function buildMarkers() {
    markers.clear(); marks = []; ticks = []; tips = [];
    for (const t of mission.targets) {
      if (t.shape === 'none') continue;
      let geo;
      if (t.shape === 'ball') geo = new T.SphereGeometry(t.r, 24, 16);
      else if (t.shape === 'pad') { geo = new T.CylinderGeometry(t.r, t.r, 0.003, 40); geo.rotateX(Math.PI / 2); }
      else geo = new T.TorusGeometry(t.r, Math.max(0.012, t.r * 0.12), 10, 48);
      const mesh = new T.Mesh(geo, matNext); mesh.position.set(t.pos[0], t.pos[1], t.shape === 'ball' ? t.pos[2] : 0.002);
      markers.add(mesh); marks.push(mesh);
      const tick = t.shape === 'ball' ? new T.Sprite(tickBall) : new T.Mesh(new T.PlaneGeometry(1, 1), tickFlat);
      tick.position.copy(mesh.position); if (t.shape !== 'ball') { tick.position.z += 0.003; tick.rotation.z = -Math.PI / 2; }
      tick.renderOrder = 8; tick.visible = false;
      tick.scale.setScalar(Math.max(1.4 * t.r, 0.08 * sim.view.bounds.radius));
      markers.add(tick); ticks.push(tick);
    }
    if (mission.kind !== 'drive') for (let i = 0; i < mission.tipsNow().length; i++) { const s = new T.Mesh(new T.SphereGeometry(mission.kind === 'aim' ? 0.45 * mission.targets[0].r : 0.006, 12, 8), tipMat); markers.add(s); tips.push(s); }
    guide.reset(mission);
    paintMarkers(0);
  }
  function paintMarkers(time) {
    marks.forEach((mesh, i) => {
      mesh.material = i < mission.k ? matDone : i === mission.k ? matOn : matNext;
      ticks[i].visible = i < mission.k;
      const pulse = i === mission.k && !mission.done ? 1 + 0.08 * Math.sin(time * 5) : 1;
      if (mission.targets[i].shape === 'ball') mesh.scale.setScalar(pulse);
    });
    if (tips.length) mission.tipsNow().forEach((p, i) => tips[i].position.set(p[0], p[1], p[2]));
    guide.update(mission, time);
    if (eye) eye.update(mission, heading({ target: sim.view.controls.target, position: sim.view.camera.position }));
  }

  /* ---------- missions ---------- */
  const kinds = meta.tasks.missions;
  let kind = kinds.includes(params.get('mission')) ? params.get('mission') : kinds[0];
  let seed = Number.isInteger(+params.get('seed')) && params.get('seed') ? +params.get('seed') : (Date.now() % 100000) + 1;
  const tabs = kinds.map((k) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-o'; b.dataset.mission = k;
    b.textContent = missionText(k, meta)[lang]; b.addEventListener('click', () => { kind = k; begin(); });
    $('tabs').append(b); return b;
  });
  /** Millimetres left, for machines that work in them. */
  function togoFine() {
    const t = mission.targets[mission.k];
    if (meta.tasks.aim.point?.look) return ' · ' + valueText({ slide: false }, mission.aim.angle(t), lang);
    const { place, focus } = mission.aim.off(t), mm = (v) => valueText({ slide: true, lo: 0, hi: place === null || place > 0.02 ? 0.02 : 0.002 }, v, lang);
    return (place === null ? '' : ' · ' + mm(place)) + (focus === null ? '' : ` · ${L.focus} ${mm(Math.abs(focus))}`);
  }
  function hud() {
    const far = guide.distance, num = (v, n) => { const x = v.toFixed(n); return lang === 'en' ? x : x.replace('.', ','); };
    const togo = mission.done ? '' : mission.aim ? togoFine() : far == null ? '' : ' · ' + (mission.kind === 'drive' ? num(far, 1) + ' m' : Math.round(far * 100) + ' cm');
    const txt = mission.done ? L.time(mission.time) : `${L.goalN(mission.k, mission.total)}${togo} · ${L.time(mission.time)}`;
    if ($('hud-p').textContent !== txt) $('hud-p').textContent = txt;
  }
  /** Pixels of the 3D view under the mission text and the controls. */
  function covered() {
    const s = $('c').parentElement.getBoundingClientRect(), box = (q) => { const e = s.height && document.querySelector(q); return e ? e.getBoundingClientRect() : null; };
    const top = box('#hud'), low = box('.stage .ctl');
    return { top: top ? Math.max(0, top.bottom - s.top) : 0, right: 0, bottom: low ? Math.max(0, s.bottom - low.top) : 0, left: 0 };
  }
  function begin(nextSeed = seed) {
    seed = nextSeed;
    if (rec.recording) rec.stop(false);                 // a restarted round is not a demonstration
    sim.reset(); input.release(); input.pick(-1); touched = false;
    mission = new Mission({ mj, m, d, meta, ws }, kind, seed).start();
    const tip = kind === 'drive' ? null : mission.targets[0].tip;      // two arms: start with the one the first point belongs to
    input.setMode(input.modes.find((x) => x.kind === 'arm' && x.tip === tip) || modeFor(input.modes, kind));
    const t = mission.text, hand = input.mode.kind === 'hand' && t.handEn;
    $('goal').textContent = lang === 'en' ? hand ? t.handEn : t.goalEn : hand ? t.handCs : t.goalCs;
    $('win').hidden = true; $('hud').hidden = false;
    const seen = mission.targets.filter((t) => t.pos).flatMap((t) => [{ p: t.pos, r: t.r }, { p: [t.pos[0], t.pos[1], 0] }]), cube = kind === 'push' && mission.cubePos();
    if (cube) seen.push({ p: cube, r: 2 * mission.cube.h });
    sim.view.setScene(kind === 'drive' || !seen.length ? null : { points: seen, free: covered });
    sim.view.sync(); sim.view.resetView();
    buildMarkers();
    tabs.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mission === kind)));
    if (recOn) rec.start(mission);
    syncRec(); hud();
  }
  /** Two arms: the next target may be one that only the other arm reaches, so put that arm in the visitor's hands. */
  function rightArm() {
    const t = mission.targets[mission.k], arm = t && input.modes.find((x) => x.kind === 'arm' && x.tip === t.tip);
    if (arm && input.mode.kind === 'arm') input.setMode(arm);
  }
  /** The visitor's first move in a round: watching the page load is not playing. */
  function firstMove() {
    if (touched || !mission || mission.done) return;
    touched = true;
    track('mission_start', { mission: kind, robot: meta.id });
  }
  $('c').addEventListener('pointerdown', firstMove);
  $('joints').addEventListener('input', firstMove);
  function step(dt) {
    if (!mission) return;
    if (!touched && (input.held.size || input.stick.x || input.stick.y)) firstMove();
    rec.tick();
    if (mission.done) return;
    const r = mission.update(dt);
    if (r.event) { hit(); input.open(); rightArm(); }
    if (r.event === 'done') finish();
  }
  function hit() {
    const p = $('hud-p'); p.classList.remove('hit'); void p.offsetWidth; p.classList.add('hit');     // restart the flash
    $('hud-live').textContent = mission.done ? L.done : L.goalN(mission.k, mission.total);
    if (controls.touch && navigator.vibrate) navigator.vibrate(25);
  }
  function finish() {
    track('mission_win', { mission: kind, robot: meta.id, seconds: Math.round(mission.time), assisted: false });
    let saved = false;
    if (rec.recording) { const demo = rec.stop(true); if (demo) { episodes.push(demo); saved = true; } }
    $('win-h').textContent = L.done;
    $('win-p').textContent = L.time(mission.time) + (saved ? ' · ' + L.saved : '');
    $('win').hidden = false;
    syncRec(); syncData(); hud();
  }
  function syncRec() {
    const b = $('b-rec'); b.setAttribute('aria-pressed', String(recOn));
    $('b-rec-t').textContent = recOn ? L.recStop : L.rec;
    $('rec-dot').hidden = !rec.recording;
  }
  function syncData() {
    const n = episodes.length, ok = episodes.filter((e) => e.episodes[0].success).length;
    const secs = Math.round(episodes.reduce((s, e) => s + e.episodes[0].frames.length, 0) / 30);
    $('eps').textContent = n ? L.eps(n, ok, secs) : L.none;
    for (const b of ['b-zip', 'b-json', 'b-clear']) $(b).disabled = !n;
  }
  $('b-restart').addEventListener('click', () => begin());
  $('b-next').addEventListener('click', () => begin(seed + 1));
  $('b-rec').addEventListener('click', () => {
    recOn = !recOn;
    if (recOn) begin();                                 // every demonstration starts from the start pose
    else { if (rec.recording) { const demo = rec.stop(false); if (demo) episodes.push(demo); } syncRec(); syncData(); }
  });
  const exportZip = () => exportLeRobotZip(episodes, rec.spec);
  $('b-zip').addEventListener('click', async () => { const z = await exportZip(); downloadBytes(z.bytes, z.name); });
  $('b-json').addEventListener('click', () => downloadBytes(new TextEncoder().encode(JSON.stringify(episodes)), `${id}-sim-demos.json`, 'application/json'));
  $('b-clear').addEventListener('click', () => { episodes.length = 0; syncData(); });

  let clock = 0;
  const draw = () => {
    if (sim.disposed) return;
    clock += 1 / 60;
    panel.update(); controls.paint(); paintMarkers(clock); hud(); $('rec-dot').hidden = !rec.recording;
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);

  sim.paused = TEST;
  begin();
  $('tasks-ui').hidden = false;
  Object.assign(api, {
    sim, meta, joints: J, input, controls, guide, eye, ws, episodes,
    advance: (sec) => {                                  // like sim.advance, with the markers in place before the one drawing
      for (let t = 0; t < sec - 1e-9; t += 1 / 60) sim.tick(Math.min(1 / 60, sec - t));
      panel.update(); controls.paint(); paintMarkers(clock); hud(); sim.view.sync(); sim.view.render();
    },
    mission: (k, s) => { kind = k; begin(s ?? seed); },
    record: (on) => { if (on !== recOn) $('b-rec').click(); },
    targets: () => mission.targets.map((t) => ({ pos: t.pos, r: t.r, f: t.f ?? null, shape: t.shape, q: t.q || null, tip: t.tip })),
    missionNow: () => mission,
    exportZip: async () => { const z = await exportZip(); return { name: z.name, size: z.bytes.length, files: Object.keys(z.files), info: JSON.parse(z.files['meta/info.json']) }; },
    state: () => ({ id: meta.id, mode: input.mode.id, mission: mission.kind, seed, k: mission.k, total: mission.total, done: mission.done, recording: rec.recording,
      episodes: episodes.length, cube: mission.cubePos(), tips: mission.tipsNow(), resets: sim.resets, time: d.time })
  });
  $('loader').hidden = true;
  api.ready = true;
  track('sim_loaded', { sim: 'tasks', robot: meta.id, ms: Math.round(performance.now() - t0) });
}

start().catch((e) => fail(S.failed, e));
