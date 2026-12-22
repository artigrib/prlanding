// sim/core — joint panel: one slider per joint, grouped as meta.groups says, with the live joint value.
// Sliders set targets; the readout shows where the joint really is (physics may lag or be blocked).

import { tr } from './meta.js';

const deg = (v) => Math.round((v * 180) / Math.PI);
const mm = (v) => Math.round(v * 1000);

export class JointPanel {
  constructor(el, joints, meta, lang) {
    this.J = joints; this.rows = [];
    el.textContent = '';
    const groups = (meta.groups || []).map((g) => ({ id: g.id, label: tr(g.label, lang), items: [] }));
    const loose = { id: null, label: '', items: [] };
    joints.list.forEach((j, i) => (groups.find((g) => g.id === j.group) || loose).items.push(i));
    for (const g of [...groups, loose]) {
      if (!g.items.length) continue;
      const box = document.createElement('fieldset'); box.className = 'jgroup';
      if (g.label) { const lg = document.createElement('legend'); lg.textContent = g.label; box.append(lg); }
      for (const i of g.items) box.append(this.row(i, lang));
      el.append(box);
    }
  }

  row(i, lang) {
    const j = this.J.list[i], unit = j.slide ? 'mm' : '°', fmt = j.slide ? mm : deg;
    const wrap = document.createElement('div'); wrap.className = 'jrow'; wrap.dataset.joint = j.name;
    const id = 'j-' + j.name;
    const label = document.createElement('label'); label.htmlFor = id;
    const name = document.createElement('span'); name.className = 'jname'; name.textContent = `${i + 1}. ${tr(j.label, lang)}`;
    const val = document.createElement('output'); val.className = 'jval'; val.htmlFor = id;
    label.append(name, val);
    const input = document.createElement('input');
    Object.assign(input, { type: 'range', id, min: String(j.lo), max: String(j.hi), step: String((j.hi - j.lo) / 400) });
    input.value = String(this.J.target(i));
    input.setAttribute('aria-valuetext', '');
    input.addEventListener('input', () => { this.J.playing = false; this.J.set(i, +input.value); });
    // picked with the mouse or a finger the slider gives the arrows back when let go; reached with Tab it keeps them
    input.addEventListener('pointerup', () => input.blur());
    const range = document.createElement('div'); range.className = 'jrange';
    range.textContent = `${fmt(j.lo)} … ${fmt(j.hi)} ${unit}`;
    wrap.append(label, input, range);
    this.rows[i] = { wrap, input, val, fmt, unit };
    return wrap;
  }

  select(i) { this.rows.forEach((r, k) => r.wrap.classList.toggle('sel', k === i)); }

  /** Every frame: slider = target (unless the user drags it), readout = actual joint value. */
  update() {
    this.rows.forEach((r, i) => {
      const t = this.J.target(i);
      if (document.activeElement !== r.input || this.J.playing) r.input.value = String(t);
      const txt = `${r.fmt(this.J.q(i))} ${r.unit}`;
      if (r.val.textContent !== txt) { r.val.textContent = txt; r.input.setAttribute('aria-valuetext', txt); }
    });
  }
}
