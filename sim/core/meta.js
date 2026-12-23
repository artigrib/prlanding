// sim/core — model contract (sim/models/<id>/meta.json). Pure functions: run in the browser and in node tests.
// The JSON Schema in sim/models/_schema/meta.schema.json describes the same rules for people and editors;
// validateMeta() is what the engine and tests/sim-models.test.mjs actually enforce. docs/pipeline/sim-models.md.

export const CONTRACT_VERSION = 1;
export const LEVELS = ['S1', 'S2', 'S3'];
export const ID_RE = /^[a-z0-9][a-z0-9_-]*$/;

const TOP = ['id', 'version', 'level', 'kinematic', 'name', 'page', 'model', 'files', 'keyframe', 'joints', 'groups', 'tip', 'view', 'render', 'drive', 'gait', 'stand', 'tasks', 'source'];
const JOINT = ['name', 'actuator', 'label', 'group', 'grip'];
const RENDER = ['materials', 'hideBodies', 'floor', 'visual', 'face'];
const VIEW = ['target', 'distance', 'azimuth', 'elevation', 'follow'];
const DRIVE = ['left', 'right', 'omni', 'speed', 'steer'];
const TASKS = ['missions', 'tips', 'cube', 'sample', 'aim', 'lerobot'];
const MISSION_KINDS = ['reach', 'push', 'drive', 'aim'];
const SOURCE = ['cad', 'authors', 'license', 'notice', 'joints'];

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.length > 0;
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** Does the model run MuJoCo's dynamics? S1 models and S3 machines (kinematic: true) only move their joints. */
export const hasPhysics = (meta) => meta.level !== 'S1' && !meta.kinematic;

/** Every actuator a drive block names. */
export const driveActuators = (dr) => [...(dr.left || []), ...(dr.right || []), ...((dr.steer && dr.steer.actuators) || []),
  ...(Array.isArray(dr.omni) ? dr.omni.map((w) => w && w.actuator).filter(Boolean) : [])];

/** Pick the language of a {cs, en} text. */
/** Can the model move sideways (Q/E keys)? Omni wheels, or a gait with a strafe stride. */
export const strafes = (meta) => !!((meta.drive && meta.drive.omni) || (meta.gait && (meta.gait.policy ? meta.gait.policy.speed.strafe > 0 : meta.gait.joints.some((g) => (g.waves || []).some((w) => w.by && w.by.strafe)))));
export const tr = (t, lang) => (t && (t[lang] || t.cs)) || '';

/** gait.policy: a trained walking policy (sim/core/policy.js). */
function policyErrors(g, names, meta, err, extra) {
  const p = g.policy, w = 'gait.policy', pos = (v) => isNum(v) && v > 0;
  extra(g, ['policy', 'yaw'], 'gait');
  if (!hasPhysics(meta) || meta.drive) err.push('gait needs physics (level S2 or S3) and a model without drive');
  if (g.yaw !== undefined && !(isObj(g.yaw) && Object.keys(g.yaw).length === 1 && pos(g.yaw.k))) err.push('gait.yaw with a policy: {k} over 0');
  if (!isObj(p)) { err.push(`${w}: object`); return; }
  extra(p, ['file', 'layers', 'joints', 'base', 'scale', 'dt', 'servo', 'speed', 'least'], w);
  if (!isStr(p.file) || /^[a-z]+:|^\/|\.\./i.test(p.file)) err.push(`${w}.file: URL relative to meta.json`);
  const n = Array.isArray(p.joints) ? p.joints.length : 0;
  if (!n || new Set(p.joints).size !== n) err.push(`${w}.joints: non-empty list, each once`);
  else for (const j of p.joints) if (!names.has(j)) err.push(`${w}.joints: "${j}" is not a panel joint`);
  if (!(Array.isArray(p.base) && p.base.length === n && p.base.every(isNum))) err.push(`${w}.base: one angle per joint`);
  if (!(Array.isArray(p.layers) && p.layers.length > 1 && p.layers.every((v) => Number.isInteger(v) && v > 0) && p.layers[0] === 9 + 3 * n && p.layers.at(-1) === n)) err.push(`${w}.layers: sizes from 9 + 3 per joint to one per joint`);
  for (const k of ['scale', 'dt']) if (!pos(p[k])) err.push(`${w}.${k}: over 0`);
  const nums = (o, keys, must, at) => { if (!isObj(o)) { err.push(`${at}: object`); return; } extra(o, keys, at); for (const k of keys) if ((must || o[k] !== undefined) && !pos(o[k])) err.push(`${at}.${k}: over 0`); };
  nums(p.servo, ['kp', 'kv', 'torque'], true, `${w}.servo`);
  nums(p.speed, ['fwd', 'strafe', 'turn'], false, `${w}.speed`);
  if (isObj(p.speed) && !(pos(p.speed.fwd) && pos(p.speed.turn))) err.push(`${w}.speed: fwd and turn`);
  if (p.least !== undefined) nums(p.least, ['fwd', 'strafe', 'turn'], false, `${w}.least`);
  for (const k of Object.keys(p.least || {})) if (isObj(p.speed) && !(p.least[k] <= p.speed[k])) err.push(`${w}.least.${k}: at most speed.${k}`);
}

