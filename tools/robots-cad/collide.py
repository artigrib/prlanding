#!/usr/bin/env python3
"""Self-collision for the models of sim/models/: links stop against each other instead of passing through.

  pip install -r tools/robots-cad/requirements-collide.txt        (node is needed too: it unpacks visual.glb)
  python3 tools/robots-cad/collide.py <id>...                     rewrite the self-collision part of robot.xml
  python3 tools/robots-cad/collide.py --limits <id> [joint...]    how deep neighbouring links cut into each other over
                                                                  the joint's range (mm), to choose "range" in the rules

What it adds to robot.xml, and nothing else (run it again after cad2mjcf.py; it first removes what it added before):
  - every link split into convex pieces (V-HACD) of the shape the visitor sees (visual.glb), as geoms of class "self":
    group 4, contype and conaffinity 4, so they meet only each other. Floor and cube keep the "collision" geoms, and
    a gait tuned on those walks as before. Wheels are cylinders.
  - <exclude> for links joined by a joint (their shapes overlap in the bearing; "range" stops them) and for links that
    touch in the start pose or are geared together. The pieces of the latter that are apart there still collide, as explicit <pair>s.
Pieces are coarser than the CAD. A pair of pieces that mostly reports contact where the CAD has a gap (checked on
simulated random poses) is left out, so a joint is not blocked by air.
"""
import argparse
import json
import os
import re
import subprocess
import sys

import igl
import mujoco
import numpy as np
import vhacdx

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MODELS = os.path.join(REPO, 'sim', 'models')
HULLS, VERTS = 10, 20            # pieces per link, vertices per piece
SMALL = 0.012                    # m: smaller links (pins, ball joints) get no pieces
NEAR = 0.001                     # m: pieces closer than this in the start pose count as touching
POSES = 60                       # random poses for the check against the CAD
SOLREF, SOLIMP = '0.006 1', '0.95 0.99 0.001'
MARK = 'self_'
NOTE = 'Convex pieces for contact between the links added from visual.glb by tools/robots-cad/collide.py.'
HINGE, SLIDE = 3, 2


def quat2mat(q):
    r = np.zeros(9)
    mujoco.mju_quat2Mat(r, np.asarray(q, float))
    return r.reshape(3, 3)


def strip(xml):
    """robot.xml without the lines an earlier run added."""
    keep = [l for l in xml.split('\n') if not re.search(r'"self"|"' + MARK + r'|<!-- self-collision', l)]
    return re.sub(r'\n  <contact>\n  </contact>', '', '\n'.join(keep))


def read_visual(folder):
    """mesh name -> (V, F) of visual.glb, in the frame of the .msh files."""
    p = os.path.join(folder, 'visual.glb')
    if not os.path.exists(p):
        return {}
    js = ("import { readVisual } from " + json.dumps('file://' + os.path.join(REPO, 'tests', 'sim-glb.mjs')) + ";"
          "const o = {}; for (const [n, { P, I }] of await readVisual(process.argv[1])) o[n] = [Array.from(P, (x) => +x.toFixed(7)), Array.from(I)];"
          "process.stdout.write(JSON.stringify(o));")
    out = subprocess.run(['node', '--no-warnings', '--input-type=module', '-e', js, p], check=True, capture_output=True).stdout
    return {n: (np.array(P).reshape(-1, 3), np.array(I, np.int64).reshape(-1, 3)) for n, (P, I) in json.loads(out).items()}


def primitive(t, s):
    """Triangles of a drawn box, cylinder, capsule, sphere or ellipsoid (as a hull of points)."""
    from scipy.spatial import ConvexHull
    if t == mujoco.mjtGeom.mjGEOM_BOX:
        P = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]) * s
    else:
        a, b = np.meshgrid(np.linspace(0, 2 * np.pi, 24, endpoint=False), np.linspace(-np.pi / 2, np.pi / 2, 13))
        P = np.stack([np.cos(a) * np.cos(b), np.sin(a) * np.cos(b), np.sin(b)], -1).reshape(-1, 3)
        if t == mujoco.mjtGeom.mjGEOM_CYLINDER:
            c = np.linspace(0, 2 * np.pi, 32, endpoint=False)
            P = np.array([[s[0] * np.cos(x), s[0] * np.sin(x), z] for x in c for z in (-s[1], s[1])])
        elif t == mujoco.mjtGeom.mjGEOM_CAPSULE:
            P = P * s[0] + np.sign(P[:, 2:]) * [0, 0, s[1]]
        elif t == mujoco.mjtGeom.mjGEOM_ELLIPSOID:
            P = P * s
        else:
            P = P * s[0]
    h = ConvexHull(P)
    F = h.simplices.copy()
    n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    F[(n * h.equations[:, :3]).sum(1) < 0] = F[(n * h.equations[:, :3]).sum(1) < 0][:, ::-1]
    return P, F.astype(np.int64)


