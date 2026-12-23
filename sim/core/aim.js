// sim/core — the "aim" mission of machines without physics (microscopes, a pump, a head that looks around): bring a
// point of the machine to a place, or a value to its focus, and hold it there. No DOM, no three.js: runs in node tests.
//
// meta.tasks.aim = {                                                     docs/pipeline/sim-tasks.md
//   name, goal: { cs, en }, task                 tab, goal and the English LeRobot task string
//   point: { body, pos: [x, y, z], near, look }  this point has to come within near (m) of each target; look: it floats
//                                                in front of a face, what is left is an angle
//   focus: { joints: { joint: weight }, near }   and / or the weighted sum of these slides within near (m) of the target's
// }                                              (a microscope is in focus by the distance of two parts, whichever moves)
// A target is a pose of the panel joints, so it can always be reached.

import { selfDepth, followersOf, applyFollowers } from './joints.js';

export const HOLD = 0.4;           // s on target before it counts
const SAMPLES = 400;
const MARGIN = 0.85;               // share of every joint's range that targets use

export class Aim {
  constructor(mj, m, d, meta) {
    Object.assign(this, { mj, m, d, aim: meta.tasks.aim });
    const O = mj.mjtObj, jid = (n) => mj.mj_name2id(m, O.mjOBJ_JOINT.value, n);
    this.joints = meta.joints.map((j) => { const i = jid(j.name); return { name: j.name, i, q: m.jnt_qposadr[i], lo: m.jnt_range[2 * i], hi: m.jnt_range[2 * i + 1] }; });
    this.body = this.aim.point ? mj.mj_name2id(m, O.mjOBJ_BODY.value, this.aim.point.body) : -1;
    this.lens = this.aim.focus ? Object.entries(this.aim.focus.joints).map(([n, w]) => ({ w, q: m.jnt_qposadr[jid(n)] })) : null;
    this.focusSpan = this.lens ? Object.entries(this.aim.focus.joints).reduce((s, [n, w]) => { const j = this.joints.find((x) => x.name === n); return s + Math.abs(w) * (j.hi - j.lo); }, 0) : 0;
    this.follow = followersOf(mj, m);
  }

  /** What the mission looks at in data d: { p: place of the point | null, f: focus value | null }. */
  now(d = this.d) {
    let p = null;
    if (this.body >= 0) {
      const R = d.xmat, o = d.xpos, b = this.body, q = this.aim.point.pos;
      p = [0, 1, 2].map((r) => o[3 * b + r] + R[9 * b + 3 * r] * q[0] + R[9 * b + 3 * r + 1] * q[1] + R[9 * b + 3 * r + 2] * q[2]);
    }
    return { p, f: this.lens ? this.lens.reduce((s, x) => s + x.w * d.qpos[x.q], 0) : null };
  }

  /** Angle (rad) between where the machine looks and target t, seen from the body that turns. */
  angle(t) {
    const o = this.d.xpos.subarray(3 * this.body, 3 * this.body + 3), p = this.now().p, u = p.map((v, k) => v - o[k]), v = t.pos.map((x, k) => x - o[k]);
    return Math.acos(Math.min(1, u.reduce((s, x, k) => s + x * v[k], 0) / (Math.hypot(...u) * Math.hypot(...v))));
  }

  /** How far the machine is from target t: { place, focus } in m (null where the mission does not ask), on: inside both. */
  off(t, at = this.now()) {
    const place = at.p ? Math.hypot(...at.p.map((v, k) => v - t.pos[k])) : null, focus = at.f === null ? null : at.f - t.f;
    return { place, focus, on: (place === null || place <= this.aim.point.near) && (focus === null || Math.abs(focus) <= this.aim.focus.near) };
  }

  /** Poses the machine can take, no link inside another: { points: [{ p, f, q: [[joint id, value]] }], home, reach }. */
  samples(r) {
    const { mj, m, d } = this, s = new mj.MjData(m), points = [];
    try {
      s.qpos.set(d.qpos); mj.mj_kinematics(m, s);
      const home = this.now(s);
      for (let k = 0; k < SAMPLES; k++) {
        const q = this.joints.map((j) => [j.i, (j.lo + j.hi) / 2 + (r() - 0.5) * MARGIN * (j.hi - j.lo)]);
        this.pose(s, q); mj.mj_forward(m, s);
        if (selfDepth(m, s) > 0.0005) continue;
        points.push({ ...this.now(s), q });
      }
      const span = (k) => { const v = points.map((x) => x.p[k]); return Math.max(...v) - Math.min(...v); };
      return { points, home, reach: this.body >= 0 && points.length ? Math.hypot(span(0), span(1), span(2)) / 2 : 0 };
    } finally { s.delete(); }
  }
  pose(s, q) {
    s.qpos.set(this.d.qpos);
    for (const [j, v] of q) s.qpos[this.m.jnt_qposadr[j]] = v;
    applyFollowers(this.follow, s, this.d.eq_active);
  }

  /** True when all joints can go straight from pose a (null: where they are) to pose b without links meeting. */
  clear(a, b) {
    const { mj, m, d } = this, s = new mj.MjData(m);
    try {
      const from = a ? new Map(a) : new Map(b.map(([j]) => [j, d.qpos[m.jnt_qposadr[j]]]));
      for (let k = 1; k <= 8; k++) {
        this.pose(s, b.map(([j, v]) => [j, from.get(j) + (v - from.get(j)) * k / 8])); mj.mj_forward(m, s);
        if (selfDepth(m, s) > 0.0005) return false;
      }
      return true;
    } finally { s.delete(); }
  }

  /** Three targets, each far enough from the one before (and from the start) to need a real move. */
  targets(ws, r) {
    const out = [], far = (a, b) => {
      const place = a.p ? Math.hypot(...a.p.map((v, k) => v - b.p[k])) / (2 * ws.reach) : 1, focus = a.f === null ? 1 : Math.abs(a.f - b.f) / this.focusSpan;
      return Math.min(place, focus);
    };
    for (let tries = 0; out.length < 3 && tries < 600; tries++) {
      const t = ws.points[Math.floor(r() * ws.points.length)], prev = out[out.length - 1] || ws.home, need = tries < 300 ? 0.25 : 0.12;
      if (far(prev, t) < need || out.some((x) => x.p && Math.hypot(...x.p.map((v, k) => v - t.p[k])) < 0.4 * need * ws.reach)) continue;
      if (this.clear(prev.q || null, t.q)) out.push(t);
    }
    const mark = this.body >= 0 ? Math.max(this.aim.point.near, Math.min(0.005, 0.15 * ws.reach)) : 0;
    return out.map((t) => ({ pos: t.p, f: t.f, q: t.q, r: mark, shape: t.p ? 'ball' : 'none' }));
  }
}
