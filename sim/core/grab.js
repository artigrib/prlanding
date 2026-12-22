// sim/core — take the robot by hand: press on any part and pull. A part of the gripper carries the whole arm along
// (inverse kinematics), any other part turns its own joint under the pointer; a tap on the jaws opens or closes them.
// Empty space and parts without a joint stay with the camera (OrbitControls). Mouse, pen and touch.

import { ancestors } from './ik.js';
import { share } from './axes.js';
import { valueText } from './joints.js';

const TAP = 6;             // px a press may wander and still be a tap
const HOVER_MS = 60;
const PULL = 120;          // px: pulling an axis through its whole range takes at least this much, however short it looks

export class Grab {
  /** opts: { input, label(i) -> joint name, onHint({ x, y, text } | null) } */
  constructor(sim, { input, label, onHint, lang }) {
    Object.assign(this, { sim, input, label, onHint, lang });
    const T = this.T = sim.view.T, cv = this.cv = sim.view.renderer.domElement;
    this.ray = new T.Raycaster(); this.hot = null; this.drag = null; this.last = 0;
    this.meshes = sim.view.geoms.map(([g, mesh]) => { mesh.userData.geom = g; return mesh; });
    this.glow = new Map();
    // window capture: before OrbitControls' own listener on the canvas
    this.on = [['pointerdown', (e) => this.down(e)], ['pointermove', (e) => this.move(e)], ['pointerup', (e) => this.up(e)], ['pointercancel', (e) => this.up(e, true)]];
    for (const [n, f] of this.on) window.addEventListener(n, f, { capture: true });
    cv.addEventListener('pointerleave', () => { if (!this.drag) this.heat(null); });
  }
  dispose() { for (const [n, f] of this.on) window.removeEventListener(n, f, { capture: true }); }

