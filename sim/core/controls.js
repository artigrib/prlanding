// sim/core — the controls drawn over the 3D view, the same on /sim/robot/ and /sim/tasks/: a mode switch, the keys that
// do something right now (they light up and can be pressed with the mouse), or on a touch screen a stick and thumb
// buttons, the bar of a picked joint, and a short first-visit guide whose steps finish when the visitor does them.
// Styles: sim/core/controls.css. Commands go through Input (input.js), so every device works alike.

import { Input } from './input.js';
import { Grab } from './grab.js';
import { asMove } from './scheme.js';
import { tr } from './meta.js';
import { valueText } from './joints.js';

const T = {
  cs: {
    controls: 'Ovládání', modes: 'Co ovládáte', move: { drive: 'Jízda', walk: 'Chůze', arm: 'Chapadlo po stole' },
    updown: 'Nahoru / dolů', strafe: 'Bokem', grip: 'Chapadlo', fist: 'Sevřít ruku', finger: 'Prsty', wrist: 'Zápěstí', slow: 'Pomalu', pickJ: 'Vybrat kloub', turnJ: 'Otočit',
    space: 'Mezerník', camera: 'Pohled', home: 'Výchozí poloha', orbit: 'Tažením myší otáčíte pohled, kolečkem přibližujete.', mouse: 'Myší: táhněte za část robota. Tažením vedle otáčíte pohled.',
    stick: 'Páčka', up: 'Nahoru', down: 'Dolů', left: 'Vlevo', right: 'Vpravo', wl: 'Zápěstí doleva', wr: 'Zápěstí doprava', close: 'Pustit kloub', prev: 'Předchozí kloub', next: 'Další kloub', less: 'Otočit zpět', more: 'Otočit vpřed',
    or: 'nebo', skip: 'Přeskočit', great: 'Výborně!',
    coach: {
      drive: ['Rozpohybujte robota', 'Držte W, zatáčejte A a D. Fungují i šipky.', 'Páčkou vlevo dole robota vedete a zatáčíte.'],
      arm: ['Posuňte chapadlo', 'Držte W, A, S nebo D. Chapadlo jede po stole tím směrem, který vidíte.', 'Páčkou vlevo dole vedete chapadlo po stole.'],
      height: ['Teď výška', 'Q zvedá, E spouští.', 'Tlačítka se šipkami vpravo zvedají a spouštějí.'],
      grip: ['Zavřete chapadlo', 'Mezerník otevírá a zavírá.', 'Velké tlačítko vpravo otevírá a zavírá.'],
      fist: ['Sevřete ruku', 'Mezerník sevře a otevře celou ruku, čísla ohýbají jednotlivé prsty.', 'Tlačítko vpravo sevře a otevře celou ruku.'],
      axes: ['Pohněte strojem', 'Držte klávesy {keys}.', 'Použijte páčku vlevo dole.'],
      drag: ['Nebo robota prostě chyťte', 'Táhněte myší za kteroukoli jeho část.', 'Táhněte prstem za kteroukoli jeho část.']
    }
  },
  en: {
    controls: 'Controls', modes: 'What you control', move: { drive: 'Drive', walk: 'Walk', arm: 'Gripper over the table' },
    updown: 'Up / down', strafe: 'Sideways', grip: 'Gripper', fist: 'Close the hand', finger: 'Fingers', wrist: 'Wrist', slow: 'Slowly', pickJ: 'Pick a joint', turnJ: 'Turn it',
    space: 'Space', camera: 'View', home: 'Home pose', orbit: 'Drag to turn the view, scroll to zoom.', mouse: 'Mouse: pull any part of the robot. Drag beside it to turn the view.',
    stick: 'Stick', up: 'Up', down: 'Down', left: 'Left', right: 'Right', wl: 'Wrist left', wr: 'Wrist right', close: 'Let go of the joint', prev: 'Previous joint', next: 'Next joint', less: 'Turn back', more: 'Turn forward',
    or: 'or', skip: 'Skip', great: 'Nice!',
    coach: {
      drive: ['Get the robot moving', 'Hold W, steer with A and D. The arrows work too.', 'Move and steer with the stick at the bottom left.'],
      arm: ['Move the gripper', 'Hold W, A, S or D. The gripper goes the way you see it on the screen.', 'The stick at the bottom left moves the gripper over the table.'],
      height: ['Now the height', 'Q lifts, E lowers.', 'The arrow buttons on the right lift and lower it.'],
      grip: ['Close the gripper', 'Space opens and closes it.', 'The big button on the right opens and closes it.'],
      fist: ['Close the hand', 'Space closes and opens the whole hand, the numbers bend single fingers.', 'The button on the right closes and opens the whole hand.'],
      axes: ['Move the machine', 'Hold {keys}.', 'Use the stick at the bottom left.'],
      drag: ['Or simply grab the robot', 'Pull any part of it with the mouse.', 'Pull any part of it with your finger.']
    }
  }
};
const COACH = { drive: [['drive', 'move']], arm: [['arm', 'move'], ['height', 'height'], ['grip', 'grip'], ['drag', 'drag']], hand: [['fist', 'grip'], ['drag', 'drag']],
  axes: [['axes', 'move'], ['drag', 'drag']], joints: [['drag', 'drag']] };
