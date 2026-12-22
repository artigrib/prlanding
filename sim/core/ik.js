// sim/core — move an arm by its tip: inverse kinematics on the panel joints between the base and a gripper point
// (meta.tasks.tips). Damped least squares on MuJoCo's own kinematics (a scratch MjData), so every model works
// without per-robot formulas. The point comes first, the gripper's pitch second: it is kept where the reach allows and
// given up near the floor, where a level gripper would lie on it. No DOM: runs in node tests.

import { eachContact, BALANCE } from './joints.js';
import { support, rootBody } from './tasks.js';

const DAMP = 0.01;         // damping, scaled by the arm's length
const MAX_DQ = 0.15;       // rad (or 15 % of that in m for slides) per iteration
const STEP = 0.008;        // a move is made in pieces of this length (scaled by the arm)
const MAX_STEP = 0.045;    // rad (or 15 % of that in m) a joint target may change per piece: about 3 rad/s
const TILT = 0.03;         // rad the gripper's elevation may change per piece
const MISS = 0.004;        // a point closer than this counts as reached (scaled by the arm)
const PRESS = 0.001;       // m: the commanded links may press this deep into each other
const CLEAR = 0.003;       // m: they stay this far above the floor: stiff servos pushing into it lift the robot, or jam
const STAND = 0.004;       // m: the centre of mass of a mobile robot stays this far inside its wheels
const SELF = 4;            // contype of the self-collision pieces (joints.js)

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
    this.stand = joints.light ? BALANCE + 0.002 : STAND;       // just inside what the balance guard of a light base allows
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
    // only the joints that turn the arm and bend it: forearm and wrist roll stay out, the gripper would twist to its stop
    // for a millimetre of travel
    const axis = (c) => this.s.xaxis.subarray(3 * c.jid, 3 * c.jid + 3), bend = this.chain.length > 1 ? Array.from(axis(this.chain[1])) : null;
    this.move = this.chain.filter((c, k) => k < 2 || joints.list[c.i].slide || Math.abs(axis(c).reduce((v, x, r) => v + x * bend[r], 0)) > 0.9);
    if (this.move.length < 3) this.move = this.chain;
    this.floors = []; for (let g = 0; g < m.ngeom; g++) if (m.geom_bodyid[g] === 0 && m.geom_type[g] === 0) this.floors.push(g);
    /** bodies that move with the arm: what must stay off the floor */
    this.arm = new Set(); const top = this.chain.length ? this.chain[0].body : this.tip.b;
    for (let b = 1; b < m.nbody; b++) if (ancestors(m, b).includes(top)) this.arm.add(b);
    // a mobile robot stands on its wheels: their outline in the frame of its base, to keep the arm from tipping it over
    this.root = rootBody(mj, m); this.feet = null;
    if (this.root >= 0 && this.arm.size && !this.arm.has(this.root)) this.feet = support(m, this.s).map((p) => this.local(p));
    if (this.feet && this.feet.length < 3) this.feet = null;
    this.goal = null; this.stuck = null;
  }
  /** Floor point p in the frame of the base (its place and heading). */
  local(p) {
    const b = this.root, R = this.s.xmat, x = p[0] - this.s.xpos[3 * b], y = p[1] - this.s.xpos[3 * b + 1], a = Math.atan2(R[9 * b + 3], R[9 * b]);
    return [Math.cos(a) * x + Math.sin(a) * y, -Math.sin(a) * x + Math.cos(a) * y];
  }
  /** How far outside the safe outline of the wheels the centre of mass is in the scratch pose (m), 0 = stands well. */
  leaning() {
    if (!this.feet) return 0;
    this.mj.mj_comPos(this.m, this.s);
    const c = this.local(this.s.subtree_com.subarray(3 * this.root, 3 * this.root + 2)), H = this.feet; let out = 0;
    H.forEach((a, i) => { const b = H[(i + 1) % H.length], x = b[0] - a[0], y = b[1] - a[1]; out = Math.max(out, this.stand - (x * (c[1] - a[1]) - y * (c[0] - a[0])) / Math.hypot(x, y)); });
    return out;
  }
  dispose() { this.s.delete(); }

  anchor(jid) { return Array.from(this.s.xanchor.subarray(3 * jid, 3 * jid + 3)); }
  tipAt() {
    const b = this.tip.b, R = this.s.xmat.subarray(9 * b, 9 * b + 9), o = this.s.xpos.subarray(3 * b, 3 * b + 3), q = this.tip.pos;
    return [0, 1, 2].map((r) => o[r] + R[3 * r] * q[0] + R[3 * r + 1] * q[1] + R[3 * r + 2] * q[2]);
  }

  /** Kinematics of the commanded pose (targets, not where the servos are now) on the scratch data. */
  fk() {
    this.s.qpos.set(this.d.qpos);
    for (const c of this.chain) this.s.qpos[this.m.jnt_qposadr[c.jid]] = this.J.target(c.i);
    this.mj.mj_kinematics(this.m, this.s);
    return this.tipAt();
  }
  /** Elevation of the gripper (rad): from the last wrist joint to the tip, in the plane in which the arm bends. */
  tilt(t = this.tipAt()) {
    const a = this.anchor(this.chain[Math.max(0, this.chain.length - 2)].jid), n = this.s.xaxis.subarray(3 * this.move[1].jid, 3 * this.move[1].jid + 2);
    return Math.atan2(t[2] - a[2], (t[1] - a[1]) * n[0] - (t[0] - a[0]) * n[1]);
  }

  /** Start a motion: the goal is where the tip is commanded to be. */
  begin() { this.goal = this.fk(); this.pitch = this.tilt(); this.deep = this.pressed(); this.under = this.sunk; this.lean = this.leaning(); this.stuck = null; this.note(); return this.goal; }
  note() { this.last = this.move.map((c) => this.J.target(c.i)); }
  end() { this.goal = null; }

  /** How deep the pose in the scratch data presses into the floor or into the robot itself (m). */
  pressed() {
    const { mj, m, s, arm } = this; let deep = 0, sunk = 0;
    for (const g of this.floors) s.geom_xpos[3 * g + 2] += CLEAR + PRESS;            // the next pose puts it back
    mj.mj_collision(m, s);
    eachContact(s, (g1, g2, dist) => {
      const b1 = m.geom_bodyid[g1], b2 = m.geom_bodyid[g2];
      if (m.geom_contype[g1] === SELF && m.geom_contype[g2] === SELF) deep = Math.max(deep, -dist);
      else if ((b1 === 0 && arm.has(b2)) || (b2 === 0 && arm.has(b1))) sunk = Math.max(sunk, -dist);
    });
    this.sunk = sunk;
    return Math.max(deep, sunk);
  }

  /** Move the goal by d (world, m) and follow it. At the edge of the reach the gripper stops or slides along the edge:
   *  a push sideways or outwards never costs height, up and down may pull it closer. */
  moveBy(d) {
    if (!this.goal || this.move.some((c, k) => Math.abs(this.J.target(c.i) - this.last[k]) > 1e-6)) this.begin();    // home, a slider or a new round moved the arm
    // the base of a mobile robot gives way under a moving arm: go on from where the gripper is now
    else { const t = this.fk(); if (Math.hypot(...t.map((v, k) => v - this.goal[k])) > 1e-4) { this.goal = t; this.stuck = null; this.deep = this.pressed(); this.under = this.sunk; this.lean = this.leaning(); } }
    const len = Math.hypot(...d); if (len < 1e-9) return this.goal;
    // held against the edge: nothing new to find until the direction or the pose changes
    const key = d.map((v) => Math.round(v / len * 20)).join() + this.move.map((c) => this.J.target(c.i).toFixed(4)).join();
    if (this.stuck === key) return this.goal;
    const n = Math.max(1, Math.ceil(len / (STEP * this.length)));
    for (let k = 0; k < n; k++) if (!this.piece(d.map((v) => v / n))) { if (!k) this.stuck = key; break; }
    return this.goal;
  }
  piece(d) {
    // a base that rocks can bring the gripper too close to the floor: rise out of that on the way
    if (this.under > PRESS) d = [d[0], d[1], Math.max(d[2], Math.min(0.5 * STEP * this.length, this.under - PRESS + 2e-4))];
    const g = this.goal, flat = Math.hypot(d[0], d[1]), up = Math.abs(d[2]);
    if (this.go([g[0] + d[0], g[1] + d[1], g[2] + d[2]])) return true;
    if (flat > 1e-9 && up > 1e-9 && (this.go([g[0] + d[0], g[1] + d[1], g[2]]) || this.go([g[0], g[1], g[2] + d[2]]))) return true;
    const o = this.anchor(this.chain[0].jid), x = g[0] - o[0], y = g[1] - o[1], r = Math.hypot(x, y);
    if (r > 0.05 * this.length) {
      const side = (x * d[1] - y * d[0]) / r, a = side / r;             // around the base, at the same distance and height
      if (Math.abs(side) > 0.12 * flat && flat > 1e-9 && this.go([o[0] + x * Math.cos(a) - y * Math.sin(a), o[1] + x * Math.sin(a) + y * Math.cos(a), g[2]])) return true;
      if (up > 1e-9) for (const k of [0.5, 1, 2, 4, -0.5, -1, -2, -4]) if (this.go([g[0] - x / r * k * up, g[1] - y / r * k * up, g[2] + d[2]])) return true;   // along the edge
    }
    return this.turn([g[0] + d[0], g[1] + d[1], g[2] + d[2]]);
  }

  /** Elevation wanted at height z: as the motion began, near the floor more and more straight down, so that the gripper
   *  works with its fingers and does not lie on what it should push. */
  aim(z) {
    const w = Math.min(1, Math.max(0, (0.4 - z / this.length) / 0.25)), e = -Math.PI / 2 - this.pitch;
    return this.pitch + w * Math.atan2(Math.sin(e), Math.cos(e));
  }

  /** Command the tip to p, or change nothing and return false when the arm cannot do it. tilts: changes of the
   *  gripper's elevation to try, the first that works is taken. */
  go(p, tilts) {
    const { J, move } = this, was = this.deep, want = [p[0], p[1], Math.max(0.004, p[2])], q0 = move.map((c) => J.target(c.i));
    const off = (t) => Math.hypot(t[0] - want[0], t[1] - want[1], t[2] - want[2]), before = off(this.goal), miss = MISS * this.length;
    this.fk(); const now = this.tilt();
    if (!tilts) {
      let e = this.aim(want[2]) - now; e = Math.atan2(Math.sin(e), Math.cos(e));
      e = Math.max(-TILT, Math.min(TILT, e));
      tilts = [e, e / 3, 0, -TILT, TILT, -3 * TILT, 3 * TILT];
    }
    const take = (r) => {
      // no joint is asked to jump: a big change is spread over the next pieces
      const big = Math.max(1, this.hurry(q0, r.q)), q = r.q.map((v, k) => q0[k] + (v - q0[k]) / big);
      this.pose(q);
      const t = this.tipAt(); if (off(t) > before + miss) return false;
      const deep = this.pressed(); if (deep > PRESS && deep > was - 1e-5) return false;
      const lean = this.leaning(); if (lean > 0 && lean > this.lean - 1e-6) return false;
      return this.take(q, t, deep, lean);
    };
    const slow = [];                                      // ways that need a joint to hurry: only when there is no other
    for (const tilt of tilts) {
      const r = this.solve(q0, want, now + tilt);
      if (r.left > Math.min(miss, Math.max(3e-4, 0.5 * before))) continue;
      if (this.hurry(q0, r.q) > 1) slow.push(r); else if (take(r)) return true;
    }
    return slow.some(take);
  }
  /** Largest joint change from q0 to q, 1 = as much as one piece may take. */
  hurry(q0, q) { return Math.max(...this.move.map((c, k) => Math.abs(q[k] - q0[k]) / (this.J.list[c.i].slide ? 0.15 * MAX_STEP : MAX_STEP))); }
  take(q, t, deep, lean) { this.J.playing = false; this.move.forEach((c, k) => this.J.set(c.i, q[k])); this.note(); this.goal = t; this.deep = deep; this.under = this.sunk; this.lean = lean; return true; }

  /** The way on needs another posture: tilt the gripper towards it where it is, a little every time, or give a
   *  stretched-out arm (no direction pulls it in, a singular pose) a first bend. */
  turn(p) {
    const { J, move } = this, q0 = move.map((c) => J.target(c.i)), miss = MISS * this.length, fine = (r) => r.left < miss && this.pressed() <= PRESS && !this.leaning();
    this.fk(); const now = this.tilt();
    for (const a of [0.5, 1, 1.5, 2]) {
      for (const s of [-1, 1]) if (fine(this.solve(q0, p, now + s * a, 30)) && this.go(this.goal, [s * TILT])) return true;
    }
    for (let k = 1; k < move.length - 1; k++) {
      if (J.list[move[k].i].slide) continue;
      for (const s of [0.25, -0.25]) {
        const r = this.solve(q0.map((q, i) => (i === k ? J.clamp(move[k].i, q + s) : q)), p, now);
        if (fine(r)) return this.take(r.q, this.tipAt(), 0, 0);
      }
    }
    return false;
  }

  /** Scratch data in pose q (of the joints in move). */
  pose(q) { const Q = this.s.qpos; this.move.forEach((c, k) => { Q[this.m.jnt_qposadr[c.jid]] = q[k]; }); this.mj.mj_kinematics(this.m, this.s); }

  /** Joint values from q0 on that bring the tip to want and, as far as that leaves room, the gripper to elevation aim.
   *  Returns { q, left (m) }; the scratch data is left in that pose. */
  solve(q0, want, aim, iter = 14) {
    const { s, J, move } = this, n = move.length, lam = (DAMP * this.length) ** 2, q = q0.slice(), lim = move.map((c) => J.list[c.i]);
    this.fk(); this.pose(q);
    let left = Infinity;
    for (let it = 0; ; it++) {
      const t = this.tipAt(), e = [want[0] - t[0], want[1] - t[1], want[2] - t[2]];
      let off = aim - this.tilt(t); off = Math.atan2(Math.sin(off), Math.cos(off));
      left = Math.hypot(e[0], e[1], e[2]);
      if (it >= iter - 4) off = null;                      // the last steps are for the point alone
      if (it >= iter || (left < 2e-4 && (off === null || Math.abs(off) < 0.003 || it > 5))) break;
      const X = s.xaxis, P = s.xanchor, N = 3 * move[1].jid, nx = X[N], ny = X[N + 1];
      const C = move.map((c, k) => {
        const i = 3 * c.jid, a = X[i], b = X[i + 1], g = X[i + 2];
        if (lim[k].slide) return [a, b, g, 0];
        const x = t[0] - P[i], y = t[1] - P[i + 1], z = t[2] - P[i + 2];
        return [b * z - g * y, g * x - a * z, a * y - b * x, k ? a * nx + b * ny : 0];
      });
      let dq = null;
      // joints at a limit that would push further out drop out, the rest take over
      for (let pass = 0; pass <= n; pass++) {
        const A = [[lam, 0, 0], [0, lam, 0], [0, 0, lam]];
        for (const x of C) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) A[r][c] += x[r] * x[c];
        const pinv = (v) => { const y = solve(A.map((r) => r.slice()), v); return C.map((x) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2]); };
        dq = pinv(e.slice());
        // the elevation only with what does not move the tip
        const v = [0, 0, 0]; for (const x of C) for (let r = 0; r < 3; r++) v[r] += x[r] * x[3];
        const lost = pinv(v), free = C.map((x, k) => x[3] - lost[k]);
        let g = 0, had = 0; free.forEach((x, k) => { g += x * x; had += C[k][3] * dq[k]; });
        const w = off === null ? 0 : (off - had) * g / (g * g + 1e-3);
        dq = dq.map((x, k) => x + w * free[k]);
        const out = dq.findIndex((x, k) => (q[k] >= lim[k].hi - 1e-6 && x > 1e-6) || (q[k] <= lim[k].lo + 1e-6 && x < -1e-6));
        if (out < 0) break;
        C[out] = [0, 0, 0, 0];
      }
      let big = 1; dq.forEach((x, k) => { big = Math.max(big, Math.abs(x) / (lim[k].slide ? MAX_DQ * 0.15 : MAX_DQ)); });
      dq.forEach((x, k) => { q[k] = Math.min(lim[k].hi, Math.max(lim[k].lo, q[k] + x / big)); });
      this.pose(q);
    }
    return { q, left };
  }
}