class Robot:
    def __init__(self, rid):
        self.id, self.folder = rid, os.path.join(MODELS, rid)
        self.path = os.path.join(self.folder, 'robot.xml')
        with open(self.path) as f:
            self.source = f.read()
        self.xml = strip(self.source)
        with open(os.path.join(self.folder, 'meta.json')) as f:
            self.meta = json.load(f)
        rules = os.path.join(REPO, 'tools', 'robots-cad', rid + '-joints.json')
        self.pieces = {}                 # links[].pieces of the rules: more than HULLS for a housing with links inside
        if os.path.exists(rules):
            with open(rules) as f:
                self.pieces = {l['name']: l['pieces'] for l in json.load(f).get('links', []) if 'pieces' in l}
        self.m = self.compile(self.xml)
        self.shapes = self.drawn()

    def compile(self, xml):
        tmp = os.path.join(self.folder, '.collide.xml')
        with open(tmp, 'w') as f:
            f.write(xml)
        try:
            return mujoco.MjModel.from_xml_path(tmp)
        finally:
            os.remove(tmp)

    def drawn(self):
        """body -> (V, F): everything drawn on it, body frame."""
        m, vis, parts = self.m, read_visual(self.folder), {}
        for g in range(m.ngeom):
            t = m.geom_type[g]
            if m.geom_group[g] > 2 or m.geom_bodyid[g] == 0 or t in (mujoco.mjtGeom.mjGEOM_PLANE, mujoco.mjtGeom.mjGEOM_HFIELD):
                continue
            if t == mujoco.mjtGeom.mjGEOM_MESH:
                k = m.geom_dataid[g]
                name = m.mesh(k).name
                if name in vis:
                    V, F = vis[name]
                    V = (V - m.mesh_pos[k]) @ quat2mat(m.mesh_quat[k])      # MuJoCo keeps meshes in their inertia frame
                else:
                    a, n = m.mesh_vertadr[k], m.mesh_vertnum[k]
                    V = m.mesh_vert[a:a + n]
                    a, n = m.mesh_faceadr[k], m.mesh_facenum[k]
                    F = m.mesh_face[a:a + n].astype(np.int64)
            else:
                V, F = primitive(t, m.geom_size[g])
            parts.setdefault(int(m.geom_bodyid[g]), []).append((np.asarray(V) @ quat2mat(m.geom_quat[g]).T + m.geom_pos[g], F))
        out = {}
        for b, L in parts.items():
            n = np.cumsum([0] + [len(V) for V, _ in L])
            out[b] = (np.concatenate([V for V, _ in L]), np.concatenate([F + k for (_, F), k in zip(L, n)]))
        return out

    def wheel_axis(self, b):
        """Axis (body frame) of a body that turns without end: a wheel."""
        m = self.m
        if m.body_jntnum[b] != 1:
            return None
        j = m.body_jntadr[b]
        return m.jnt_axis[j] if m.jnt_type[j] == HINGE and not m.jnt_limited[j] else None

    def start(self):
        d = mujoco.MjData(self.m)
        if self.meta.get('keyframe'):
            mujoco.mj_resetDataKeyframe(self.m, d, self.m.key(self.meta['keyframe']).id)
        mujoco.mj_forward(self.m, d)
        return d


def pieces(V, F, n=HULLS):
    s = np.ptp(V, 0).max()
    out = vhacdx.compute_vhacd(V / s, np.c_[np.full(len(F), 3), F].astype(np.uint32).ravel(), maxConvexHulls=n, resolution=100000 if n == HULLS else 400000,
                               minimumVolumePercentErrorAllowed=1.0, maxRecursionDepth=10, shrinkWrap=True, fillMode='flood',
                               maxNumVerticesPerCH=VERTS, asyncACD=False, minEdgeLength=2, findBestPlane=False)
    return [np.asarray(v) * s for v, _ in out if len(v) >= 4 and np.ptp(np.asarray(v) * s, 0).min() > 0.0005]


def depth(X, V, F):
    """How deep points X are inside the solid (V, F), 0 outside. The solid may be several overlapping shells."""
    lo, hi, out = V.min(0), V.max(0), np.zeros(len(X))
    i = np.nonzero(((X > lo) & (X < hi)).all(1))[0]
    if len(i):
        out[i] = np.maximum(0, -igl.signed_distance(X[i], V, F, sign_type=igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)[0])
    return out