const ICON = {
  grip: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21v-6M7 15h10M7 15V9l3-4M17 15V9l-3-4"/></svg>',
  cw: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12a7 7 0 1 1-2.2-5.1M19 3v4.5h-4.5"/></svg>',
  ccw: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12a7 7 0 1 0 2.2-5.1M5 3v4.5h4.5"/></svg>'
};
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

export class Controls {
  /** opts: { stage, lang, panel (JointPanel), onAction(name), coach: false to leave the guide out } */
  constructor(sim, { stage, lang, panel, onAction, onMode, coach = true }) {
    Object.assign(this, { sim, stage, lang, panel, S: T[lang] });
    this.input = new Input(sim, {
      onSelect: (i) => { panel && panel.select(i); this.paintJoint(); },
      onMode: (m) => { this.build(); this.startCoach(); onMode && onMode(m); },
      onAction
    });
    this.grab = new Grab(sim, { input: this.input, label: (i) => tr(sim.joints.list[i].label, lang), onHint: (h) => this.hint(h), lang });
    this.root = el('div', 'ctl'); this.root.setAttribute('role', 'group'); this.root.setAttribute('aria-label', this.S.controls);
    this.tip = el('p', 'ctl-tip'); this.tip.hidden = true;
    this.bubble = el('div', 'ctl-coach'); this.bubble.hidden = true; this.bubble.setAttribute('role', 'status');
    stage.append(this.root, this.tip, this.bubble);
    this.coachOn = coach;
    this.setTouch(matchMedia('(pointer:coarse)').matches);
    // the last device used decides which set is shown
    this.seen = (e) => { if (e.pointerType === 'touch') this.setTouch(true); else if (e.pointerType === 'mouse') this.setTouch(false); };
    window.addEventListener('pointerdown', this.seen, { capture: true });
    this.typed = (e) => { if (asMove(e.code || '') !== e.code || /^(Key|Space)/.test(e.code || '')) this.setTouch(false); };
    window.addEventListener('keydown', this.typed);
    // a button clicked with the mouse must not keep the focus: Space would press it again instead of the gripper
    document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button'); if (b && e.detail > 0) b.blur(); });
    this.build();
    this.startCoach();
  }

  setTouch(on) { if (this.touch === on) return; this.touch = on; this.stage.classList.toggle('is-touch', on); if (this.step) this.paintCoach(); }

