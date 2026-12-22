// sim/core — what the visitor steers on a given robot, worked out from the model: "modes" with the same keys on every
// robot (docs/pipeline/sim-controls.md). Pure: no DOM, no three.js.
//   drive   wheels or legs                      WASD go and turn, Q/E sideways (bases that can)
//   arm     one per gripper (xle has two)       WASD move the gripper over the table, Q/E up/down, Space gripper
//   hand    hands with fingers                  Space closes and opens the hand, 1–5 one finger
//   axes    1–3 joints (lab devices, a head)    A/D, W/S, Q/E move one joint each, or WASD the point meta.tip (axes.js)
//   joints  anything else                       ↑/↓ pick a joint, ←/→ move it

/** Closed-hand poses by robot: [finger label, { joint: value }] in the order of keys 1–5 (checked in the browser). */
export const FISTS = {
  orca: [
    [{ cs: 'Palec', en: 'Thumb' }, { right_thumb_abd: 0.6, right_thumb_mcp: 0.6, right_thumb_dip: 0.9 }],
    [{ cs: 'Ukazovák', en: 'Index' }, { right_index_mcp: 1.4, right_index_pip: 1.5 }],
    [{ cs: 'Prostředník', en: 'Middle' }, { right_middle_mcp: 1.4, right_middle_pip: 1.5 }],
    [{ cs: 'Prsteníček', en: 'Ring' }, { right_ring_mcp: 1.4, right_ring_pip: 1.5 }],
    [{ cs: 'Malíček', en: 'Little' }, { right_pinky_mcp: 1.4, right_pinky_pip: 1.5 }]
  ],
  hand: [
    [{ cs: 'Palec', en: 'Thumb' }, { finger4_motor1: 1, finger4_motor2: -1 }],
    [{ cs: 'Ukazovák', en: 'Index' }, { finger1_motor1: 1, finger1_motor2: -1 }],
    [{ cs: 'Prostředník', en: 'Middle' }, { finger2_motor1: 1, finger2_motor2: -1 }],
    [{ cs: 'Prsteníček', en: 'Ring' }, { finger3_motor1: 1, finger3_motor2: -1 }]
  ]
};

const SIDE = { l: { cs: 'Levá ruka', en: 'Left arm' }, r: { cs: 'Pravá ruka', en: 'Right arm' } };
const NAMES = {
  drive: { cs: 'Jízda', en: 'Drive' }, walk: { cs: 'Chůze', en: 'Walk' }, arm: { cs: 'Ruka', en: 'Arm' },
  hand: { cs: 'Prsty', en: 'Fingers' }, axes: { cs: 'Pohyb', en: 'Move' }, joints: { cs: 'Klouby', en: 'Joints' }
};

/** Modes of a model, the first is the one a visitor starts in. joints: names in panel order (Joints.list). */
export function modesOf(meta, joints, canDrive) {
  const out = [], tips = (meta.tasks && meta.tasks.tips) || [];
  if (canDrive) out.push({ kind: 'drive', id: 'drive', label: meta.gait ? NAMES.walk : NAMES.drive });
  const fist = FISTS[meta.id];
  if (fist) out.push({ kind: 'hand', id: 'hand', label: NAMES.hand, fingers: fist.map(([label, pose]) => ({ label, pose })) });
  else tips.forEach((tip, i) => out.push({ kind: 'arm', id: tips.length > 1 ? 'arm' + (i + 1) : 'arm', tip: i, label: tips.length > 1 ? SIDE[i ? 'r' : 'l'] : NAMES.arm }));
  if (!out.length && joints.length) out.push(joints.length <= 3
    ? { kind: 'axes', id: 'axes', label: NAMES.axes } : { kind: 'joints', id: 'joints', label: NAMES.joints });
  return out;
}

/** Mode a mission needs. */
export function modeFor(modes, mission) {
  return modes.find((m) => (mission === 'drive' ? m.kind === 'drive' : m.kind !== 'drive')) || modes[0];
}

const ARROWS = { ArrowUp: 'KeyW', ArrowDown: 'KeyS', ArrowLeft: 'KeyA', ArrowRight: 'KeyD' };
const NAMED = { ' ': 'Space', Spacebar: 'Space', ',': 'Comma', '.': 'Period' };
/** Physical key of an event: the same place on Czech, Russian or French keyboards. Falls back to e.key when a
 *  browser or a virtual keyboard sends no code. */
export function keyCode(e) {
  if (e.code && e.code !== 'Unidentified') return e.code.replace(/^Numpad([0-9])$/, 'Digit$1');
  const k = e.key || '';
  if (NAMED[k]) return NAMED[k];
  if (/^[a-z]$/i.test(k)) return 'Key' + k.toUpperCase();
  if (/^[0-9]$/.test(k)) return 'Digit' + k;
  return k;
}
/** Arrows do what WASD do. */
export const asMove = (code) => ARROWS[code] || code;
export const MOVE_CODES = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'Comma', 'Period']);

/** Camera heading on the floor, MuJoCo xy: { f: away from the viewer, r: to the right }. view: { target, position } three.js. */
export function heading(view) {
  let x = view.target.x - view.position.x, y = -(view.target.z - view.position.z);
  const n = Math.hypot(x, y);
  if (n < 1e-6) { x = 0; y = 1; } else { x /= n; y /= n; }
  return { f: [x, y], r: [y, -x] };
}
