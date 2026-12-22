// sim/core — the visitor's commands: keyboard, gamepad, and the on-screen stick and buttons of controls.js, all merged
// into one set of held keys and one analog stick, then applied to the current mode (scheme.js) every frame.
//   WASD / arrows  drive, or move the gripper away / back / left / right as seen on the screen
//   Q / E          up / down (arm), sideways (bases that strafe)      , / .  turn the wrist
//   Space          gripper or whole hand                              Shift  slow and precise
//   1–9            pick a joint, then ←/→ turn it, Esc lets go        J      next mode (drive ⇄ arm)
//   H home pose · C camera · P demo motion
//   gamepad: left stick = WASD, right stick y = height, right stick x = wrist or sideways, A gripper, B home, Y mode
// Keys go by their place on the keyboard (e.code): WASD works on Czech, Russian and French layouts alike.

import { ArmIK } from './ik.js';
import { Axes } from './axes.js';
import { modesOf, keyCode, asMove, heading, MOVE_CODES } from './scheme.js';

const DEAD = 0.15;
const SLOW = 0.3;
const JOINT_SPEED = 0.9;     // rad/s for a picked joint
const WRIST_SPEED = 1.6;
const BEND = 3.5;            // rad/s for a finger of a hand

export class Input {
  /** sim: RobotSim. onSelect(i | -1), onMode(mode), onAction(name) tell the page what changed. */
  constructor(sim, { onSelect, onMode, onAction, target = window } = {}) {
    Object.assign(this, { sim, J: sim.joints, drive: sim.drive, onSelect, onMode, onAction, target });
    this.held = new Set(); this.bends = new Map(); this.stick = { x: 0, y: 0 }; this.slow = false;
    this.sel = 0; this.picked = false; this.padPrev = {}; this.used = new Set(); this.moving = false;
    const m = sim.meta, tips = (m.tasks && m.tasks.tips) || [];
    this.modes = modesOf(m, this.J.list, !!sim.drive);
    for (const x of this.modes) if (x.kind === 'arm') x.ik = new ArmIK(sim.mj, sim.m, sim.d, this.J, tips[x.tip]);
    for (const x of this.modes) if (x.kind === 'axes') x.axes = new Axes(sim.mj, sim.m, sim.d, this.J, m);
    this.mode = this.modes[0] || { kind: 'none', id: 'none' };
    this.down = (e) => this.key(e, true); this.up = (e) => this.key(e, false);
    this.clear = () => this.release();
    target.addEventListener('keydown', this.down); target.addEventListener('keyup', this.up);
    window.addEventListener('blur', this.clear); document.addEventListener('visibilitychange', this.clear);
  }
  dispose() {
    this.target.removeEventListener('keydown', this.down); this.target.removeEventListener('keyup', this.up);
    window.removeEventListener('blur', this.clear); document.removeEventListener('visibilitychange', this.clear);
    for (const x of this.modes) { if (x.ik) x.ik.dispose(); if (x.axes) x.axes.dispose(); }
  }
  release() { this.held.clear(); this.stick.x = this.stick.y = 0; this.slow = false; }

  setMode(mode) {
    const x = typeof mode === 'string' ? this.modes.find((k) => k.id === mode) : mode;
    if (!x || x === this.mode) return;
    this.release(); if (this.drive) this.drive.set(0, 0, 0);
    this.mode = x; this.pick(-1);
    this.onMode && this.onMode(x);
  }
  nextMode() { if (this.modes.length > 1) { this.setMode(this.modes[(this.modes.indexOf(this.mode) + 1) % this.modes.length]); this.act('mode'); } }

  /** Pick a joint for the arrows (-1: let go). */
  pick(i) {
    const n = this.J.count, was = this.picked ? this.sel : -1;
    this.picked = n > 0 && i >= 0; if (this.picked) this.sel = ((i % n) + n) % n;
    const now = this.picked ? this.sel : -1;
    if (now !== was) this.onSelect && this.onSelect(now);
  }
  /** The arrows belong to one joint: it was picked, or the robot has no better way of moving. */
  get byJoint() { return this.picked || this.mode.kind === 'joints'; }
  act(name) { this.used.add(name); this.onAction && this.onAction(name); }

