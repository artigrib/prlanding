// sim/core — move an arm by its tip: inverse kinematics on the panel joints between the base and a gripper point
// (meta.tasks.tips). Damped least squares on MuJoCo's own kinematics (a scratch MjData), so every model works
// without per-robot formulas. The wrist keeps its pitch as far as the reach allows. No DOM: runs in node tests.

import { tipPos } from './tasks.js';

const PITCH = 0.12;        // weight of "keep the gripper's pitch" against the position (m per rad, scaled by the arm)
const DAMP = 0.02;         // damping, scaled by the arm's length
const MAX_DQ = 0.15;       // rad (or 15 % of that in m for slides) per iteration

/** Bodies from b up to the world. */
export function ancestors(m, b) { const out = []; for (let x = b; x > 0; x = m.body_parentid[x]) out.push(x); return out; }

/** Solve A x = b (small, symmetric positive definite) in place. */
function solve(A, b) {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
    for (let r = i + 1; r < n; r++) {
      const f = A[r][i] / A[i][i]; if (!f) continue;
      for (let c = i; c < n; c++) A[r][c] -= f * A[i][c];
      b[r] -= f * b[i];
    }
  }
  for (let i = n - 1; i >= 0; i--) { for (let c = i + 1; c < n; c++) b[i] -= A[i][c] * b[c]; b[i] /= A[i][i]; }
  return b;
}

