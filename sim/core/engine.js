// sim/core — RobotSim: one model of sim/models/ in a canvas. Load (MuJoCo + files + three.js), draw, step, input.
// Pages build their own DOM around it; /sim/robot/ is the generic page. See docs/pipeline/sim-models.md.

import { validateMeta } from './meta.js';
import { loadMujoco, mountModel, metaUrl, resetPose, fetchBytes } from './mujoco.js';
import { Joints } from './joints.js';
import { Viewer } from './render.js';
import { Drive } from './drive.js';
import { walker } from './policy.js';
import { loadVisual } from './visual.js';
export { hasWebGL } from './webgl.js';


/** Fetch and check meta.json of a model id. Throws with the contract errors. */
export async function loadMeta(id) {
  const url = metaUrl(id);
  const r = await fetch(url);
  if (!r.ok) { const e = new Error('model not found: ' + id); e.notFound = r.status === 404; throw e; }
  const meta = await r.json();
  const errs = validateMeta(meta, id);
  if (errs.length) throw new Error('meta.json of ' + id + ': ' + errs.join('; '));
  return { meta, url };
}

/**
 * Load everything for one model. onProgress(0..1): wasm ~70 %, model files ~25 %.
 * opts.reader(meta, metaUrl) -> read: serve changed model files (the task page adds its cube, sim/core/tasks.js).
 * Returns the ingredients for new RobotSim().
 */
export async function loadRobot(id, onProgress = () => {}, opts = {}) {
  const prog = { wasm: 0, files: 0 };
  const paint = () => onProgress(Math.min(1, 0.05 + prog.wasm * 0.7 + prog.files * 0.25));
  const metaP = loadMeta(id);
  // the detailed meshes load beside MuJoCo; without them (old browser, lost file) the physics meshes are drawn
  const visualP = metaP.then(({ meta, url }) => (meta.render && meta.render.visual ? loadVisual(new URL(meta.render.visual, url).href) : null))
    .catch((e) => { console.warn('visual meshes not loaded:', e); return null; });
  const [{ meta, url }, THREE, OC, mj] = await Promise.all([
    metaP,
    import('three'),
    import('three/addons/controls/OrbitControls.js'),
    loadMujoco({ onProgress: (f) => { prog.wasm = f; paint(); } })
  ]);
  const { model, data, net } = await mountModel(mj, meta, url, { read: opts.reader ? opts.reader(meta, url) : fetchBytes, onProgress: (f) => { prog.files = f; paint(); } });
  const visual = await visualP;
  onProgress(1);
  return { THREE, OrbitControls: OC.OrbitControls, mj, model, data, meta, visual, net };
}

export class RobotSim {
  /** parts: loadRobot() result. opts: { canvas, onFrame(dt) (before the step), afterStep(dt), onContextLost, onContextRestored, onInteract } */
  constructor({ THREE, OrbitControls, mj, model, data, meta, visual, net }, opts) {
    Object.assign(this, { mj, m: model, d: data, meta, opts });
    this.joints = new Joints(mj, model, data, meta);
    // wheels (meta.drive) or legs (meta.gait): both take fwd / turn / strafe commands
    this.drive = !this.joints.physics ? null : meta.gait ? walker(this.joints, meta, net) : meta.drive ? new Drive(mj, model, data, meta.drive) : null;
    this.view = new Viewer({ T: THREE, OrbitControls, canvas: opts.canvas, mj, model, data, meta, visual,
      onInteract: opts.onInteract, onContextLost: opts.onContextLost, onContextRestored: opts.onContextRestored });
    this.resets = 0;
    this.last = performance.now();
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  reset() {
    resetPose(this.mj, this.m, this.d, this.meta);
    this.joints.resetTargets();
    if (this.drive) { if (this.drive.rest) this.drive.rest(); else this.drive.apply(); }
    this.view.sync();
  }

  /** Advance dt seconds: input hooks, joints/physics, NaN guard. No drawing. */
  tick(dt) {
    this.opts.onFrame && this.opts.onFrame(dt);
    if (this.drive && this.drive.tick) this.drive.tick(dt);
    this.joints.step(dt);
    if (this.joints.unstable()) { this.resets++; this.reset(); }
    this.opts.afterStep && this.opts.afterStep(dt);
  }

  loop(now) {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    let dt = (now - this.last) / 1000; this.last = now;
    if (!(dt > 0)) dt = 0; if (dt > 1 / 20) dt = 1 / 20;    // tab switch / slow frame: don't spiral
    if (this.paused || this.view.lost) return;             // tests drive time themselves (advance)
    this.tick(dt);
    this.view.sync();
    this.view.render();
  }

  /** Test hook: advance simulated time synchronously in small slices, then draw once. */
  advance(sec, slice = 1 / 60) {
    for (let t = 0; t < sec - 1e-9; t += slice) this.tick(Math.min(slice, sec - t));
    this.view.sync();
    this.view.render();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.view.dispose();
    this.joints.dispose();
    try { this.d.delete(); this.m.delete(); } catch (e) { /* already freed */ }
  }
}
