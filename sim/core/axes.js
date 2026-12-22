// sim/core — machines with one to three axes (microscopes, a pump, a head): which keys move what, worked out from the
// joints, and how far any point of the machine travels per joint. Gears and links tied to a joint by an MJCF equality
// count as moved by it. No DOM, no three.js: runs in node tests. docs/pipeline/sim-controls.md.

import { ancestors } from './ik.js';

const TIME = 2.5;          // s: a held key takes an axis through its whole range
const REST = 1e-7;         // m: less than this per full range is no motion

const dot = (a, b) => a.reduce((s, x, k) => s + x * b[k], 0);

/** Smallest share of each joint's range that moves a point by w = [x, y]: damped least squares, cols: travel per full range. */
export function share(cols, w, damp) {
  const A = [0, 1].map((r) => [0, 1].map((c) => cols.reduce((s, v) => s + v[r] * v[c], 0) + (r === c ? damp * damp : 0)));
  const D = A[0][0] * A[1][1] - A[0][1] * A[1][0]; if (!(D > 0)) return cols.map(() => 0);
  const y = [(w[0] * A[1][1] - w[1] * A[0][1]) / D, (w[1] * A[0][0] - w[0] * A[1][0]) / D];
  return cols.map((v) => dot(v, y));
}

export class Axes {
  constructor(mj, m, d, joints, meta) {
    Object.assign(this, { mj, m, d, J: joints });
    this.s = new mj.MjData(m);
    const tip = meta.tip;
    this.tip = tip ? { b: mj.mj_name2id(m, mj.mjtObj.mjOBJ_BODY.value, tip.body), pos: tip.pos, label: tip.label } : null;
    this.pose();
    /** joint of each key pair: x = A/D, y = W/S, z = Q/E; -1 none. With meta.tip A, D, W and S move that point instead. */
    this.slot = { x: -1, y: -1, z: -1 };
    /** horizontal slides go the way the key says as seen from the camera, whatever side it looks from */
    this.flat = joints.list.map((j) => j.slide && Math.abs(this.s.xaxis[3 * j.jid + 2]) < 0.7);
    this.sign = joints.list.map(() => 1);
    this.plane = this.tip ? joints.list.map((j, i) => i).filter((i) => this.moves(i, this.tip.b, this.tip.pos) && !this.upright(i)) : [];
    if (this.plane.length !== 2) this.plane = [];
    joints.list.forEach((j, i) => {
      if (this.plane.includes(i)) return;
      const up = Math.abs(this.s.xaxis[3 * j.jid + 2]) >= 0.7;
      // a lift: Q/E, the next one W/S; a turntable or a sledge: A/D; a tilting part: W/S
      const wish = j.slide ? (up ? 'zyx' : 'xyz') : up ? 'xyz' : 'yzx';
      const k = [...wish].find((c) => this.slot[c] < 0 && !(this.plane.length && c !== 'z'));
      if (k) this.slot[k] = i;
    });
  }
  dispose() { this.s.delete(); }

  upright(i) { const j = this.J.list[i]; return j.slide && Math.abs(this.s.xaxis[3 * j.jid + 2]) >= 0.7; }
  /** Scratch copy of the robot at the joint targets, joint i moved by dq. */
  pose(i = -1, dq = 0) {
    const { mj, m, d, s, J } = this;
    s.qpos.set(d.qpos);
    J.list.forEach((j, k) => { s.qpos[j.qadr] = (J.stuck.has(k) ? J.q(k) : J.target(k)) + (k === i ? dq : 0); });
    J.applyFollowers(s);
    mj.mj_kinematics(m, s);
  }
  at(b, p) { const R = this.s.xmat, o = this.s.xpos; return [0, 1, 2].map((r) => o[3 * b + r] + R[9 * b + 3 * r] * p[0] + R[9 * b + 3 * r + 1] * p[1] + R[9 * b + 3 * r + 2] * p[2]); }
  /** Travel of point p of body b over the whole range of joint i, at the speed it has here (m, MuJoCo axes). */
  travel(i, b, p) {
    const j = this.J.list[i], h = (j.hi - j.lo) * 1e-5;
    this.pose(i, h); const q = this.at(b, p);
    this.pose(i, -h); const o = this.at(b, p);
    return q.map((v, k) => (v - o[k]) / 2e-5);
  }
  moves(i, b, p) { return Math.hypot(...this.travel(i, b, p)) > REST; }

  /** Joints that move body b: its own, its parents', and the ones its gear or link follows. */
  movers(b) {
    const { m, J } = this, up = ancestors(m, b), own = new Set(up.flatMap((x) => Array.from({ length: m.body_jntnum[x] }, (_, k) => m.jnt_qposadr[m.body_jntadr[x] + k])));
    for (let k = 0; k < 2; k++) for (const f of J.follow) if (own.has(f.q1) && f.q2 >= 0) own.add(f.q2);
    return J.list.map((j, i) => i).filter((i) => own.has(J.list[i].qadr));
  }

  /** Move joint i by a share of its range. */
  by(i, part) { const j = this.J.list[i]; this.J.playing = false; this.J.nudge(i, part * (j.hi - j.lo)); }

  /** Held keys for dt seconds. a: { x, y, z } in [-1, 1]; h: camera heading (scheme.js). True when something was asked for. */
  keys(a, h, dt) {
    let used = false;
    if (this.plane.length && (a.x || a.y)) { this.glide([h.f[0] * a.y + h.r[0] * a.x, h.f[1] * a.y + h.r[1] * a.x], dt); used = true; }
    for (const [k, i] of Object.entries(this.slot)) {
      if (i < 0 || !a[k]) continue;
      if (this.flat[i] && k !== 'z') {
        const x = this.s.xaxis, c = dot(k === 'x' ? h.r : h.f, [x[3 * this.J.list[i].jid], x[3 * this.J.list[i].jid + 1]]);
        if (Math.abs(c) > 0.15) this.sign[i] = Math.sign(c);           // seen end-on: keep the direction it had
      }
      this.by(i, this.sign[i] * a[k] / TIME * dt); used = true;
    }
    return used;
  }
  /** Move the tip over the table towards dir. A joint at its stop lets the other one slide along. */
  glide(dir, dt) {
    const { J } = this, cols = this.plane.map((i) => this.travel(i, this.tip.b, this.tip.pos).slice(0, 2));
    const v = Math.min(...cols.map((c) => Math.hypot(...c))) / TIME * dt, w = dir.map((x) => x * v / Math.max(1, Math.hypot(...dir)));
    let on = [0, 1];
    for (let k = 0; k < 2; k++) {
      const s = share(on.map((c) => cols[c]), w, 0.05 * Math.hypot(...cols[0]));
      const free = on.filter((c, n) => { const i = this.plane[c], j = J.list[i], t = J.target(i); return !(s[n] > 0 ? t >= j.hi : t <= j.lo); });
      if (free.length === on.length) { on.forEach((c, n) => this.by(this.plane[c], s[n])); return; }
      on = free; if (!on.length) return;
    }
  }
}