  /* ---------- one-shot actions ---------- */
  grip() {
    const J = this.J;
    if (this.mode.kind === 'hand') { this.fist(); return; }
    let g = this.mode.ik ? this.mode.ik.grip : -1;
    if (g < 0) g = J.list.findIndex((j) => j.grip);
    if (g < 0) return;
    const j = J.list[g], open = J.target(g) < (j.lo + j.hi) / 2;
    J.playing = false; J.set(g, open ? j.hi : j.lo); this.act('grip');
  }
  get hasGrip() { return this.mode.kind === 'hand' || (this.mode.kind === 'arm' && this.mode.ik.grip >= 0); }
  bent(f) { return Object.entries(f.pose).every(([n, v]) => { const i = this.J.index(n), to = this.bends.has(i) ? this.bends.get(i).to : this.J.target(i); return Math.abs(to - this.J.clamp(i, v)) < Math.abs(v - this.J.home[i]) / 2; }); }
  bend(f, on) { this.J.playing = false; for (const [n, v] of Object.entries(f.pose)) { const i = this.J.index(n); this.bends.set(i, { to: this.J.clamp(i, on ? v : this.J.home[i]), at: this.J.target(i) }); } }
  /** Fingers bend at a speed the eye can follow; a joint that something else moved meanwhile (slider, reset) is let go. */
  bendTick(dt) {
    for (const [i, b] of this.bends) {
      if (Math.abs(this.J.target(i) - b.at) > 1e-6) { this.bends.delete(i); continue; }
      const e = b.to - b.at, v = BEND * dt; this.J.set(i, Math.abs(e) <= v ? b.to : b.at + Math.sign(e) * v); b.at = this.J.target(i);
      if (Math.abs(e) <= v) this.bends.delete(i);
    }
  }
  finger(k) { const f = this.mode.fingers && this.mode.fingers[k]; if (f) { this.bend(f, !this.bent(f)); this.act('finger'); } }
  fist() { const F = this.mode.fingers, on = !F.every((f) => this.bent(f)); F.forEach((f) => this.bend(f, on)); this.act('grip'); }
  /** Straighten every finger (after a touched target: a bent finger is in the way of the next one). */
  open() { if (this.mode.kind === 'hand') this.mode.fingers.forEach((f) => this.bend(f, false)); }
  /** Home pose; a car without joints goes back to its start (the page restarts). */
  home() { this.release(); if (!this.J.count) { this.act('restart'); return; } this.J.goHome(); this.pick(-1); this.act('home'); }
  play() { this.J.play(); this.act('play'); }