/** Check meta.json against the contract (structure only, no MJCF). Returns a list of messages; [] = valid. */
export function validateMeta(meta, folder) {
  const err = [];
  const extra = (o, keys, where) => { for (const k of Object.keys(o)) if (!keys.includes(k)) err.push(`${where}: unknown key "${k}"`); };
  const text = (t, where) => {
    if (!isObj(t)) { err.push(`${where}: must be {cs, en}`); return; }
    extra(t, ['cs', 'en'], where);
    if (!isStr(t.cs) || !isStr(t.en)) err.push(`${where}: needs non-empty cs and en`);
  };
  if (!isObj(meta)) return ['meta.json must be an object'];
  extra(meta, TOP, 'meta');
  if (!isStr(meta.id) || !ID_RE.test(meta.id)) err.push('id: lower-case letters, digits, _ and -');
  else if (folder && meta.id !== folder) err.push(`id "${meta.id}" must equal the folder name "${folder}"`);
  if (meta.version !== CONTRACT_VERSION) err.push(`version must be ${CONTRACT_VERSION}`);
  if (!LEVELS.includes(meta.level)) err.push(`level must be one of ${LEVELS.join(', ')}`);
  const physics = hasPhysics(meta);
  if (meta.kinematic !== undefined && !(meta.kinematic === true && meta.level === 'S3')) err.push('kinematic: true, only at level S3 (S1 never has physics, S2 always)');
  text(meta.name, 'name');
  if (meta.page !== undefined && !(isStr(meta.page) && meta.page.startsWith('/'))) err.push('page: site-relative URL starting with /');
  if (meta.level === 'S3' && !meta.page) err.push('level S3 needs page (the dedicated task page)');

  if (!isObj(meta.files) || !Object.keys(meta.files).length) err.push('files: map of model path -> URL, at least one');
  else {
    for (const [p, u] of Object.entries(meta.files)) {
      if (!isStr(p) || p.startsWith('/') || p.split('/').includes('..')) err.push(`files: bad model path "${p}"`);
      if (!isStr(u) || /^[a-z]+:/i.test(u) || u.startsWith('/')) err.push(`files["${p}"]: URL must be relative to meta.json`);
    }
    if (!isStr(meta.model) || !(meta.model in meta.files)) err.push('model: must name an entry of files');
  }
  if (meta.keyframe !== undefined && !isStr(meta.keyframe)) err.push('keyframe: keyframe name');

  const groups = new Set();
  if (meta.groups !== undefined) {
    if (!Array.isArray(meta.groups)) err.push('groups: array');
    else meta.groups.forEach((g, i) => {
      if (!isObj(g)) { err.push(`groups[${i}]: object`); return; }
      extra(g, ['id', 'label'], `groups[${i}]`);
      if (!isStr(g.id)) err.push(`groups[${i}].id: string`); else if (groups.has(g.id)) err.push(`groups: duplicate "${g.id}"`); else groups.add(g.id);
      text(g.label, `groups[${i}].label`);
    });
  }

  if (!Array.isArray(meta.joints) || (!meta.joints.length && !meta.drive)) err.push('joints: at least one (none allowed only with drive)');
  else {
    const seen = new Set();
    meta.joints.forEach((j, i) => {
      const w = `joints[${i}]`;
      if (!isObj(j)) { err.push(`${w}: object`); return; }
      extra(j, JOINT, w);
      if (!isStr(j.name)) err.push(`${w}.name: MJCF joint name`);
      else if (seen.has(j.name)) err.push(`${w}: duplicate joint "${j.name}"`); else seen.add(j.name);
      text(j.label, `${w}.label`);
      if (j.actuator !== undefined && !isStr(j.actuator)) err.push(`${w}.actuator: string`);
      if (physics && LEVELS.includes(meta.level) && !isStr(j.actuator)) err.push(`${w}: level ${meta.level} needs an actuator for every joint`);
      if (j.group !== undefined && !groups.has(j.group)) err.push(`${w}.group: "${j.group}" is not in groups`);
      if (j.grip !== undefined && typeof j.grip !== 'boolean') err.push(`${w}.grip: boolean`);
    });
  }

  if (meta.tip !== undefined) {
    const t = meta.tip;
    if (!isObj(t) || !isStr(t.body) || !(Array.isArray(t.pos) && t.pos.length === 3 && t.pos.every(isNum))) err.push('tip: { body, pos: [x, y, z], label }');
    else { extra(t, ['body', 'pos', 'label'], 'tip'); text(t.label, 'tip.label'); }
    if ((meta.joints || []).length > 3 || (meta.tasks && meta.tasks.tips)) err.push('tip: for machines with up to three axes; arms name theirs in tasks.tips');
  }
  if (meta.view !== undefined) {
    if (!isObj(meta.view)) err.push('view: object');
    else {
      extra(meta.view, VIEW, 'view');
      const v = meta.view;
      if (v.target !== undefined && !(Array.isArray(v.target) && v.target.length === 3 && v.target.every(isNum))) err.push('view.target: [x, y, z]');
      if (v.distance !== undefined && !(isNum(v.distance) && v.distance > 0)) err.push('view.distance: > 0');
      for (const k of ['azimuth', 'elevation']) if (v[k] !== undefined && !isNum(v[k])) err.push(`view.${k}: number (degrees)`);
      if (v.follow !== undefined && !isStr(v.follow)) err.push('view.follow: body name');
    }
  }
  if (meta.render !== undefined) {
    if (!isObj(meta.render)) err.push('render: object');
    else {
      extra(meta.render, RENDER, 'render');
      const r = meta.render;
      if (r.materials !== undefined) {
        if (!isObj(r.materials)) err.push('render.materials: object');
        else for (const [k, c] of Object.entries(r.materials)) if (!/^#[0-9a-f]{6}$/i.test(c)) err.push(`render.materials["${k}"]: #rrggbb`);
      }
      if (r.hideBodies !== undefined && !(Array.isArray(r.hideBodies) && r.hideBodies.every(isStr))) err.push('render.hideBodies: list of body names');
      if (r.visual !== undefined && !(isStr(r.visual) && /^[\w.-]+\.glb$/.test(r.visual))) err.push('render.visual: a .glb next to meta.json');
      if (r.face !== undefined) {
        const v = r.face, nums = (a, n) => Array.isArray(a) && a.length === n && a.every(isNum);
        if (!isObj(v) || !isStr(v.body) || !nums(v.pos, 3) || !nums(v.size, 2)) err.push('render.face: { body, pos: [x, y, z], size: [w, h] }');
        else extra(v, ['body', 'pos', 'size'], 'render.face');
      }
      if (r.floor !== undefined && typeof r.floor !== 'boolean') err.push('render.floor: boolean');
    }
  }
  if (meta.drive !== undefined) {
    const dr = meta.drive, list = (a) => Array.isArray(a) && a.length > 0 && a.every(isStr);
    if (!isObj(dr)) err.push('drive: object');
    else {
      extra(dr, DRIVE, 'drive');
      if (!physics) err.push('drive needs physics (level S2 or S3)');
      const vec2 = (v) => Array.isArray(v) && v.length === 2 && v.every(isNum);
      if (dr.omni !== undefined) {
        if (dr.left !== undefined || dr.right !== undefined || dr.steer !== undefined) err.push('drive: omni replaces left/right/steer');
        if (!Array.isArray(dr.omni) || dr.omni.length < 3) err.push('drive.omni: at least three wheels');
        else dr.omni.forEach((w, i) => {
          if (!isObj(w)) { err.push(`drive.omni[${i}]: object`); return; }
          extra(w, ['actuator', 'dir', 'pos'], `drive.omni[${i}]`);
          if (!isStr(w.actuator)) err.push(`drive.omni[${i}].actuator: velocity actuator`);
          if (!vec2(w.dir) || !Math.hypot(...w.dir)) err.push(`drive.omni[${i}].dir: [x, y], not zero`);
          if (!vec2(w.pos) || !Math.hypot(...w.pos)) err.push(`drive.omni[${i}].pos: [x, y] in m, not the centre`);
        });
      } else if (!list(dr.left) || !list(dr.right)) err.push('drive.left / drive.right: non-empty lists of velocity actuators (or drive.omni)');
      if (!(isNum(dr.speed) && dr.speed > 0)) err.push('drive.speed: max wheel speed > 0 (rad/s)');
      if (dr.steer !== undefined) {
        if (!isObj(dr.steer)) err.push('drive.steer: object');
        else {
          extra(dr.steer, ['actuators', 'max'], 'drive.steer');
          if (!list(dr.steer.actuators)) err.push('drive.steer.actuators: non-empty list of position actuators');
          if (!(isNum(dr.steer.max) && dr.steer.max > 0)) err.push('drive.steer.max: > 0 (rad)');
        }
      }
      const panel = new Set((meta.joints || []).map((j) => j && j.actuator).filter(Boolean));
      for (const a of driveActuators(dr)) if (panel.has(a)) err.push(`drive: actuator "${a}" is also a panel joint's actuator`);
    }
  }
  if (meta.stand !== undefined && !(meta.stand === true && physics && !meta.drive)) err.push('stand: true, only for legged models with physics (S2, S3)');
  if (meta.gait !== undefined) {
    const g = meta.gait, names = new Set((meta.joints || []).map((j) => j && j.name));
    if (!isObj(g)) err.push('gait: object');
    else if (g.policy !== undefined) policyErrors(g, names, meta, err, extra);
    else {
      extra(g, ['freq', 'yaw', 'joints'], 'gait');
      if (g.yaw !== undefined && !(isObj(g.yaw) && Object.keys(g.yaw).length === 2 && [g.yaw.rate, g.yaw.k].every((v) => isNum(v) && v > 0))) err.push('gait.yaw: {rate, k}, both over 0');
      if (!physics) err.push('gait needs physics (level S2 or S3)');
      if (meta.drive) err.push('gait: a model has wheels (drive) or legs (gait), not both');
      if (!(isNum(g.freq) && g.freq > 0 && g.freq < 10)) err.push('gait.freq: 0–10 Hz');
      if (!Array.isArray(g.joints) || !g.joints.length) err.push('gait.joints: at least one');
      else {
        const seen = new Set();
        g.joints.forEach((x, i) => {
          const w = `gait.joints[${i}]`;
          if (!isObj(x)) { err.push(`${w}: object`); return; }
          extra(x, ['joint', 'base', 'waves', 'fb'], w);
          if (!names.has(x.joint)) err.push(`${w}.joint: "${x.joint}" is not a panel joint`);
          else if (seen.has(x.joint)) err.push(`${w}: "${x.joint}" twice`); else seen.add(x.joint);
          if (!isNum(x.base)) err.push(`${w}.base: number`);
          if (!Array.isArray(x.waves)) err.push(`${w}.waves: list (may be empty)`);
          else x.waves.forEach((v, k) => {
            const wv = `${w}.waves[${k}]`;
            if (!isObj(v)) { err.push(`${wv}: object`); return; }
            extra(v, ['amp', 'phase', 'wave', 'by'], wv);
            for (const n of ['amp', 'phase']) if (!isNum(v[n])) err.push(`${wv}.${n}: number`);
            if (!['sin', 'lift'].includes(v.wave)) err.push(`${wv}.wave: sin or lift`);
            if (v.by !== 'any' && !(isObj(v.by) && Object.keys(v.by).length && Object.entries(v.by).every(([n, c]) => ['fwd', 'strafe', 'turn'].includes(n) && isNum(c)))) err.push(`${wv}.by: "any" or {fwd, strafe, turn}`);
          });
          if (x.fb !== undefined && !(isObj(x.fb) && Object.keys(x.fb).length && Object.entries(x.fb).every(([n, c]) => ['pitch', 'roll', 'dpitch', 'droll'].includes(n) && isNum(c)))) err.push(`${w}.fb: {pitch, roll, dpitch, droll} gains`);
        });
      }
    }
  }
  if (meta.tasks !== undefined) {
    const t = meta.tasks, vec3 = (v) => Array.isArray(v) && v.length === 3 && v.every(isNum);
    if (!isObj(t)) err.push('tasks: object');
    else {
      extra(t, TASKS, 'tasks');
      if (meta.level !== 'S3') err.push('tasks needs level S3');
      if (!(Array.isArray(t.missions) && t.missions.length && t.missions.every((k) => MISSION_KINDS.includes(k)) && new Set(t.missions).size === t.missions.length)) {
        err.push(`tasks.missions: non-empty list of ${MISSION_KINDS.join(', ')}`);
      } else {
        if (t.missions.includes('drive') && !meta.drive && !meta.gait) err.push('tasks.missions: drive needs a drive or gait block');
        if (t.missions.some((k) => k === 'reach' || k === 'push') && !(Array.isArray(t.tips) && t.tips.length)) err.push('tasks.tips: reach and push need at least one tip');
        if (t.missions.includes('aim') !== (t.aim !== undefined)) err.push('tasks.aim: the block and the mission go together');
        if (!physics && t.missions.some((k) => k !== 'aim')) err.push('tasks.missions: without physics (kinematic) only aim');
      }
      if (t.tips !== undefined) {
        if (!Array.isArray(t.tips)) err.push('tasks.tips: array');
        else t.tips.forEach((p, i) => {
          if (!isObj(p)) { err.push(`tasks.tips[${i}]: object`); return; }
          extra(p, ['body', 'pos'], `tasks.tips[${i}]`);
          if (!isStr(p.body)) err.push(`tasks.tips[${i}].body: body name`);
          if (!vec3(p.pos)) err.push(`tasks.tips[${i}].pos: [x, y, z] in m (body frame)`);
        });
      }
      if (t.aim !== undefined) {
        const a = t.aim, joint = (n) => (meta.joints || []).some((j) => j && j.name === n);
        if (!isObj(a)) err.push('tasks.aim: object');
        else {
          extra(a, ['name', 'goal', 'task', 'point', 'focus'], 'tasks.aim');
          text(a.name, 'tasks.aim.name'); text(a.goal, 'tasks.aim.goal');
          if (!isStr(a.task)) err.push('tasks.aim.task: English sentence for the dataset');
          if (a.point === undefined && a.focus === undefined) err.push('tasks.aim: needs point or focus');
          if (a.point !== undefined) {
            if (!isObj(a.point) || !isStr(a.point.body) || !vec3(a.point.pos) || !(isNum(a.point.near) && a.point.near > 0) || !(a.point.look === undefined || a.point.look === true)) err.push('tasks.aim.point: { body, pos: [x, y, z], near > 0, look?: true } (m)');
            else extra(a.point, ['body', 'pos', 'near', 'look'], 'tasks.aim.point');
          }
          if (a.focus !== undefined) {
            const f = a.focus;
            if (!isObj(f) || !isObj(f.joints) || !Object.keys(f.joints).length || !Object.entries(f.joints).every(([n, w]) => joint(n) && isNum(w) && w) || !(isNum(f.near) && f.near > 0)) err.push('tasks.aim.focus: { joints: {panel joint: weight}, near > 0 } (m)');
            else extra(f, ['joints', 'near'], 'tasks.aim.focus');
          }
        }
      }
      if (t.sample !== undefined && t.sample !== 'physics') err.push('tasks.sample: "physics" or absent');
      if (t.cube !== undefined && !(isNum(t.cube) && t.cube >= 0.005 && t.cube <= 0.05)) err.push('tasks.cube: half size 0.005–0.05 m');
      const lr = t.lerobot;
      if (!isObj(lr)) err.push('tasks.lerobot: {robot_type, joints, base?}');
      else {
        extra(lr, ['robot_type', 'joints', 'base'], 'tasks.lerobot');
        if (!(isStr(lr.robot_type) && /^[a-z0-9_]+$/.test(lr.robot_type))) err.push('tasks.lerobot.robot_type: LeRobot robot name');
        const names = new Set((meta.joints || []).map((j) => j && j.name));
        if (!isObj(lr.joints) || (!Object.keys(lr.joints).length && !lr.base)) err.push('tasks.lerobot.joints: {MJCF joint: LeRobot motor} (may be empty only with base)');
        else {
          const motors = Object.values(lr.joints);
          for (const [j, mo] of Object.entries(lr.joints)) {
            if (!names.has(j)) err.push(`tasks.lerobot.joints: "${j}" is not a panel joint`);
            if (!(isStr(mo) && /^[a-z0-9_]+$/.test(mo))) err.push(`tasks.lerobot.joints["${j}"]: motor name`);
          }
          if (new Set(motors).size !== motors.length) err.push('tasks.lerobot.joints: duplicate motor names');
        }
        if (lr.base !== undefined) {
          if (!meta.drive && !meta.gait) err.push('tasks.lerobot.base needs a drive or gait block');
          if (!(isObj(lr.base) && ['x', 'y', 'theta'].every((k) => isNum(lr.base[k]) && lr.base[k] >= 0))) err.push('tasks.lerobot.base: {x, y (m/s), theta (deg/s)} >= 0');
          else {
            extra(lr.base, ['x', 'y', 'theta', 'forward'], 'tasks.lerobot.base');
            const f = lr.base.forward;
            if (f !== undefined && !(Array.isArray(f) && f.length === 2 && f.every(isNum) && Math.hypot(...f) > 0)) err.push('tasks.lerobot.base.forward: [x, y] heading in the body frame, not zero');
          }
        }
      }
    }
  }
  if (!isObj(meta.source)) err.push('source: {cad, authors, license, notice}');
  else {
    extra(meta.source, SOURCE, 'source');
    for (const k of ['cad', 'authors', 'license', 'notice']) if (!isStr(meta.source[k])) err.push(`source.${k}: required`);
  }
  return err;
}

/**
 * Check meta against the compiled MuJoCo model: every joint exists and is a hinge or slide, every actuator exists and
 * drives that joint, the keyframe and hidden bodies exist. Returns messages; [] = consistent.
 */
export function checkModel(meta, mj, m) {
  const err = [];
  const O = mj.mjtObj;
  const id = (type, name) => mj.mj_name2id(m, O[type].value, name);
  const en = (e, k, v) => (mj[e] && mj[e][k] ? mj[e][k].value : v);
  const HINGE = en('mjtJoint', 'mjJNT_HINGE', 3), SLIDE = en('mjtJoint', 'mjJNT_SLIDE', 2);
  const TRN_JOINT = en('mjtTrn', 'mjTRN_JOINT', 0);
  for (const j of meta.joints || []) {
    const ji = id('mjOBJ_JOINT', j.name);
    if (ji < 0) { err.push(`joint "${j.name}" is not in the MJCF`); continue; }
    const t = m.jnt_type[ji];
    if (t !== HINGE && t !== SLIDE) err.push(`joint "${j.name}" must be hinge or slide`);
    if (!m.jnt_limited[ji]) err.push(`joint "${j.name}" has no range (limits are part of the contract)`);
    if (j.actuator) {
      const ai = id('mjOBJ_ACTUATOR', j.actuator);
      if (ai < 0) err.push(`actuator "${j.actuator}" is not in the MJCF`);
      else if (m.actuator_trntype[ai] !== TRN_JOINT || m.actuator_trnid[2 * ai] !== ji) err.push(`actuator "${j.actuator}" does not drive joint "${j.name}"`);
    }
  }
  // a panel joint must not be driven by a joint equality (S1 overwrites it with the follow rule)
  const EQ_JOINT = en('mjtEq', 'mjEQ_JOINT', 2);
  for (let e = 0; e < m.neq; e++) {
    if (m.eq_type[e] !== EQ_JOINT) continue;
    const j = (meta.joints || []).find((x) => id('mjOBJ_JOINT', x.name) === m.eq_obj1id[e]);
    if (j) err.push(`joint "${j.name}" is joint1 of a joint equality (a follower): list the joint it follows instead`);
  }
  if (meta.view && meta.view.follow && id('mjOBJ_BODY', meta.view.follow) < 0) err.push(`view.follow: body "${meta.view.follow}" is not in the MJCF`);
  if (meta.drive) {
    const dr = meta.drive;
    const acts = driveActuators(dr);
    for (const a of acts) {
      const ai = id('mjOBJ_ACTUATOR', a);
      if (ai < 0) err.push(`drive: actuator "${a}" is not in the MJCF`);
      else if (m.actuator_trntype[ai] !== TRN_JOINT) err.push(`drive: actuator "${a}" must drive a joint`);
    }
  }
  for (const t of (meta.tasks && meta.tasks.tips) || []) if (id('mjOBJ_BODY', t.body) < 0) err.push(`tasks.tips: body "${t.body}" is not in the MJCF`);
  const aim = meta.tasks && meta.tasks.aim;
  if (aim && aim.point && id('mjOBJ_BODY', aim.point.body) < 0) err.push(`tasks.aim.point: body "${aim.point.body}" is not in the MJCF`);
  for (const n of Object.keys((aim && aim.focus && aim.focus.joints) || {})) { const ji = id('mjOBJ_JOINT', n); if (ji >= 0 && m.jnt_type[ji] !== SLIDE) err.push(`tasks.aim.focus: joint "${n}" must be a slide`); }
  if (meta.tip && id('mjOBJ_BODY', meta.tip.body) < 0) err.push(`tip: body "${meta.tip.body}" is not in the MJCF`);
  const face = meta.render && meta.render.face;
  if (face && id('mjOBJ_BODY', face.body) < 0) err.push(`render.face: body "${face.body}" is not in the MJCF`);
  if (meta.keyframe && id('mjOBJ_KEY', meta.keyframe) < 0) err.push(`keyframe "${meta.keyframe}" is not in the MJCF`);
  for (const b of (meta.render && meta.render.hideBodies) || []) if (id('mjOBJ_BODY', b) < 0) err.push(`render.hideBodies: body "${b}" is not in the MJCF`);
  for (const mat of Object.keys((meta.render && meta.render.materials) || {})) if (id('mjOBJ_MATERIAL', mat) < 0) err.push(`render.materials: material "${mat}" is not in the MJCF`);
  return err;
}