def sample(V, F, n, seed=1):
    r = np.random.default_rng(seed)
    T = V[F]
    a = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1)
    k = r.choice(len(F), n, p=a / a.sum())
    u, v = r.random((2, n))
    f = u + v > 1
    u[f], v[f] = 1 - u[f], 1 - v[f]
    return T[k, 0] + u[:, None] * (T[k, 1] - T[k, 0]) + v[:, None] * (T[k, 2] - T[k, 0])


def overlap(A, XA, B, XB, R, t):
    """CAD penetration (m) of solid A into B; (R, t) maps A's frame into B's. The 4th deepest sample: one stray point
    of a mesh is not a collision."""
    x = np.r_[depth(XA @ R.T + t, *B), depth((XB - t) @ R, *A)]
    return float(np.sort(x)[-4])


def relative(d, a, b):
    Ra, Rb = d.xmat[a].reshape(3, 3), d.xmat[b].reshape(3, 3)
    return Rb.T @ Ra, Rb.T @ (d.xpos[a] - d.xpos[b])


def follow(m, d):
    """Joint equalities (gears, parallelogram links) by hand: nothing integrates them on S1 (Joints.applyFollowers)."""
    for _ in range(2):
        for e in range(m.neq):
            if m.eq_type[e] == mujoco.mjtEq.mjEQ_JOINT and m.eq_active0[e]:
                a, b = (m.jnt_qposadr[i] if i >= 0 else -1 for i in (m.eq_obj1id[e], m.eq_obj2id[e]))
                x = d.qpos[b] - m.qpos0[b] if b >= 0 else 0
                d.qpos[a] = m.qpos0[a] + np.polyval(m.eq_data[e][:5][::-1], x)


def still(meta):
    """No dynamics: S1 models and S3 machines (kinematic: true) only move their joints."""
    return meta['level'] == 'S1' or meta.get('kinematic', False)


def poses(R):
    """Random reachable poses: joint targets simulated without self-collision (without physics: set directly)."""
    m, r = R.m, np.random.default_rng(3)
    names = [(j['name'], j.get('actuator')) for j in R.meta['joints']] + [(None, a) for a in R.meta.get('drive', {}).get('steer', {}).get('actuators', [])]
    d = R.start()
    for _ in range(POSES):
        for j, a in names:
            if a and not still(R.meta):
                i = m.actuator(a).id
                lo, hi = m.actuator_ctrlrange[i]
                d.ctrl[i] = r.uniform(lo, hi)
            else:
                i = m.joint(j).id
                d.qpos[m.jnt_qposadr[i]] = r.uniform(*m.jnt_range[i])
        if still(R.meta):
            follow(m, d)
            mujoco.mj_forward(m, d)
        else:
            free = m.njnt and m.jnt_type[0] == 0
            if free:                                 # a tumbling robot is no pose to learn from
                q = R.start().qpos[:7]
            for _ in range(int(0.5 / m.opt.timestep)):
                if free:
                    d.qpos[:7] = q + [0, 0, 0.3, 0, 0, 0, 0]
                    d.qvel[:6] = 0
                mujoco.mj_step(m, d)
            mujoco.mj_forward(m, d)
        yield d.qpos.copy()


def fmt(a, nd=5):
    return ' '.join(f'{x:.{nd}f}'.rstrip('0').rstrip('.').replace('-0', '0') if abs(x) < 10 ** -nd else f'{x:.{nd}f}'.rstrip('0').rstrip('.') for x in a)