export class ArmIK {
  /** joints: Joints; tip: { body, pos } of meta.tasks.tips. */
  constructor(mj, m, d, joints, tip) {
    Object.assign(this, { mj, m, d, J: joints });
    this.s = new mj.MjData(m);
    this.tip = { ...tip, b: mj.mj_name2id(m, mj.mjtObj.mjOBJ_BODY.value, tip.body) };
    const up = ancestors(m, this.tip.b);
    /** panel joints that carry the tip, base first */
    this.chain = joints.list.map((j, i) => ({ i, jid: j.jid, body: m.jnt_bodyid[j.jid], at: up.indexOf(m.jnt_bodyid[j.jid]) }))
      .filter((c) => c.at >= 0 && !joints.list[c.i].grip).sort((a, b) => b.at - a.at);
    // the gripper joint of this arm: the one whose body hangs deepest on the tip's chain
    const depth = (j) => { const a = ancestors(m, m.jnt_bodyid[j.jid]); const k = up.findIndex((b) => a.includes(b)); return k < 0 ? -1 : up.length - k; };
    let best = 0; this.grip = -1;
    joints.list.forEach((j, i) => { if (j.grip && depth(j) > best) { best = depth(j); this.grip = i; } });
    this.roll = this.chain.length > 3 ? this.chain[this.chain.length - 1].i : -1;
    this.fk();
    const a = this.chain.length ? this.anchor(this.chain[0].jid) : [0, 0, 0];
    let L = 0, p = a;
    for (const c of this.chain.slice(1)) { const q = this.anchor(c.jid); L += Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); p = q; }
    const t = this.tipAt(); this.length = L + Math.hypot(t[0] - p[0], t[1] - p[1], t[2] - p[2]);
    this.goal = null;
  }
  dispose() { this.s.delete(); }

  anchor(jid) { return Array.from(this.s.xanchor.subarray(3 * jid, 3 * jid + 3)); }
  tipAt() { return tipPos(this.mj, this.m, this.s, this.tip); }

  /** Kinematics of the commanded pose (targets, not where the servos are now) on the scratch data. */
  fk() {
    this.s.qpos.set(this.d.qpos);
    for (const c of this.chain) this.s.qpos[this.m.jnt_qposadr[c.jid]] = this.J.target(c.i);
    this.mj.mj_kinematics(this.m, this.s);
    return this.tipAt();
  }
  /** Direction from the last wrist joint to the tip. */
  approach() {
    const t = this.tipAt(), k = Math.max(0, this.chain.length - 2), a = this.anchor(this.chain[k].jid);
    const v = [t[0] - a[0], t[1] - a[1], t[2] - a[2]], n = Math.hypot(...v) || 1;
    return v.map((x) => x / n);
  }

  /** Start a motion: the goal is where the tip is commanded to be. */
  begin() { this.goal = this.fk(); this.pitch = this.approach()[2]; return this.goal; }
  end() { this.goal = null; }

  /** Move the goal by d (world, m) and follow it. */
  moveBy(d) {
    if (!this.goal) this.begin();
    return this.moveTo(this.goal.map((v, k) => v + d[k]));
  }

  /** Follow a goal (world, m). Returns the distance left. The goal never runs further than 2 cm ahead of the arm. */
  moveTo(p, lead = 0.02) {
    if (!this.goal) this.begin();
    this.goal = [p[0], p[1], Math.max(0.004, p[2])];
    let left = this.solve();
    if (left > 0.25 * lead) left = this.unbend(left);
    const t = this.tipAt();
    if (left > lead) this.goal = this.goal.map((v, k) => t[k] + (v - t[k]) * lead / left);
    return left;
  }

  /** A stretched-out arm has no direction that pulls it in (singular pose), so the solver stands still there. Bend a
   *  middle joint a little either way and solve again; keep what gets clearly closer. */
  unbend(left) {
    const { J, chain } = this, start = chain.map((c) => J.target(c.i)), put = (q) => chain.forEach((c, k) => J.set(c.i, q[k]));
    let best = start, err = left * 0.7, found = left;
    for (let k = 1; k < chain.length - 1; k++) {
      if (J.list[chain[k].i].slide) continue;
      for (const s of [0.25, -0.25]) {
        put(start.map((q, i) => (i === k ? q + s : q)));
        const e = this.solve();
        if (e < err) { err = found = e; best = chain.map((c) => J.target(c.i)); }
      }
    }
    put(best); this.fk();
    return found;
  }

  solve(iter = 12) {
    const { m, s, J, chain } = this, n = chain.length, w = PITCH * this.length, lam = (DAMP * this.length) ** 2;
    if (!n) return Infinity;
    J.playing = false;
    this.fk();
    const err = () => { const t = this.tipAt(); return [this.goal[0] - t[0], this.goal[1] - t[1], this.goal[2] - t[2]]; };
    let e = err();
    for (let it = 0; it < iter && Math.hypot(...e) > 2e-4; it++) {
      const t = this.tipAt(), ap = this.approach();
      const cols = chain.map((c) => {
        const ax = s.xaxis.subarray(3 * c.jid, 3 * c.jid + 3);
        if (J.list[c.i].slide) return [ax[0], ax[1], ax[2], 0];
        const a = this.anchor(c.jid), r = [t[0] - a[0], t[1] - a[1], t[2] - a[2]];
        return [ax[1] * r[2] - ax[2] * r[1], ax[2] * r[0] - ax[0] * r[2], ax[0] * r[1] - ax[1] * r[0], w * (ax[0] * ap[1] - ax[1] * ap[0])];
      });
      const rhs = [...e, w * (this.pitch - ap[2])], locked = new Set();
      let dq = null;
      // joints at a limit that would push further out drop out, the rest take over
      for (let pass = 0; pass < n; pass++) {
        const A = [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => (r === c ? lam : 0) + cols.reduce((v, x, k) => v + (locked.has(k) ? 0 : x[r] * x[c]), 0)));
        const y = solve(A, rhs.slice());
        dq = cols.map((x, k) => (locked.has(k) ? 0 : x[0] * y[0] + x[1] * y[1] + x[2] * y[2] + x[3] * y[3]));
        const out = chain.findIndex((c, k) => { const j = J.list[c.i], q = J.target(c.i); return !locked.has(k) && ((q >= j.hi - 1e-6 && dq[k] > 1e-6) || (q <= j.lo + 1e-6 && dq[k] < -1e-6)); });
        if (out < 0) break;
        locked.add(out);
      }
      const big = Math.max(...dq.map((v, k) => Math.abs(v) / (J.list[chain[k].i].slide ? MAX_DQ * 0.15 : MAX_DQ)), 1);
      chain.forEach((c, k) => J.nudge(c.i, dq[k] / big));
      this.fk();
      e = err();
    }
    return Math.hypot(...e);
  }
}