  key(e, down) {
    const t = e.target, code = keyCode(e);
    if (!down) { this.held.delete(code); if (/^Shift/.test(code)) this.slow = false; return; }
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) {
      if (t.type !== 'range' || /^(Arrow|Page|Home|End)/.test(code)) return;      // a focused slider keeps its own keys
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^Shift/.test(code)) { this.slow = true; return; }
    if (MOVE_CODES.has(asMove(code))) { e.preventDefault(); if (!e.repeat) this.press(code); return; }
    // a button or link reached with Tab keeps Space
    if (code === 'Space' && t && t.closest && t.closest('button,a,summary')) return;
    if (e.repeat) { if (code === 'Space') e.preventDefault(); return; }
    const dg = /^Digit([1-9])$/.exec(code);
    if (dg) { if (this.mode.kind === 'hand') this.finger(+dg[1] - 1); else if (+dg[1] <= this.J.count) { this.pick(+dg[1] - 1); this.act('pick'); } }
    else if (code === 'Escape') this.pick(-1);
    else if (code === 'Space' || code === 'KeyG') { e.preventDefault(); if (this.hasGrip) this.grip(); }
    else if (code === 'KeyH') this.home();
    else if (code === 'KeyP' && this.J.count) this.play();
    else if (code === 'KeyJ') this.nextMode();
    else if (code === 'KeyC') this.act('camera');
    else if (code === 'KeyR') this.act('restart');
    else if (code === 'Enter' && !(t && t.closest && t.closest('button,a,summary'))) this.act('enter');
  }
  /** Hold a key (also the on-screen buttons). WASD take the arrows back from a picked joint. */
  press(code) {
    if (this.picked && /^Key/.test(code)) this.pick(-1);
    this.held.add(code);
    if ((this.mode.kind === 'joints' && /^(ArrowUp|ArrowDown|KeyW|KeyS)$/.test(code)) || (this.mode.kind === 'hand' && /^Arrow(Up|Down)$/.test(code))) this.pick((this.picked ? this.sel : -1) + (/Down|KeyS/.test(code) ? 1 : this.picked ? -1 : this.J.count));
  }
  lift(code) { this.held.delete(code); }

  /* ---------- every frame ---------- */
  axes(dt) {
    const h = (...c) => (c.some((x) => this.held.has(x)) ? 1 : 0), c1 = (v) => Math.max(-1, Math.min(1, v));
    const pad = this.pad(dt), k = this.slow ? SLOW : 1;
    return {
      y: k * c1(h('KeyW', 'ArrowUp') - h('KeyS', 'ArrowDown') + this.stick.y + pad.y), x: k * c1(h('KeyD', 'ArrowRight') - h('KeyA', 'ArrowLeft') + this.stick.x + pad.x),
      z: k * c1(h('KeyQ') - h('KeyE') + pad.z), w: k * c1(h('Comma') - h('Period') + pad.w)
    };
  }

  /** Called by the page before every physics advance. */
  tick(dt) {
    if (this.bends.size) this.bendTick(dt);
    const a = this.axes(dt), { J, mode } = this;
    let fwd = 0, turn = 0, strafe = 0, arm = false;
    if (this.byJoint) {
      if (a.x && J.count) { J.byHand(this.sel); const j = J.list[this.sel]; J.nudge(this.sel, a.x * (j.slide ? Math.min(0.1 * JOINT_SPEED, (j.hi - j.lo) / 2.5) : JOINT_SPEED) * dt); this.used.add('joint'); }
    } else if (mode.kind === 'drive') {
      fwd = a.y; turn = -a.x; strafe = this.drive.holonomic ? a.z : 0;
      if (fwd || turn || strafe) this.used.add('move');
    } else if (mode.kind === 'arm') {
      const ik = mode.ik;
      if (a.x || a.y || a.z) {
        const c = heading({ target: this.sim.view.controls.target, position: this.sim.view.camera.position });
        const v = 0.45 * ik.length * dt, n = Math.max(1, Math.hypot(a.x, a.y));
        if (!this.moving) ik.begin();
        ik.moveBy([v * (c.f[0] * a.y + c.r[0] * a.x) / n, v * (c.f[1] * a.y + c.r[1] * a.x) / n, 0.8 * v * a.z]);
        arm = true;
        if (a.x || a.y) this.used.add('move'); if (a.z) this.used.add('height');
      }
      if (a.w && ik.roll >= 0) { J.playing = false; J.nudge(ik.roll, a.w * WRIST_SPEED * dt); this.used.add('wrist'); }
    } else if (mode.kind === 'axes') {
      if ((a.x || a.y || a.z) && mode.axes.keys(a, heading({ target: this.sim.view.controls.target, position: this.sim.view.camera.position }), dt)) this.used.add('move');
    }
    this.moving = arm;
    if (this.drive) this.drive.set(fwd, turn, strafe);
  }

  pad() {
    const out = { x: 0, y: 0, z: 0, w: 0 };
    const p = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find((q) => q && q.connected);
    if (!p) return out;
    const press = (b) => { const on = !!(p.buttons[b] && p.buttons[b].pressed), was = this.padPrev[b]; this.padPrev[b] = on; return on && !was; };
    if (press(0) && this.hasGrip) this.grip();
    if (press(1)) this.home();
    if (press(3)) this.nextMode();
    if (press(4)) this.pick(this.sel - 1);
    if (press(5)) this.pick(this.picked ? this.sel + 1 : 0);
    const ax = (i) => { const v = p.axes[i] || 0; return Math.abs(v) < DEAD ? 0 : v; };
    out.x = ax(0); out.y = -ax(1);
    if (this.mode.kind === 'drive') out.z = -ax(2); else { out.z = -ax(3); out.w = -ax(2); }
    return out;
  }
}