def collide(rid):
    R = Robot(rid)
    m = R.m
    weld = m.body_weldid
    hulls = {}
    for b, (V, F) in R.shapes.items():
        if np.ptp(V, 0).max() < SMALL:
            continue
        a = R.wheel_axis(b)
        if a is not None:                            # a wheel is a cylinder around its axle, whatever its angle
            h, rad = V @ a, np.linalg.norm(V - np.outer(V @ a, a), axis=1)
            c = (h.min() + h.max()) / 2
            hulls[b] = [('cylinder', rad.max(), np.ptp(h) / 2, a * c, a)]
        else:
            hulls[b] = [('mesh', v) for v in pieces(V, F, R.pieces.get(m.body(b).name, HULLS))]
    body = lambda b: re.sub(r'[^A-Za-z0-9]+', '_', m.body(b).name)

    def write(drop=(), excluded=(), pairs=()):
        """robot.xml with the pieces; drop: pieces left out."""
        assets, geoms = [], {}
        for b, L in hulls.items():
            for k, h in enumerate(L):
                n = f'{MARK}{body(b)}_{k}'
                if n in drop:
                    continue
                if h[0] == 'mesh':
                    assets.append(f'    <mesh name="{n}" vertex="{fmt(h[1].ravel())}"/>')
                    geoms.setdefault(b, []).append(f'<geom name="{n}" class="self" mesh="{n}"/>')
                else:
                    geoms.setdefault(b, []).append(f'<geom name="{n}" class="self" type="cylinder" size="{fmt([h[1], h[2]])}" pos="{fmt(h[3])}" zaxis="{fmt(h[4])}"/>')
        out, stack = [], []
        names = {m.body(b).name: b for b in range(1, m.nbody)}
        lines = R.xml.split('\n')
        default = next(i for i, l in enumerate(lines) if re.match(r'\s*<worldbody', l))
        # class and pieces: in blocks of their own before the worldbody (MuJoCo merges repeated sections)
        cls = ['  <!-- self-collision: tools/robots-cad/collide.py -->',
               f'  <default><default class="self"><geom type="mesh" contype="4" conaffinity="4" group="4" condim="1" solref="{SOLREF}" solimp="{SOLIMP}" mass="0" rgba="1 0.5 0 0.4"/></default></default>']
        for i, l in enumerate(lines):
            if i == default:
                out += cls
                out += [a.replace('    <mesh', '  <asset><mesh') + '</asset>' for a in assets]
            t = re.match(r'\s*<body name="([^"]*)"', l)
            if t:
                stack.append(names[t[1]])
            if re.match(r'\s*</body>', l):
                b = stack.pop()
                pad = re.match(r'\s*', l)[0] + '  '
                out += [pad + g for g in geoms.get(b, [])]
            if re.match(r'\s*</mujoco>', l) and (excluded or pairs):
                out += [f'  <contact><exclude name="{MARK}x{i}" body1="{m.body(a).name}" body2="{m.body(b).name}"/></contact>' for i, (a, b) in enumerate(excluded)]
                out += [f'  <contact><pair name="{MARK}p{i}" geom1="{a}" geom2="{b}" condim="1" solref="{SOLREF}" solimp="{SOLIMP}"/></contact>' for i, (a, b) in enumerate(pairs)]
            out.append(l)
        return '\n'.join(out)

    # links joined by a joint, directly: the joint's range stops them, not contact
    joined = set()
    for b in hulls:
        p = m.body_parentid[weld[b]]
        joined |= {tuple(sorted((int(b), int(x)))) for x in hulls if weld[x] == weld[p] or weld[x] == weld[b]}
    # links moved together by joint equalities (a gripper's gears and fingers) meet only where their maker wanted it
    root = {}
    find = lambda j: find(root[j]) if root.get(j, j) != j else j
    for e in range(m.neq):
        if m.eq_type[e] == mujoco.mjtEq.mjEQ_JOINT and m.eq_obj2id[e] >= 0:
            root[find(int(m.eq_obj1id[e]))] = find(int(m.eq_obj2id[e]))
    drive = {b: find(int(m.body_jntadr[b])) for b in hulls if m.body_jntnum[b] == 1}
    joined |= {(a, b) for a in drive for b in drive if a < b and drive[a] == drive[b]}
    joined = {p for p in joined if p[0] != p[1]}
    have = {tuple(sorted((int(a), int(b)))) for a, b in zip(m.exclude_signature >> 16, m.exclude_signature & 0xffff)}   # the authors' own

    M = R.compile(write())
    D = mujoco.MjData(M)
    key = R.meta.get('keyframe')
    q0 = R.start().qpos.copy()
    gs = [g for g in range(M.ngeom) if M.geom(g).name.startswith(MARK)]
    by = {}
    for g in gs:
        by.setdefault(int(M.geom_bodyid[g]), []).append(g)
    bodies = sorted(by)
    todo = [(a, b) for i, a in enumerate(bodies) for b in bodies[i + 1:] if (a, b) not in joined and (a, b) not in have]

    def close(reach):
        """piece pairs closer than reach in D's pose: (g1, g2) -> distance"""
        out = {}
        for a, b in todo:
            for g in by[a]:
                for h in by[b]:
                    if np.linalg.norm(D.geom_xpos[g] - D.geom_xpos[h]) < M.geom_rbound[g] + M.geom_rbound[h] + reach:
                        x = mujoco.mj_geomDistance(M, D, g, h, reach, None)
                        if x < reach:
                            out[g, h] = x
        return out
    D.qpos[:] = q0
    mujoco.mj_forward(M, D)
    touching = set(close(NEAR))
    X = {b: sample(*R.shapes[b], 1500) for b in bodies}
    # nested in the CAD already (a flange inside a fork): only deeper than that is a collision
    nested = {(a, b): overlap(R.shapes[a], X[a], R.shapes[b], X[b], *relative(D, a, b)) for a, b in todo}
    hits, wrong, deepest = {}, {}, {}
    for q in poses(R):
        D.qpos[:] = q
        mujoco.mj_forward(M, D)
        seen = {}
        for (g, h), x in close(0.0).items():
            if x > -0.002 or (g, h) in touching:
                continue
            a, b = int(M.geom_bodyid[g]), int(M.geom_bodyid[h])
            if (a, b) not in seen:
                seen[a, b] = overlap(R.shapes[a], X[a], R.shapes[b], X[b], *relative(D, a, b)) - nested[a, b]
                deepest[a, b] = max(deepest.get((a, b), 0), seen[a, b])
            hits[g, h] = hits.get((g, h), 0) + 1
            wrong[g, h] = wrong.get((g, h), 0) + (seen[a, b] < 0.0005)
    # contact where the CAD has a gap, more often than not
    false = {p for p, n in hits.items() if wrong[p] > 0.5 * n and n > 1}
    skip = touching | false
    part = {tuple(sorted((int(M.geom_bodyid[g]), int(M.geom_bodyid[h])))) for g, h in skip}
    pairs = [(M.geom(g).name, M.geom(h).name) for a, b in sorted(part) for g in by[a] for h in by[b] if (g, h) not in skip]
    used = {b for p in todo if p not in part for b in p}
    paired = {n for p in pairs for n in p}
    drop = {M.geom(g).name for g in gs if int(M.geom_bodyid[g]) not in used and M.geom(g).name not in paired}
    alive = {b for b in by if any(M.geom(g).name not in drop for g in by[b])}
    excluded = sorted(p for p in joined | part if p[0] in alive and p[1] in alive)
    xml = write(drop, excluded, pairs)
    N = R.compile(xml)
    with open(R.path, 'w') as f:
        f.write(xml)
    notice = os.path.join(MODELS, rid, 'NOTICE.txt')
    if os.path.exists(notice):
        with open(notice) as f:
            text = f.read()
        if NOTE not in text:       # the licences ask to say what was changed
            with open(notice, 'w') as f:
                f.write(re.sub(r'(?m)^Modified ', NOTE + '\nModified ', text, count=1))
    print(f'{rid}: {len(gs) - len(drop)} pieces on {len(alive)} links, {len(todo) - len(part)} link pairs collide, {len(part)} partly '
          f'({len(pairs)} piece pairs), {len(false)} false piece pairs dropped; without it links cut up to '
          f'{max(deepest.values(), default=0) * 1000:.0f} mm into each other; robot.xml {len(R.source) // 1000} -> {len(xml) // 1000} kB', flush=True)
    assert N.nq == m.nq