  /** Button that holds a key while it is pressed. */
  holdBtn(code, cls, html, label) {
    const b = el('button', cls); b.type = 'button'; b.innerHTML = html; b.dataset.code = code; if (label) b.setAttribute('aria-label', label);
    let hid = null;
    b.addEventListener('pointerdown', (e) => { if (hid !== null) return; hid = e.pointerId; e.preventDefault(); try { b.setPointerCapture(hid); } catch (x) { /* synthetic */ } this.input.press(code); });
    const off = (e) => { if (e.pointerId === hid) { hid = null; this.input.lift(code); } };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, off);
    // keyboard users have the key itself; Enter on the button gives a short press
    b.addEventListener('click', (e) => { if (e.detail === 0) { this.input.press(code); setTimeout(() => this.input.lift(code), 200); } });
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    return b;
  }
  tapBtn(code, cls, html, label, fn) {
    const b = el('button', cls); b.type = 'button'; b.innerHTML = html; if (code) b.dataset.code = code; if (label) b.setAttribute('aria-label', label);
    // on press, not on click: browsers send no click for a second finger while the first one holds the stick
    b.addEventListener('pointerdown', (e) => { if (e.button > 0) return; e.preventDefault(); fn(); });
    b.addEventListener('click', (e) => { if (e.detail === 0) fn(); });       // Enter or a screen reader
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    return b;
  }

  build() {
    const { S, input } = this, mode = input.mode, J = this.sim.joints, gait = !!this.sim.meta.gait;
    this.root.textContent = '';
    const kind = mode.kind, omni = kind === 'drive' && this.sim.drive.holonomic, n = J.count;
    // machines: the joint of each key pair (axes.js), and what the four WASD keys move together
    const ax = mode.axes, slot = ax ? ax.slot : {}, flat = !!(ax && ax.plane.length), name = (i) => tr(J.list[i].label, this.lang);
    const kbd = (t) => `<kbd>${t}</kbd>`;

    if (input.modes.length > 1) {
      const sw = el('div', 'ctl-modes'); sw.setAttribute('role', 'group'); sw.setAttribute('aria-label', S.modes);
      for (const m of input.modes) {
        const b = this.tapBtn(null, 'ctl-mode', '', null, () => input.setMode(m)); b.textContent = tr(m.label, this.lang); b.dataset.mode = m.id;
        b.setAttribute('aria-pressed', String(m === mode)); sw.append(b);
      }
      const k = el('span', 'ctl-mkey'); k.innerHTML = kbd('J'); sw.append(k);
      this.root.append(sw);
    }

    /* keyboard and mouse */
    const keys = el('div', 'ctl-keys');
    const item = (codes, label) => {
      const g = el('div', 'ctl-item'), caps = el('span', 'ctl-caps');
      for (const [code, cap, fn] of codes) { const b = fn ? this.tapBtn(code, 'key', cap, label, fn) : this.holdBtn(code, 'key', cap, label); b.tabIndex = -1; caps.append(b); }
      g.append(caps, el('span', 'ctl-lab', label)); return g;
    };
    if (kind === 'drive' || kind === 'arm' || flat) {
      const g = el('div', 'ctl-wasd');
      for (const [c, t, l] of [['KeyW', 'W', S.up], ['KeyA', 'A', S.left], ['KeyS', 'S', S.down], ['KeyD', 'D', S.right]]) {
        const b = this.holdBtn(c, 'key key-' + t.toLowerCase(), t, l); b.tabIndex = -1; g.append(b);
      }
      g.append(el('span', 'ctl-lab', kind === 'drive' ? S.move[gait ? 'walk' : 'drive'] : flat ? tr(ax.tip.label, this.lang) : S.move[kind]));
      keys.append(g);
    }
    const list = el('div', 'ctl-list');
    if (kind === 'joints') list.append(item([['ArrowUp', '↑'], ['ArrowDown', '↓']], S.pickJ), item([['ArrowLeft', '←'], ['ArrowRight', '→']], S.turnJ));
    if (kind === 'arm') list.append(item([['KeyQ', 'Q'], ['KeyE', 'E']], S.updown));
    if (slot.x >= 0) list.append(item([['KeyA', 'A'], ['KeyD', 'D']], name(slot.x)));
    if (slot.y >= 0) list.append(item([['KeyW', 'W'], ['KeyS', 'S']], name(slot.y)));
    if (slot.z >= 0) list.append(item([['KeyQ', 'Q'], ['KeyE', 'E']], name(slot.z)));
    if (ax && !flat) list.classList.add('ctl-list-1');
    if (omni) list.append(item([['KeyQ', 'Q'], ['KeyE', 'E']], S.strafe));
    if (input.hasGrip) list.append(item([['Space', S.space, () => input.grip()]], kind === 'hand' ? S.fist : S.grip));
    if (kind === 'hand') list.append(item(mode.fingers.map((f, i) => ['Digit' + (i + 1), String(i + 1), () => input.finger(i)]), S.finger));
    if (kind === 'arm' && mode.ik.roll >= 0) list.append(item([['Comma', ','], ['Period', '.']], S.wrist));
    list.append(item([['KeyC', 'C', () => input.act('camera')]], S.camera));
    keys.append(list, el('p', 'ctl-mouse', n ? S.mouse : S.orbit));
    this.root.append(keys);

    /* touch */
    const pad = el('div', 'ctl-pad');
    if (kind === 'drive' || kind === 'arm') pad.append(this.stick());
    if (ax && (flat || slot.x >= 0 || slot.y >= 0)) {
      const box = el('div', 'ctl-named'), what = flat ? [tr(ax.tip.label, this.lang)] : [['↔', slot.x], ['↕', slot.y]].filter((x) => x[1] >= 0).map(([a, i]) => a + ' ' + name(i));
      box.append(...what.map((t) => el('span', 'ctl-cap', t)), this.stick(flat || slot.x >= 0, flat || slot.y >= 0)); pad.append(box);
    }
    const btns = el('div', 'ctl-btns');
    if (kind === 'arm') {
      if (mode.ik.roll >= 0) btns.append(this.holdBtn('Comma', 'tb', ICON.ccw, S.wl), this.holdBtn('Period', 'tb', ICON.cw, S.wr));
      const col = el('div', 'tb-col'); col.append(this.holdBtn('KeyQ', 'tb', '▲', S.up), this.holdBtn('KeyE', 'tb', '▼', S.down));
      btns.append(col);
      if (input.hasGrip) btns.append(this.tapBtn(null, 'tb tb-main', ICON.grip + `<span>${S.grip}</span>`, null, () => input.grip()));
    } else if (slot.z >= 0) {
      const box = el('div', 'ctl-named ctl-named-r'), col = el('div', 'tb-col'), t = name(slot.z);
      col.append(this.holdBtn('KeyQ', 'tb', '▲', t + ': ' + S.up), this.holdBtn('KeyE', 'tb', '▼', t + ': ' + S.down)); box.append(el('span', 'ctl-cap', t), col); btns.append(box); btns.classList.add('ctl-btns-1');
    } else if (omni) btns.append(this.holdBtn('KeyQ', 'tb', '◀', S.strafe + ': ' + S.left), this.holdBtn('KeyE', 'tb', '▶', S.strafe + ': ' + S.right));
    else if (kind === 'hand') {
      const f = el('div', 'tb-row'); mode.fingers.forEach((x, i) => { const b = this.tapBtn(null, 'tb tb-text', '', null, () => input.finger(i)); b.textContent = tr(x.label, this.lang); f.append(b); });
      pad.classList.add('ctl-pad-wide');
      btns.append(f, this.tapBtn(null, 'tb tb-main', ICON.grip + `<span>${S.fist}</span>`, null, () => input.grip()));
    }
    pad.append(btns); this.root.append(pad);

    /* the picked joint */
    const bar = this.bar = el('div', 'ctl-joint');
    this.barT = el('span', 'ctl-jname'); this.barV = el('output', 'ctl-jval');
    bar.append(this.tapBtn(null, 'tb-s', '‹', S.prev, () => input.pick(input.picked ? input.sel - 1 : n - 1)), this.holdBtn('ArrowLeft', 'tb-s', '−', S.less), this.barT, this.barV,
      this.holdBtn('ArrowRight', 'tb-s', '+', S.more), this.tapBtn(null, 'tb-s', '›', S.next, () => input.pick(input.picked ? input.sel + 1 : 0)));
    if (kind !== 'joints') bar.append(this.tapBtn(null, 'tb-s', '✕', S.close, () => input.pick(-1)));
    this.root.append(bar);
    this.paintJoint();
    this.caps = [...this.root.querySelectorAll('[data-code]')];
  }

  /** h, v: directions that do something; the knob stays on that line. */
  stick(h = true, v = true) {
    const base = el('div', 'ctl-stick'), knob = el('i'); base.append(knob); base.setAttribute('role', 'img'); base.setAttribute('aria-label', this.S.stick);
    for (const c of [...(v ? 'ns' : ''), ...(h ? 'ew' : '')]) base.append(el('b', 'st-' + c));
    let id = null; const s = this.input.stick, drv = this.sim.meta.drive, car = this.input.mode.kind === 'drive' && drv && drv.steer;
    const put = (e) => {
      const r = base.getBoundingClientRect(), R = r.width * 0.36;
      let x = (e.clientX - r.left - r.width / 2) / R, y = (e.clientY - r.top - r.height / 2) / R; if (!h) x = 0; if (!v) y = 0; const n = Math.hypot(x, y);
      if (n > 1) { x /= n; y /= n; }
      knob.style.transform = `translate(${x * R}px,${y * R}px)`;
      const curve = (v) => (Math.abs(v) < 0.12 ? 0 : Math.sign(v) * ((Math.abs(v) - 0.12) / 0.88) ** 1.4);    // fine near the centre
      if (car) { const k = Math.hypot(x, y) / (Math.max(Math.abs(x), Math.abs(y)) || 1); x *= k; y *= k; }      // a corner of the stick: full speed and full lock
      s.x = curve(x); s.y = -curve(y);
    };
    const off = (e) => { if (e.pointerId !== id) return; id = null; s.x = s.y = 0; knob.style.transform = ''; base.classList.remove('on'); };
    base.addEventListener('pointerdown', (e) => { if (id !== null) return; e.preventDefault(); id = e.pointerId; try { base.setPointerCapture(id); } catch (x) { /* synthetic */ }
      if (this.input.picked) this.input.pick(-1); base.classList.add('on'); put(e); });
    base.addEventListener('pointermove', (e) => { if (e.pointerId === id) put(e); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) base.addEventListener(n, off);
    base.addEventListener('contextmenu', (e) => e.preventDefault());
    return base;
  }

  hint(h) {
    this.tip.hidden = !h; if (!h) return;
    this.tip.textContent = h.text; this.tip.style.transform = `translate(${Math.round(h.x)}px,${Math.round(h.y - 44)}px) translateX(-50%)`;
  }

  paintJoint() {
    if (!this.bar) return;
    const { input, sim } = this, show = input.picked || input.mode.kind === 'joints';
    this.bar.hidden = !show; this.root.classList.toggle('has-joint', show); if (!show) return;
    const j = sim.joints.list[input.sel], v = sim.joints.target(input.sel);
    const name = tr(j.label, this.lang), val = valueText(j, v, this.lang);
    if (this.barT.textContent !== name) this.barT.textContent = name;
    if (this.barV.textContent !== val) this.barV.textContent = val;
  }

  /* ---------- first-visit guide ---------- */
  startCoach() {
    clearTimeout(this.coachT);
    const kind = this.input.mode.kind, key = 'pr-sim-guide-' + kind;
    this.step = null; this.showBubble(false);
    if (!this.coachOn || !COACH[kind]) return;
    try { if (localStorage.getItem(key)) return; } catch (e) { /* private mode */ }
    let steps = COACH[kind];
    if (kind === 'arm' && !this.input.hasGrip) steps = steps.filter((s) => s[0] !== 'grip');
    this.step = { key, steps, k: 0 }; this.input.used.clear(); this.paintCoach();
  }
  endCoach() { if (!this.step) return; try { localStorage.setItem(this.step.key, '1'); } catch (e) { /* private mode */ } this.step = null; this.showBubble(false); }
  showBubble(on) { this.bubble.hidden = !on; this.stage.classList.toggle('coaching', on); }
  paintCoach(done) {
    const { step, S, bubble } = this; if (!step) return;
    bubble.textContent = ''; this.showBubble(true);
    const [title, text, touch] = S.coach[step.steps[step.k][0]], ax = this.input.mode.axes;
    const pairs = ax ? (ax.plane.length ? [`W, A, S ${S.or} D`] : [['x', 'A', 'D'], ['y', 'W', 'S']].filter(([k]) => ax.slot[k] >= 0).map(([, a, b]) => `${a} ${S.or} ${b}`)) : [];
    const keys = text.replace('{keys}', pairs.join(', '));
    const h = el('p', 'ctl-coach-h', done ? S.great : title), p = el('p', 'ctl-coach-p', this.touch ? touch : keys);
    const foot = el('div', 'ctl-coach-f'), dots = el('span', 'ctl-dots'); dots.setAttribute('aria-hidden', 'true');
    step.steps.forEach((_, i) => dots.append(el('i', i < step.k + (done ? 1 : 0) ? 'on' : '')));
    const skip = el('button', 'ctl-skip', S.skip); skip.type = 'button'; skip.addEventListener('click', () => this.endCoach());
    foot.append(dots, skip); bubble.append(h, p, foot); bubble.classList.toggle('ok', !!done);
  }
  coachTick() {
    const s = this.step; if (!s || s.wait) return;
    if (!this.input.used.has(s.steps[s.k][1])) return;
    s.wait = true; this.paintCoach(true);
    this.coachT = setTimeout(() => { if (this.step !== s) return; s.wait = false; this.input.used.clear(); if (++s.k >= s.steps.length) this.endCoach(); else this.paintCoach(); }, 900);
  }

  /** Before every physics advance. */
  tick(dt) { this.grab.tick(dt); this.input.tick(dt); }
  /** Every drawn frame. */
  paint() {
    this.paintJoint(); this.coachTick();
    const held = this.input.held;
    for (const b of this.caps) { const c = b.dataset.code, on = held.has(c) || [...held].some((x) => asMove(x) === c && !this.input.byJoint); if (b.classList.contains('down') !== on) b.classList.toggle('down', on); }
  }
}
