// /sim/tasks/ — what a microscope's visitor looks at: a drawn view through the eyepiece (schematic, not an optical
// simulation). The marked cell sits where the stage carries it and the image blurs with the distance from focus.
// Up in the eyepiece is away from the camera of the 3D view, as for the W, A, S, D keys.

import { rng } from '../core/tasks.js';

const FIELD = 0.0085;        // m: what the eyepiece shows from its centre to its rim, the travel of a stage
const SIZE = 440, BLUR = 11; // px

export class Eyepiece {
  constructor(parent, label) {
    const box = this.el = document.createElement('div'); box.className = 'eye'; box.setAttribute('role', 'img'); box.setAttribute('aria-label', label);
    this.c = document.createElement('canvas'); this.c.width = this.c.height = SIZE;
    const cross = document.createElement('i'), cap = document.createElement('span'); cross.className = 'eye-x'; cap.className = 'eye-t'; cap.textContent = label;
    this.arrow = document.createElement('b'); this.arrow.className = 'eye-a'; this.arrow.textContent = '▲';
    const lens = document.createElement('div'); lens.className = 'eye-l'; lens.append(this.c, cross, this.arrow);
    box.append(lens, cap); parent.append(box);
  }

  /** mission: an aim mission with a focus. h: camera heading { f, r } (scheme.js). */
  update(mission, h) {
    const k = Math.min(mission.k, mission.total - 1), t = mission.targets[k], at = mission.aim.now(), off = mission.aim.off(t, at), near = mission.aim.aim.focus.near;
    let x = 0, y = 0;
    if (at.p) { const dx = at.p[0] - t.pos[0], dy = at.p[1] - t.pos[1]; x = (dx * h.r[0] + dy * h.r[1]) / FIELD; y = (dx * h.f[0] + dy * h.f[1]) / FIELD; }
    const e = Math.abs(off.focus), blur = e <= near ? 0 : 1 + BLUR * Math.sqrt(Math.min(1, (e - near) / (0.6 * mission.aim.focusSpan)));
    this.state = { x, y, blur, on: off.on };
    this.c.style.filter = blur ? `blur(${blur.toFixed(1)}px)` : 'none';
    this.el.classList.toggle('on', off.on || mission.done);
    const far = Math.hypot(x, y); this.arrow.hidden = far < 0.95;
    if (far >= 0.95) this.arrow.style.transform = `rotate(${Math.atan2(x, y)}rad)`;
    const key = [mission.seed, k, x.toFixed(3), y.toFixed(3)].join();
    if (key !== this.key) { this.key = key; this.draw(mission.seed * 7 + k, x, y); }
  }

  draw(seed, x, y) {
    const g = this.c.getContext('2d'), R = SIZE / 2, r = rng(seed), cx = R + x * R, cy = R - y * R;
    g.fillStyle = '#F3EEF2'; g.fillRect(0, 0, SIZE, SIZE);
    for (let i = 0; i < 70; i++) {                       // the other cells, pale, none on top of the marked one
      const a = r() * 2 * Math.PI, far = 70 + 620 * Math.sqrt(r()), px = cx + far * Math.cos(a), py = cy + far * Math.sin(a), s = 20 + 14 * r(), tilt = r() * 3;
      this.cell(g, px, py, s, tilt, '#DCC3D6', '#A877A0');
    }
    this.cell(g, cx, cy, 34, 0.5, '#F6B7A3', '#E8461E');
  }
  cell(g, x, y, s, tilt, body, core) {
    if (x < -s || y < -s || x > SIZE + s || y > SIZE + s) return;
    g.beginPath(); g.ellipse(x, y, s, 0.82 * s, tilt, 0, 7); g.fillStyle = body; g.fill(); g.lineWidth = 2.5; g.strokeStyle = core; g.stroke();
    g.beginPath(); g.ellipse(x + 0.15 * s, y - 0.1 * s, 0.36 * s, 0.3 * s, tilt, 0, 7); g.fillStyle = core; g.fill();
  }
}