def limits(rid, only):
    """Neighbouring links have no contact between them, so a joint's range must end where the CAD parts meet."""
    R = Robot(rid)
    m, d = R.m, R.start()
    for j in range(m.njnt):
        name = m.joint(j).name
        if m.jnt_type[j] not in (HINGE, SLIDE) or not m.jnt_limited[j] or (only and name not in only):
            continue
        c = int(m.jnt_bodyid[j])
        p = next((b for b in R.shapes if m.body_weldid[b] == m.body_weldid[m.body_parentid[c]]), None)
        if c not in R.shapes or p is None:
            continue
        # a wheel on the moving link belongs to it: its shape does not depend on its own angle
        group = [c] + [b for b in R.shapes if m.body_parentid[b] == c and R.wheel_axis(b) is not None]
        adr, (lo, hi), k = m.jnt_qposadr[j], m.jnt_range[j], (57.29578 if m.jnt_type[j] == HINGE else 1000)
        X = {b: sample(*R.shapes[b], 4000) for b in group + [p]}
        q0, row = d.qpos[adr], []
        for q in np.linspace(lo, hi, 19):
            d.qpos[adr] = q
            mujoco.mj_kinematics(m, d)
            row.append(f'{q * k:.0f}:{max(overlap(R.shapes[b], X[b], R.shapes[p], X[p], *relative(d, b, p)) for b in group) * 1000:.1f}')
        d.qpos[adr] = q0
        print(f'{rid} {name} (start {q0 * k:.0f}): ' + ' '.join(row), flush=True)


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--limits', action='store_true')
    ap.add_argument('id', nargs='+')
    a = ap.parse_args()
    if a.limits:
        limits(a.id[0], set(a.id[1:]))
    else:
        for x in a.id:
            collide(x)
