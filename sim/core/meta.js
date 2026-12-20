// sim/core — model contract (sim/models/<id>/meta.json). Pure functions: run in the browser and in node tests.
// The JSON Schema in sim/models/_schema/meta.schema.json describes the same rules for people and editors;
// validateMeta() is what the engine and tests/sim-models.test.mjs actually enforce. docs/pipeline/sim-models.md.

export const CONTRACT_VERSION = 1;
export const LEVELS = ['S1', 'S2', 'S3'];
export const ID_RE = /^[a-z0-9][a-z0-9_-]*$/;

const TOP = ['id', 'version', 'level', 'name', 'page', 'model', 'files', 'keyframe', 'joints', 'groups', 'view', 'render', 'drive', 'source'];
const JOINT = ['name', 'actuator', 'label', 'group', 'grip'];
const RENDER = ['materials', 'hideBodies', 'floor'];
const VIEW = ['target', 'distance', 'azimuth', 'elevation', 'follow'];
const DRIVE = ['left', 'right', 'omni', 'speed', 'steer'];
const SOURCE = ['cad', 'authors', 'license', 'notice', 'joints'];

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.length > 0;
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** Every actuator a drive block names. */
export const driveActuators = (dr) => [...(dr.left || []), ...(dr.right || []), ...((dr.steer && dr.steer.actuators) || []),
  ...(Array.isArray(dr.omni) ? dr.omni.map((w) => w && w.actuator).filter(Boolean) : [])];

/** Pick the language of a {cs, en} text. */
export const tr = (t, lang) => (t && (t[lang] || t.cs)) || '';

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
      if ((meta.level === 'S2' || meta.level === 'S3') && !isStr(j.actuator)) err.push(`${w}: level ${meta.level} needs an actuator for every joint`);
      if (j.group !== undefined && !groups.has(j.group)) err.push(`${w}.group: "${j.group}" is not in groups`);
      if (j.grip !== undefined && typeof j.grip !== 'boolean') err.push(`${w}.grip: boolean`);
    });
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
      if (r.floor !== undefined && typeof r.floor !== 'boolean') err.push('render.floor: boolean');
    }
  }
  if (meta.drive !== undefined) {
    const dr = meta.drive, list = (a) => Array.isArray(a) && a.length > 0 && a.every(isStr);
    if (!isObj(dr)) err.push('drive: object');
    else {
      extra(dr, DRIVE, 'drive');
      if (meta.level === 'S1') err.push('drive needs physics (level S2 or S3)');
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
  if (meta.keyframe && id('mjOBJ_KEY', meta.keyframe) < 0) err.push(`keyframe "${meta.keyframe}" is not in the MJCF`);
  for (const b of (meta.render && meta.render.hideBodies) || []) if (id('mjOBJ_BODY', b) < 0) err.push(`render.hideBodies: body "${b}" is not in the MJCF`);
  for (const mat of Object.keys((meta.render && meta.render.materials) || {})) if (id('mjOBJ_MATERIAL', mat) < 0) err.push(`render.materials: material "${mat}" is not in the MJCF`);
  return err;
}
