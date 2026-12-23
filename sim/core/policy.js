// sim/core — walking with a trained policy (meta.gait.policy): a small neural network, trained by the robot's authors
// with reinforcement learning, reads the body's tilt and the leg joints 25 times a second and sets the leg servos.
// Same interface as Gait and Drive, so keys, gamepad, missions and the recorder treat it alike. No DOM.
//
// meta.gait = { policy: { file, layers, joints, base, scale, dt, servo: { kp, kv, torque }, speed: { fwd, strafe, turn }, least: { fwd, strafe, turn } }, yaw: { k } }
//   file    weights: little-endian float32, per layer the matrix (row = output) and then the bias; ELU between the layers
//   joints  panel joints the policy drives, in the network's order; base: their rest pose (rad); scale: rad per output unit
//   dt      s between two decisions (counted in physics steps, so the frame rate does not matter)
//   servo   the servo gains it was trained with; the model's own come back when the panel gets the legs
//   speed   what a full command means: m/s, m/s, rad/s; least: what the smallest one means (a slower walk was not trained,
//           the robot would just stand). yaw.k: heading hold, rad/s of correction per rad of error
// Input: command (3), angular velocity (3) and gravity direction (3) in the body frame, joint angles from base, joint
// speeds, last output. The policy also stands: after the last command it keeps the balance until "home", the stand (a
// joint moved by hand, the demo) or a reset gives the legs back. Conversion of the authors' ONNX file: tools/sim-gait/policy.py.

import { Gait } from './gait.js';

const RAMP = 0.3;      // s from standing to a full command
const NORM = 1;        // forward, sideways and turning all at full were never trained together: the sum is scaled down to this
const STILL = 0.3;     // rad/s: with every leg joint slower than this under a command the robot has not started to step
const NOISE = [0.3, 0.05, 0.05, 2];   // … then its sensors get the noise of the training (gyro, gravity, angles, speeds): without it a perfectly quiet robot never takes the first step
const LAG = 0.4;       // rad: the heading may fall this far behind the command, no further
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a = 1) => Math.max(-a, Math.min(a, v));

/** The walker of a legged model: a trained policy (net: the bytes of its weights) or a gait from a search. */
export const walker = (joints, meta, net) => (meta.gait.policy ? new Policy(joints, meta.gait, net) : new Gait(joints, meta.gait));

/** The network: bytes -> f(input Float32Array) -> output Float32Array (reused between calls). */
export function network(bytes, sizes) {
  const need = sizes.slice(1).reduce((n, s, k) => n + s * (sizes[k] + 1), 0);
  if (!bytes || bytes.byteLength !== 4 * need) throw new Error(`policy: ${need} weights expected, ${bytes ? bytes.byteLength / 4 : 0} in the file`);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), all = Float32Array.from({ length: need }, (_, i) => view.getFloat32(4 * i, true));
  let at = 0;
  const layers = sizes.slice(1).map((n, k) => {
    const w = all.subarray(at, at += n * sizes[k]), b = all.subarray(at, at += n);
    return { w, b, out: new Float32Array(n) };
  });
  return (x) => {
    layers.forEach(({ w, b, out }, k) => {
      const n = x.length, last = k === layers.length - 1;
      for (let i = 0, p = 0; i < out.length; i++) {
        let s = b[i];
        for (let j = 0; j < n; j++) s += w[p++] * x[j];
        out[i] = last || s > 0 ? s : Math.expm1(s);
      }
      x = out;
    });
    return x;
  };
}

export class Policy extends Gait {
  constructor(joints, gait, net) {
    super(joints, { joints: [] });
    this.cfg = gait; const p = this.p = gait.policy;
    if (!this.free) throw new Error('policy: the model needs a free root');
    this.legs = p.joints.map((name) => { const i = joints.index(name); if (i < 0) throw new Error(`policy: ${name} is not a panel joint`); return i; });
    this.run = network(net, p.layers);
    this.strafing = !!p.speed.strafe;
    this.input = new Float32Array(p.layers[0]); this.last = new Float32Array(this.legs.length);
    this.every = Math.max(1, Math.round(p.dt / joints.m.opt.timestep));
    this.on = false; this.c = [0, 0, 0];
  }

  /** What the robot is asked to do right now, as a share of the full speeds (the recorder's action). */
  get cmd() { const [fwd, strafe, turn] = this.on ? this.c : [0, 0, 0]; return { fwd, strafe, turn }; }

  /** After a reset to the start pose: the legs stand on their own servos again. */
  apply() { super.apply(); this.release(); }