  ndc(e) { const r = this.cv.getBoundingClientRect(); return new this.T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); }
  aim(e) { this.ray.setFromCamera(this.ndc(e), this.sim.view.camera); }
  toMj(v) { return [v.x, -v.z, v.y]; }
  toPx(p) {
    const r = this.cv.getBoundingClientRect(), v = new this.T.Vector3(p[0], p[2], -p[1]).project(this.sim.view.camera);
    return [(v.x + 1) / 2 * r.width, (1 - v.y) / 2 * r.height];
  }

  /** What is under the pointer: { body, p (MuJoCo), kind: 'tip' | 'joint', joint, mode } or null. */
  hit(e) {
    this.aim(e);
    const h = this.ray.intersectObjects(this.meshes, false)[0]; if (!h) return null;
    const { m, joints: J } = this.sim, body = m.geom_bodyid[h.object.userData.geom], up = ancestors(m, body);
    if (this.sim.drive && this.sim.meta.gait && this.sim.drive.idle === 0) return null;     // walking: the gait has the legs
    const axes = this.input.mode.axes;
    if (axes) {                                             // a machine: every axis that moves this part answers the pull
      const on = axes.movers(body); if (!on.length) return null;
      return { body, p: this.toMj(h.point), kind: 'axes', on, joint: on[on.length - 1] };
    }
    let joint = -1;
    for (const b of up) { for (let i = J.count - 1; i >= 0; i--) if (m.jnt_bodyid[J.list[i].jid] === b) { joint = i; break; } if (joint >= 0) break; }
    if (joint < 0) return null;
    const p = this.toMj(h.point);
    for (const mode of this.input.modes) {
      if (mode.kind !== 'arm') continue;
      const c = mode.ik.chain, wrist = c[Math.max(0, c.length - 2)].body;                    // from the last two wrist joints on
      if (up.includes(wrist)) return { body, p, kind: 'tip', joint, mode, jaw: up.includes(c[c.length - 1].body) };
    }
    return { body, p, kind: 'joint', joint };
  }

  /** Light up the part that would move (orange tint). */
  heat(h) {
    const { m } = this.sim, key = h ? (h.kind === 'tip' ? 'tip' + h.mode.id : h.kind === 'axes' ? 'x' + h.on : 'j' + h.joint) : null;
    if (key === this.hot) return;
    this.hot = key;
    this.cv.style.cursor = h ? 'grab' : '';
    for (const mesh of this.meshes) if (mesh.userData.cold) { mesh.material = mesh.userData.cold; mesh.userData.cold = null; }
    if (!h) return;
    const root = h.kind === 'tip' ? h.mode.ik.chain[Math.max(0, h.mode.ik.chain.length - 2)].body : m.jnt_bodyid[this.sim.joints.list[h.joint].jid];
    const own = (b) => (h.kind === 'axes' ? String(this.input.mode.axes.movers(b)) === String(h.on) : h.kind === 'tip' ? ancestors(m, b).includes(root) : this.jointOf(b) === h.joint);
    for (const mesh of this.meshes) {
      if (!own(m.geom_bodyid[mesh.userData.geom])) continue;
      const cold = mesh.material;
      if (!this.glow.has(cold)) { const g = cold.clone(); g.emissive.set(0xE8461E); g.emissiveIntensity = 0.28; this.glow.set(cold, g); }
      mesh.userData.cold = cold; mesh.material = this.glow.get(cold);
    }
  }
  jointOf(b) { const { m, joints: J } = this.sim; for (const x of ancestors(m, b)) for (let i = J.count - 1; i >= 0; i--) if (m.jnt_bodyid[J.list[i].jid] === x) return i; return -1; }

  down(e) {
    if (e.target !== this.cv || e.button > 0) return;
    if (this.drag) { this.finish(); return; }                 // a second finger: the camera takes over
    if (!e.isPrimary) return;
    const h = this.hit(e); if (!h) { this.heat(null); return; }
    e.stopImmediatePropagation(); e.preventDefault();
    try { this.cv.setPointerCapture(e.pointerId); } catch (err) { /* synthetic event */ }
    this.sim.joints.playing = false;
    this.heat(h); this.cv.style.cursor = 'grabbing';
    const d = this.drag = { ...h, id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: false };
    d.local = this.toLocal(h.body, h.p);
    if (h.kind === 'tip') {
      this.input.setMode(h.mode);
      const n = new this.T.Vector3(); this.sim.view.camera.getWorldDirection(n);
      d.plane = new this.T.Plane().setFromNormalAndCoplanarPoint(n, new this.T.Vector3(h.p[0], h.p[2], -h.p[1]));
    }
    d.at = this.sim.view.renderer.domElement.getBoundingClientRect();
  }

  toLocal(b, p) {
    const { d } = this.sim, R = d.xmat.subarray(9 * b, 9 * b + 9), o = d.xpos.subarray(3 * b, 3 * b + 3), v = [p[0] - o[0], p[1] - o[1], p[2] - o[2]];
    return [0, 1, 2].map((c) => R[c] * v[0] + R[3 + c] * v[1] + R[6 + c] * v[2]);
  }
  toWorld(b, q) {
    const { d } = this.sim, R = d.xmat.subarray(9 * b, 9 * b + 9), o = d.xpos.subarray(3 * b, 3 * b + 3);
    return [0, 1, 2].map((r) => o[r] + R[3 * r] * q[0] + R[3 * r + 1] * q[1] + R[3 * r + 2] * q[2]);
  }

  move(e) {
    const d = this.drag;
    if (!d) {
      if (e.pointerType !== 'mouse' || e.buttons || e.target !== this.cv) return;
      const now = performance.now(); if (now - this.last < HOVER_MS) return; this.last = now;
      this.heat(this.hit(e)); return;
    }
    if (e.pointerId !== d.id) return;
    e.stopImmediatePropagation();
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < TAP) return;
      d.moved = true;
      if (d.kind === 'tip') {
        // a gripper held up by the table is not where its servos were sent: pull from where it is, or the first
        // centimetres of the pull are lost. A few millimetres of sag stay as they are.
        const ik = d.mode.ik, goal = ik.begin().slice(), now = this.toWorld(ik.tip.b, ik.tip.pos);
        d.start = Math.hypot(...goal.map((v, k) => v - now[k])) > 0.01 ? now : goal;
      }
      if (d.kind !== 'axes') { d.x = e.clientX; d.y = e.clientY; }     // a machine part stays under the pointer from the first pixel
    }
    if (d.kind === 'tip') {
      this.aim(e); const q = this.ray.ray.intersectPlane(d.plane, new this.T.Vector3());
      if (q) { const w = this.toMj(q); d.want = d.start.map((v, k) => v + w[k] - d.p[k]); }
      this.input.used.add('drag');
      this.onHint && this.onHint(null);
      return;
    }
    if (d.kind === 'axes') { this.pullAxes(d, e); return; }
    // a joint: how far the grabbed point travels on the screen per radian (or metre) of the joint
    const { joints: J, d: data } = this.sim, j = J.list[d.joint], p = this.toWorld(d.body, d.local);
    const ax = data.xaxis.subarray(3 * j.jid, 3 * j.jid + 3), an = data.xanchor.subarray(3 * j.jid, 3 * j.jid + 3);
    const r = [p[0] - an[0], p[1] - an[1], p[2] - an[2]];
    const v = j.slide ? Array.from(ax) : [ax[1] * r[2] - ax[2] * r[1], ax[2] * r[0] - ax[0] * r[2], ax[0] * r[1] - ax[1] * r[0]];
    const eps = 0.01, a = this.toPx(p), b = this.toPx([p[0] + eps * v[0], p[1] + eps * v[1], p[2] + eps * v[2]]);
    const gx = (b[0] - a[0]) / eps, gy = (b[1] - a[1]) / eps, g2 = gx * gx + gy * gy, dx = e.clientX - d.x, dy = e.clientY - d.y;
    // seen almost end-on the point barely moves: then a sideways pull turns the joint at a steady rate
    const min = j.slide ? 1 : 45 ** 2;
    J.byHand(d.joint); J.nudge(d.joint, g2 > min ? (dx * gx + dy * gy) / g2 : dx / 160 * (j.slide ? 0.05 : 1));
    d.x = e.clientX; d.y = e.clientY;
    this.input.used.add('drag');
    const val = J.target(d.joint), text = this.label(d.joint) + ' ' + valueText(j, val, this.lang);
    this.onHint && this.onHint({ x: e.clientX - d.at.left, y: e.clientY - d.at.top, text });
  }

  /** The grabbed point follows the pointer on every axis that moves it. */
  pullAxes(d, e) {
    const J = this.sim.joints, axes = this.input.mode.axes, p = this.toWorld(d.body, d.local), a = this.toPx(p), eps = 1e-3;
    const cols = d.on.map((i) => {
      const t = axes.travel(i, d.body, d.local), n = Math.hypot(...t), b = this.toPx(p.map((v, k) => v + eps * t[k] / n));
      if (n < 1e-7) return [PULL, 0];
      const c = [(b[0] - a[0]) * n / eps, (b[1] - a[1]) * n / eps], px = Math.hypot(...c);     // px over the whole range
      if (px > PULL) return c;
      return px > 1 ? c.map((v) => v * PULL / px) : [PULL, 0];       // seen end-on: a sideways pull moves it
    });
    const s = share(cols, [e.clientX - d.x, e.clientY - d.y], PULL / 10);
    d.on.forEach((i, k) => axes.by(i, s[k]));
    d.x = e.clientX; d.y = e.clientY;
    this.input.used.add('drag');
    const text = d.on.map((i) => this.label(i) + ' ' + valueText(J.list[i], J.target(i), this.lang)).join(' · ');
    this.onHint && this.onHint({ x: e.clientX - d.at.left, y: e.clientY - d.at.top, text });
  }

  /** Every frame while the gripper is pulled: the arm follows at a speed a servo can keep. */
  tick(dt) {
    const d = this.drag; if (!d || d.kind !== 'tip' || !d.want) return;
    const ik = d.mode.ik, g = ik.goal || ik.begin(), v = d.want.map((x, k) => x - g[k]), n = Math.hypot(...v), max = 1.6 * ik.length * dt;
    if (n > 1e-5) ik.moveBy(v.map((x) => x * Math.min(1, max / n)));
  }

  up(e) {
    const d = this.drag; if (!d || e.pointerId !== d.id) return;
    e.stopImmediatePropagation();
    if (!d.moved && e.type === 'pointerup') {
      if (d.kind === 'tip' && d.jaw && this.input.hasGrip) this.input.grip();
      else if (d.kind !== 'tip') { this.input.pick(d.joint); this.input.act('pick'); }
    }
    this.finish();
  }
  finish() {
    const d = this.drag; this.drag = null;
    if (d && d.kind === 'tip') d.mode.ik.end();
    this.heat(null); this.onHint && this.onHint(null);
  }
}