  take() {
    const { J, p } = this, m = J.m;
    this.on = true; this.n = 0; this.seed = 1; this.last.fill(0); this.c = [0, 0, 0]; this.ref = this.yaw(); this.homes = J.homes; J.playing = false;
    this.own = this.legs.map((i) => { const a = J.list[i].act; return [a, m.actuator_gainprm[10 * a], m.actuator_biasprm[10 * a + 1], m.actuator_biasprm[10 * a + 2], m.actuator_forcerange[2 * a], m.actuator_forcerange[2 * a + 1]]; });
    for (const [a] of this.own) this.servo(a, p.servo.kp, -p.servo.kp, -p.servo.kv, -p.servo.torque, p.servo.torque);
    J.control = () => this.decide();
  }
  /** The legs back to their own servos. Only when something else holds the body or sets the pose: stiff servos with the
   *  policy's last targets would throw a standing robot over. */
  release() {
    if (!this.on) return;
    this.on = false; this.J.control = null; this.idle = Infinity;
    for (const o of this.own) this.servo(...o);
  }
  servo(a, kp, b1, b2, lo, hi) {
    const m = this.J.m;
    m.actuator_gainprm[10 * a] = kp; m.actuator_biasprm[10 * a + 1] = b1; m.actuator_biasprm[10 * a + 2] = b2;
    m.actuator_forcerange[2 * a] = lo; m.actuator_forcerange[2 * a + 1] = hi;
  }

  /** -1 … 1, the same sequence after every start. */
  noise() { this.seed = (this.seed * 16807) % 2147483647; return 2 * this.seed / 2147483647 - 1; }

  /** Before every physics advance: the command, eased; the decisions fall between the physics steps (decide). */
  tick(dt) {
    const cmd = [this.fwd, this.strafe, this.turn], go = cmd.some((v) => v);
    if (this.J.stand) { if (go) this.J.stepDown(); this.release(); return; }     // held on its stand: walking waits until the feet are down
    if (this.on && this.J.homes !== this.homes) this.release();                  // "home" ends the balancing
    this.getUp(dt);
    if (!this.on) { if (!go) return; this.take(); }
    if (go && this.idle > 0) this.ref = this.yaw();                              // a start holds the heading it has now
    this.idle = go ? 0 : this.idle + dt;
    const s = this.p.speed, least = this.p.least || {}, full = [s.fwd, s.strafe || 0, s.turn], low = [least.fwd || 0, least.strafe || 0, least.turn || 0];
    const want = cmd.map((x, k) => (x && full[k] ? Math.sign(x) * (low[k] / full[k] + (1 - low[k] / full[k]) * Math.abs(x)) : 0));
    const v = dt / RAMP, f = Math.min(1, NORM / Math.max(1e-9, Math.hypot(...want)));
    want.forEach((x, k) => { this.c[k] += clamp(x * f - this.c[k], v); });
    const e = clamp(wrap(this.ref + this.c[2] * this.p.speed.turn * dt - this.yaw()), LAG);
    this.ref = this.yaw() + e; this.err = e;
  }
  getUp(dt) { const was = this.down; super.getUp(dt); if (was && !this.down && this.idle === Infinity) this.release(); }

  decide() {
    if (this.n++ % this.every) return;
    const { J, p, legs, input: o, last, c } = this, d = J.d, { q, v } = this.free, n = legs.length, s = p.speed;
    const [w, x, y, z] = d.qpos.subarray(q + 3, q + 7);
    const go = c.some((k) => Math.abs(k) > 1e-3);
    o.set([c[0] * s.fwd, c[1] * (s.strafe || 0), go ? c[2] * s.turn + (this.cfg.yaw ? this.cfg.yaw.k * this.err : 0) : 0,
      d.qvel[v + 3], d.qvel[v + 4], d.qvel[v + 5], 2 * (w * y - x * z), -2 * (y * z + w * x), 2 * (x * x + y * y) - 1]);
    legs.forEach((i, k) => { const j = J.list[i]; o[9 + k] = d.qpos[j.qadr] - p.base[k]; o[9 + n + k] = d.qvel[j.dof]; });
    if (go && legs.every((i) => Math.abs(d.qvel[J.list[i].dof]) < STILL)) for (let i = 3; i < 9 + 2 * n; i++) o[i] += NOISE[i < 6 ? 0 : i < 9 ? 1 : i < 9 + n ? 2 : 3] * this.noise();
    o.set(last, 9 + 2 * n);
    last.set(this.run(o));
    legs.forEach((i, k) => J.set(i, p.base[k] + p.scale * last[k]));
  }
}
