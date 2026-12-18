"""CAD assembly -> MuJoCo model with joints for the shared simulation engine (sim/models/<id>/).

Usage:
  python3 cad2mjcf.py <id>-joints.json --src <checkout of the author's repo> [--out sim/models/<id>] [--inspect]

--inspect lists every part with its material, link and bounding box in CAD coordinates (no files written):
use it while writing the joint rules. Without it the converter writes into --out (default sim/models/<id>/):
  robot.xml        MJCF: one body per link, hinge/slide joints, position actuators from servos.json, floor, keyframe
  meshes/*.msh     one mesh per link and material, simplified to the link's face budget
  meta.json        the engine contract (docs/pipeline/sim-models.md), labels and groups from the rules
  NOTICE.txt       source, authors, licence, what was changed; LICENSE copied from the source if the rules name it

Rules format and a worked example: tools/robots-cad/CAD2MJCF.md.

Inputs: STEP assemblies or parts (needs cadquery-ocp), STL (binary or ASCII). The geometry is the author's own,
only tessellated, grouped into links and simplified; masses and inertias are estimated from the volumes
(material densities below, or explicit masses in the rules). Body frames are world-aligned at the joint anchor
in the CAD rest pose, so the CAD pose is qpos = 0.

Dependencies: numpy; fast-simplification (mesh budget; without it meshes stay as tessellated); scipy (convex hull
for open meshes; without it their bounding box is used); cadquery-ocp only for STEP input.
"""
import argparse
import json
import math
import os
import re
import shutil
import struct
import sys
import tempfile
import zipfile

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(HERE, '..', '..'))

# MJCF colours (linear-ish sRGB like the catalogue GLBs) and effective densities [kg/m3]
# (printed parts: PLA 1240 kg/m3 at ~45 % effective fill with walls; servo cases: measured mass / volume).
MATERIALS = {
    'print': ((0.89, 0.89, 0.86), 560),
    'accent': ((0.17, 0.17, 0.16), 560),
    'rubber': ((0.03, 0.03, 0.03), 700),
    'servo': ((0.03, 0.03, 0.035), 1700),
    'metal': ((0.62, 0.62, 0.60), 2700),
    'steel': ((0.55, 0.55, 0.53), 7850),
    'bolt': ((0.42, 0.42, 0.40), 7850),
    'copper': ((0.72, 0.42, 0.22), 8900),
    'pcb': ((0.05, 0.22, 0.12), 1850),
}
PRINT_COLOUR = '#F2F2EE'   # the site's filament colour, as for SO-101 (meta.render.materials)
UNITS = {'mm': 0.001, 'cm': 0.01, 'm': 1.0, 'in': 0.0254}
SERVOS = os.path.join(HERE, 'servos.json')


class RulesError(Exception):
    pass


# ---------------------------------------------------------------- reading CAD

class Shape:
    __slots__ = ('path', 'V')

    def __init__(self, path, V):
        self.path, self.V = path, V


class Part:
    __slots__ = ('name', 'path', 'material', 'link', 'V', 'F', 'mass')

    def __init__(self, name, path, V, F):
        self.name, self.path, self.V, self.F = name, path, np.asarray(V, float), np.asarray(F, np.int64)
        self.material = self.link = self.mass = None


def read_stl(path):
    with open(path, 'rb') as f:
        data = f.read()
    if len(data) >= 84:
        n = struct.unpack_from('<I', data, 80)[0]
        if 84 + 50 * n == len(data):
            rec = np.frombuffer(data, dtype=np.dtype([('n', '<f4', 3), ('v', '<f4', (3, 3)), ('a', '<u2')]), count=n, offset=84)
            V = rec['v'].reshape(-1, 3).astype(float)
            return V, np.arange(len(V)).reshape(-1, 3)
    pts = [tuple(map(float, m.groups())) for m in re.finditer(rb'vertex\s+(\S+)\s+(\S+)\s+(\S+)', data)]
    V = np.array(pts, float).reshape(-1, 3)
    return V, np.arange(len(V)).reshape(-1, 3)


def read_step(path, tol, ang):
    """Every solid of a STEP file (assembly or single part) in the file's world placement: [(path, name, V, F)]."""
    from OCP.BRep import BRep_Tool
    from OCP.BRepMesh import BRepMesh_IncrementalMesh
    from OCP.IFSelect import IFSelect_RetDone
    from OCP.OCP.collections import Sequence_TDF_Label as LabelSeq
    from OCP.STEPCAFControl import STEPCAFControl_Reader
    from OCP.TCollection import TCollection_ExtendedString
    from OCP.TDataStd import TDataStd_Name
    from OCP.TDF import TDF_Label
    from OCP.TDocStd import TDocStd_Document
    from OCP.TopAbs import TopAbs_FACE, TopAbs_REVERSED
    from OCP.TopExp import TopExp_Explorer
    from OCP.TopLoc import TopLoc_Location
    from OCP.TopoDS import TopoDS
    from OCP.XCAFDoc import XCAFDoc_DocumentTool

    def name_of(label):
        attr = TDataStd_Name()
        return attr.Get().ToExtString() if label.FindAttribute(TDataStd_Name.GetID_s(), attr) else ''

    def mesh(shape):
        BRepMesh_IncrementalMesh(shape, tol, False, ang, True)
        P, I, base = [], [], 0
        ex = TopExp_Explorer(shape, TopAbs_FACE)
        while ex.More():
            face = TopoDS.Face_s(ex.Current()) if hasattr(TopoDS, 'Face_s') else TopoDS.Face(ex.Current())
            ex.Next()
            loc = TopLoc_Location()
            tri = BRep_Tool.Triangulation_s(face, loc)
            if tri is None:
                continue
            t = loc.Transformation()
            n = tri.NbNodes()
            for i in range(1, n + 1):
                p = tri.Node(i).Transformed(t)
                P.append((p.X(), p.Y(), p.Z()))
            rev = face.Orientation() == TopAbs_REVERSED
            for k in range(1, tri.NbTriangles() + 1):
                a, b, c = tri.Triangle(k).Get()
                I.append((base + a - 1, base + c - 1, base + b - 1) if rev else (base + a - 1, base + b - 1, base + c - 1))
            base += n
        return np.array(P, float).reshape(-1, 3), np.array(I, np.int64).reshape(-1, 3)

    def matrix(loc):
        t, M = loc.Transformation(), np.eye(4)
        for r in range(3):
            for c in range(4):
                M[r, c] = t.Value(r + 1, c + 1)
        return M

    doc = TDocStd_Document(TCollection_ExtendedString('doc'))
    rd = STEPCAFControl_Reader()
    rd.SetNameMode(True)
    if rd.ReadFile(path) != IFSelect_RetDone:
        raise RulesError('cannot read ' + path)
    rd.Transfer(doc)
    st = XCAFDoc_DocumentTool.ShapeTool_s(doc.Main())
    cache, out = {}, []

    def walk(label, M, trail):
        ref = TDF_Label()
        if st.IsReference_s(label):
            st.GetReferredShape_s(label, ref)
        else:
            ref = label
        name = name_of(ref) or name_of(label) or 'part'
        if st.IsAssembly_s(ref):
            comps = LabelSeq()
            st.GetComponents_s(ref, comps)
            for i in range(1, comps.Length() + 1):
                c = comps.Value(i)
                walk(c, M @ matrix(st.GetLocation_s(c)), trail + [name])
            return
        key = ref.Tag()
        if key not in cache:
            cache[key] = mesh(st.GetShape_s(ref))
        P, I = cache[key]
        if len(I):
            out.append(('/'.join(trail + [name]), name, (np.c_[P, np.ones(len(P))] @ M.T)[:, :3], I))

    free = LabelSeq()
    st.GetFreeShapes(free)
    for i in range(1, free.Length() + 1):
        walk(free.Value(i), np.eye(4), [])
    return out


def rotation(axis, deg):
    a = np.asarray(axis, float)
    a = a / np.linalg.norm(a)
    t = math.radians(deg)
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + math.sin(t) * K + (1 - math.cos(t)) * K @ K


def load_parts(rules, src, tol=None, ang=None):
    """Read every CAD entry of rules.source.files; returns [Part] in CAD units, paths prefixed by the file stem."""
    mesh = rules.get('mesh', {})
    tol = tol if tol is not None else mesh.get('tol', 0.2)
    ang = ang if ang is not None else mesh.get('ang', 0.4)
    parts, tmp = [], None
    for entry in rules['source']['files']:
        entry = {'file': entry} if isinstance(entry, str) else entry
        path = os.path.join(src, entry['file'])
        if 'member' in entry:
            tmp = tmp or tempfile.mkdtemp(prefix='cad2mjcf-')
            with zipfile.ZipFile(path) as z:
                path = z.extract(entry['member'], tmp)
        if not os.path.exists(path):
            raise RulesError(f'source file missing: {path}')
        stem = re.sub(r'\.[^.]+$', '', os.path.basename(entry.get('member', entry['file'])))
        ext = path.lower().rsplit('.', 1)[-1]
        if ext in ('step', 'stp'):
            items = read_step(path, tol, ang)
        elif ext == 'stl':
            V, F = read_stl(path)
            items = [(stem, stem, V, F)]
        else:
            raise RulesError(f'unsupported CAD format: {path}')
        R = rotation(*entry['rotate']) if 'rotate' in entry else np.eye(3)
        T = np.asarray(entry.get('translate', [0, 0, 0]), float)
        for p, name, V, F in items:
            parts.append(Part(name, stem + '/' + p if p != stem else stem, V @ R.T + T, F))
    if tmp:
        shutil.rmtree(tmp, ignore_errors=True)
    return parts


# ---------------------------------------------------------------- rules

def first_match(rules_list, text):
    for pattern, value in rules_list:
        if re.search(pattern, text, re.I):
            return value
    return None


def assign(rules, parts):
    """Material, link and explicit mass of every part; drops parts the rules leave out. Returns kept parts."""
    drop = [re.compile(p, re.I) for p in rules.get('drop', [])]
    mats = [(p, m) for p, m in rules.get('materials', [])]
    links = [(p, l['name']) for l in rules['links'] for p in l['parts']]
    masses = [(p, float(m)) for p, m in rules.get('masses', [])]
    kept, unmatched = [], []
    for part in parts:
        if any(rx.search(part.path) for rx in drop):
            continue
        part.material = first_match(mats, part.path) or rules.get('default', 'print')
        if part.material == 'drop':
            continue
        if part.material not in MATERIALS:
            raise RulesError(f'{part.path}: unknown material "{part.material}"')
        part.link = first_match(links, part.path) or rules.get('rest')
        if part.link is None:
            unmatched.append(part.path)
            continue
        part.mass = first_match(masses, part.path)
        kept.append(part)
    if unmatched:
        raise RulesError('parts without a link (add a pattern to links or set "rest"):\n  ' + '\n  '.join(unmatched[:40]))
    return kept


def frame(rules):
    """CAD -> MuJoCo: rotation (up axis, then yaw) and scale. Origin is applied later."""
    src = rules['source']
    up = src.get('up', 'z')
    R = {'z': np.eye(3), 'y': np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float),
         'x': np.array([[0, 0, -1], [0, 1, 0], [1, 0, 0]], float)}.get(up)
    if R is None:
        raise RulesError('source.up must be x, y or z')
    if src.get('yaw'):
        R = rotation([0, 0, 1], src['yaw']) @ R
    return R, UNITS[src.get('units', 'mm')]


def point(spec, parts, where):
    """A point in CAD coordinates: [x, y, z] or {"part": regex, "at": "center|min|max|<axis spec>", "offset": [..]}."""
    if isinstance(spec, (list, tuple)):
        return np.asarray(spec, float)
    rx = re.compile(spec['part'], re.I)
    sel = [p for p in parts if rx.search(p.path)]
    if not sel:
        raise RulesError(f'{where}: no part matches "{spec["part"]}"')
    V = np.concatenate([p.V for p in sel])
    lo, hi = V.min(0), V.max(0)
    at = spec.get('at', 'center')
    base = {'center': (lo + hi) / 2, 'min': lo, 'max': hi, 'centroid': V.mean(0)}.get(at) if isinstance(at, str) else None
    if base is None:   # per axis: ["center", "max", "min"]
        base = np.array([{'center': (l + h) / 2, 'min': l, 'max': h}[a] for a, l, h in zip(at, lo, hi)])
    return base + np.asarray(spec.get('offset', [0, 0, 0]), float)


# ---------------------------------------------------------------- geometry

def weld(V, F, eps):
    """Merge vertices closer than eps (tessellated B-rep faces share boundary nodes); drop degenerate faces."""
    key = np.round(V / eps).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    F2 = inv[F]
    ok = (F2[:, 0] != F2[:, 1]) & (F2[:, 1] != F2[:, 2]) & (F2[:, 0] != F2[:, 2])
    return V[first], F2[ok]


def closed(F):
    e = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), axis=1)
    _, counts = np.unique(e, axis=0, return_counts=True)
    return len(counts) > 0 and bool(np.all(counts == 2))


def solid_moments(V, F):
    """Volume, first moment and second-moment matrix (about the origin) of a closed mesh, unit density."""
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    det = np.einsum('ij,ij->i', a, np.cross(b, c))
    vol = det.sum() / 6
    first = (det[:, None] * (a + b + c)).sum(0) / 24
    s = a + b + c
    C = (np.einsum('i,ij,ik->jk', det, a, a) + np.einsum('i,ij,ik->jk', det, b, b) + np.einsum('i,ij,ik->jk', det, c, c)
         + np.einsum('i,ij,ik->jk', det, s, s)) / 120
    if vol < 0:
        vol, first, C = -vol, -first, -C
    return vol, first, C


def moments(V, F):
    """Mass moments of a part (unit density): its own volume if closed, else its convex hull, else its box."""
    V, F = weld(V, F, 1e-7 * max(1e-9, float(np.ptp(V, 0).max())) + 1e-9)
    if len(F) >= 4 and closed(F):
        vol, first, C = solid_moments(V, F)
        if vol > 0:
            return vol, first, C
    try:
        from scipy.spatial import ConvexHull
        h = ConvexHull(V)
        Fh = h.simplices.copy()
        # orient outward
        cen = V[h.vertices].mean(0)
        n = np.cross(V[Fh[:, 1]] - V[Fh[:, 0]], V[Fh[:, 2]] - V[Fh[:, 0]])
        flip = np.einsum('ij,ij->i', n, V[Fh[:, 0]] - cen) < 0
        Fh[flip] = Fh[flip][:, [0, 2, 1]]
        vol, first, C = solid_moments(V, Fh)
        if vol > 0:
            return vol, first, C
    except Exception:
        pass
    lo, hi = V.min(0), V.max(0)
    d = np.maximum(hi - lo, 1e-6)
    vol, cen = float(np.prod(d)), (lo + hi) / 2
    C = vol * (np.diag(d ** 2) / 12 + np.outer(cen, cen))
    return vol, vol * cen, C


def simplify(V, F, target):
    if len(F) <= target:
        return V, F
    try:
        import fast_simplification
    except ImportError:
        return V, F
    V2, F2 = fast_simplification.simplify(V.astype(np.float32), F.astype(np.int32), 1 - target / len(F))
    return np.asarray(V2, float), np.asarray(F2, np.int64)


def write_msh(path, V, F):
    """MuJoCo binary mesh: int32 nvertex nnormal ntexcoord nface, float32 vertices, int32 faces."""
    V = np.asarray(V, '<f4')
    F = np.asarray(F, '<i4')
    with open(path, 'wb') as f:
        f.write(struct.pack('<4i', len(V), 0, 0, len(F)))
        f.write(V.tobytes())
        f.write(F.tobytes())


# ---------------------------------------------------------------- model

def fmt(x, nd=7):
    """Numbers for the MJCF: nd significant digits, values below 1e-12 (rounding noise) as 0."""
    if isinstance(x, (list, tuple, np.ndarray)):
        return ' '.join(fmt(v, nd) for v in x)
    v = float(x)
    return '0' if abs(v) < 1e-12 else f'{v:.{nd}g}'


def servo_of(j, presets):
    s = j.get('servo')
    if s is None:
        return None
    base = dict(presets[s]) if isinstance(s, str) else {}
    if isinstance(s, str) and s not in presets:
        raise RulesError(f'joint {j["name"]}: unknown servo "{s}" (servos.json)')
    if isinstance(s, dict):
        base.update(presets.get(s.get('preset', ''), {}))
        base.update(s)
    for k in ('torque', 'kp', 'kv', 'damping', 'armature', 'frictionloss'):
        if k in j:
            base[k] = j[k]
    return base


def build(rules, parts, out, presets=None):
    """Write robot.xml, meshes, meta.json and NOTICE.txt for the assigned parts. Returns a summary dict."""
    if presets is None:
        with open(SERVOS) as f:
            presets = json.load(f)
    rid = rules['id']
    R, scale = frame(rules)
    links = [l['name'] for l in rules['links']]
    if len(set(links)) != len(links):
        raise RulesError('duplicate link names')
    joints = rules.get('joints', [])
    parent, joint_of = {}, {}
    for j in joints:
        for k in ('name', 'parent', 'child'):
            if k not in j:
                raise RulesError(f'joint needs "{k}": {j}')
        if j['parent'] not in links or j['child'] not in links:
            raise RulesError(f'joint {j["name"]}: parent/child must be links')
        if j['child'] in parent:
            raise RulesError(f'link {j["child"]} has two parent joints')
        parent[j['child']] = j['parent']
        joint_of[j['child']] = j
    roots = [l for l in links if l not in parent]
    if len(roots) != 1:
        raise RulesError(f'exactly one root link expected, got {roots}')
    root = roots[0]
    for l in links:      # no cycles
        seen, x = set(), l
        while x in parent:
            if x in seen:
                raise RulesError(f'cycle through {x}')
            seen.add(x)
            x = parent[x]

    # CAD -> model coordinates: rotate, scale, then put the origin on the floor under the root link
    def to_model(P):
        return (np.asarray(P, float) @ R.T) * scale

    cad = [Shape(p.path, p.V) for p in parts]      # CAD coordinates, for points named in the rules
    for p in parts:
        p.V = to_model(p.V)
    if 'origin' in rules:
        origin = to_model(point(rules['origin'], cad, 'origin'))
    else:
        allv = np.concatenate([p.V for p in parts])
        rootv = np.concatenate([p.V for p in parts if p.link == root] or [allv])
        origin = np.array([(rootv[:, 0].min() + rootv[:, 0].max()) / 2, (rootv[:, 1].min() + rootv[:, 1].max()) / 2, allv[:, 2].min()])
    for p in parts:
        p.V = p.V - origin

    # joint anchors: CAD point -> model coordinates
    anchor = {root: np.zeros(3)}
    axis = {}
    for l, j in joint_of.items():
        anchor[l] = to_model(point(j['pos'], cad, f'joint {j["name"]}.pos')) - origin
        a = np.asarray(j.get('axis', [0, 0, 1]), float) @ R.T
        axis[l] = a / np.linalg.norm(a)

    # meshes and inertia per link
    budget = rules.get('mesh', {}).get('faces', 3000)
    budgets = {l['name']: l.get('faces', budget) for l in rules['links']}
    os.makedirs(os.path.join(out, 'meshes'), exist_ok=True)
    for f in os.listdir(os.path.join(out, 'meshes')):
        if f.endswith('.msh'):
            os.remove(os.path.join(out, 'meshes', f))
    geoms = {l: [] for l in links}
    inertial, summary = {}, {'links': {}, 'faces': 0, 'mass': 0.0}
    for l in links:
        mine = [p for p in parts if p.link == l]
        m_tot, first_tot, C_tot = 0.0, np.zeros(3), np.zeros((3, 3))
        for p in mine:
            vol, first, C = moments(p.V, p.F)
            dens = MATERIALS[p.material][1]
            m = p.mass if p.mass is not None else dens * vol
            k = m / vol if vol > 0 else 0
            m_tot += m
            first_tot += k * first
            C_tot += k * C
        if m_tot > 0:
            com = first_tot / m_tot
            Cc = C_tot - m_tot * np.outer(com, com)
            I = np.trace(Cc) * np.eye(3) - Cc
        else:
            com, I, m_tot = np.zeros(3) + anchor[l], np.eye(3) * 1e-7, 1e-3
        I = I + np.eye(3) * 1e-9
        inertial[l] = (m_tot, com - anchor[l], I)
        total = sum(len(p.F) for p in mine) or 1
        by_mat = {}
        for p in mine:
            by_mat.setdefault(p.material, []).append(p)
        for mat, ps in sorted(by_mat.items()):
            nf = sum(len(p.F) for p in ps)
            V = np.concatenate([p.V for p in ps]) - anchor[l]
            off = np.cumsum([0] + [len(p.V) for p in ps[:-1]])
            F = np.concatenate([p.F + o for p, o in zip(ps, off)])
            V, F = weld(V, F, 1e-6)
            V, F = simplify(V, F, max(200, int(budgets[l] * nf / total)))
            if len(F) < 4:
                continue
            ext = np.ptp(V, 0)
            name = f'{l}_{mat}'
            write_msh(os.path.join(out, 'meshes', name + '.msh'), V, F)
            geoms[l].append((name, mat, bool(ext.min() > 0.0015)))
            summary['faces'] += len(F)
        summary['links'][l] = {'parts': len(mine), 'mass_kg': round(m_tot, 4)}
        summary['mass'] += m_tot

    # MJCF
    servo = {l: servo_of(j, presets) for l, j in joint_of.items()}
    xml = [f'<!-- printedrobotics.cz: {rules["name"]["en"]} for the shared engine (sim/robot/?id={rid}).',
           f'     Generated by tools/robots-cad/cad2mjcf.py from tools/robots-cad/{rid}-joints.json; do not edit by hand.',
           '     Geometry: the authors\' CAD (see NOTICE.txt). -->',
           f'<mujoco model="{rid}">',
           '  <compiler angle="radian" meshdir="meshes" autolimits="true" inertiafromgeom="false"/>',
           f'  <option timestep="{fmt(rules.get("timestep", 0.002))}" integrator="implicitfast" cone="elliptic" impratio="10"/>',
           '  <default>',
           '    <mesh maxhullvert="64"/>',
           '    <default class="visual"><geom type="mesh" contype="0" conaffinity="0" group="2"/></default>',
           '    <default class="collision"><geom type="mesh" contype="2" conaffinity="1" group="3" condim="3" friction="1 0.005 0.0001"/></default>',
           '  </default>',
           '  <asset>']
    used = sorted({m for gs in geoms.values() for _, m, _ in gs})
    for m in used:
        c = MATERIALS[m][0]
        xml.append(f'    <material name="{m}" rgba="{fmt(c, 3)} 1"/>')
    for l in links:
        for name, _, _ in geoms[l]:
            xml.append(f'    <mesh name="{name}" file="{name}.msh"/>')
    xml.append('  </asset>')
    xml.append('  <worldbody>')
    xml.append('    <light pos="0 0 1.5" dir="0 0 -1" directional="true"/>')
    xml.append('    <geom name="floor" type="plane" size="2 2 0.05" group="3" contype="1" conaffinity="1"/>')

    children = {l: [c for c in links if parent.get(c) == l] for l in links}

    def body(l, depth, parent_anchor):
        pad = '  ' * depth
        pos = anchor[l] - parent_anchor
        if l == root and rules.get('free'):
            pos = pos + np.array([0, 0, float(rules['free'].get('height', 0))])
        xml.append(f'{pad}<body name="{l}" pos="{fmt(pos)}">')
        if l == root and rules.get('free'):
            xml.append(f'{pad}  <freejoint name="root"/>')
        m, c, I = inertial[l]
        xml.append(f'{pad}  <inertial pos="{fmt(c)}" mass="{fmt(m)}" fullinertia="{fmt([I[0,0], I[1,1], I[2,2], I[0,1], I[0,2], I[1,2]], 5)}"/>')
        if l in joint_of:
            j, s = joint_of[l], servo[l]
            typ = j.get('type', 'hinge')
            lo, hi = j['range']
            k = math.pi / 180 if typ == 'hinge' else scale
            attrs = f'name="{j["name"]}" type="{typ}" axis="{fmt(axis[l])}" range="{fmt(lo * k)} {fmt(hi * k)}"'
            if s:
                # the servo's velocity gain kv goes into joint damping: integrated implicitly and never clipped by
                # forcerange (an actuator kv on a light joint goes unstable once the force saturates)
                attrs += f' damping="{fmt(s["damping"] + s.get("kv", 0))}" armature="{fmt(s["armature"])}" frictionloss="{fmt(s["frictionloss"])}"'
            else:
                attrs += f' damping="{fmt(j.get("damping", 0.05))}" armature="{fmt(j.get("armature", 0.001))}"'
            xml.append(f'{pad}  <joint {attrs}/>')
        for name, mat, coll in geoms[l]:
            xml.append(f'{pad}  <geom class="visual" mesh="{name}" material="{mat}"/>')
            if coll and not rules.get('nocollide', {}).get(l):
                xml.append(f'{pad}  <geom class="collision" mesh="{name}"/>')
        for c in children[l]:
            body(c, depth + 1, anchor[l])
        xml.append(f'{pad}</body>')

    body(root, 2, np.zeros(3))
    xml.append('  </worldbody>')

    order = [l for l in links if l in joint_of]
    acts = [l for l in order if servo[l] and not joint_of[l].get('follow')]
    eq = [l for l in order if joint_of[l].get('follow')]
    if eq:
        xml.append('  <equality>')
        for l in eq:
            f = joint_of[l]['follow']
            xml.append(f'    <joint joint1="{joint_of[l]["name"]}" joint2="{f["joint"]}" polycoef="{fmt(f.get("offset", 0))} {fmt(f.get("ratio", 1))} 0 0 0" solref="0.005 1"/>')
        xml.append('  </equality>')
    excl = rules.get('exclude', [])
    if excl:
        xml.append('  <contact>')
        for a, b in excl:
            xml.append(f'    <exclude body1="{a}" body2="{b}"/>')
        xml.append('  </contact>')
    if acts:
        xml.append('  <actuator>')
        for l in acts:
            j, s = joint_of[l], servo[l]
            lo, hi = j['range']
            k = math.pi / 180 if j.get('type', 'hinge') == 'hinge' else scale
            xml.append(f'    <position name="{j["name"]}" joint="{j["name"]}" kp="{fmt(s["kp"])}" '
                       f'forcerange="{fmt(-s["torque"])} {fmt(s["torque"])}" ctrlrange="{fmt(lo * k)} {fmt(hi * k)}"/>')
        xml.append('  </actuator>')

    def home(j):
        h = j.get('home', 0)
        return h * (math.pi / 180 if j.get('type', 'hinge') == 'hinge' else scale)

    qpos = []
    if rules.get('free'):
        qpos += [0, 0, float(rules['free'].get('height', 0)), 1, 0, 0, 0]
    qpos += [home(joint_of[l]) for l in order]
    ctrl = [home(joint_of[l]) for l in acts]
    xml.append('  <keyframe>')
    xml.append(f'    <key name="home" qpos="{fmt(qpos)}"' + (f' ctrl="{fmt(ctrl)}"' if ctrl else '') + '/>')
    xml.append('  </keyframe>')
    xml.append('</mujoco>')
    with open(os.path.join(out, 'robot.xml'), 'w') as f:
        f.write('\n'.join(xml) + '\n')

    # meta.json (contract version 1)
    src = rules['source']
    files = {'robot.xml': 'robot.xml'}
    for l in links:
        for name, _, _ in geoms[l]:
            files[f'meshes/{name}.msh'] = f'meshes/{name}.msh'
    level = rules.get('level', 'S2')
    mj = []
    for l in order:
        j = joint_of[l]
        if j.get('follow'):
            continue
        e = {'name': j['name']}
        if servo[l]:
            e['actuator'] = j['name']
        e['label'] = j['label']
        if 'group' in j:
            e['group'] = j['group']
        if j.get('grip'):
            e['grip'] = True
        mj.append(e)
    meta = {'id': rid, 'version': 1, 'level': level, 'name': rules['name']}
    if rules.get('page'):
        meta['page'] = rules['page']
    meta.update({'model': 'robot.xml', 'files': files, 'keyframe': 'home', 'joints': mj})
    if rules.get('groups'):
        meta['groups'] = rules['groups']
    if rules.get('view'):
        meta['view'] = rules['view']
    render = {'materials': {'print': rules.get('colour', PRINT_COLOUR)}} if 'print' in used else {}
    render.update(rules.get('render', {}))
    if render:
        meta['render'] = render
    meta['source'] = {'cad': src['url'], 'authors': src['authors'], 'license': src['license'], 'notice': 'NOTICE.txt',
                      'joints': f'tools/robots-cad/{rid}-joints.json'}
    with open(os.path.join(out, 'meta.json'), 'w') as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)
        f.write('\n')

    notice = [f'{rules["name"]["en"]} simulation model (sim/models/{rid}/)', '',
              f'Source: {src["title"] if "title" in src else rules["name"]["en"]} by {src["authors"]}',
              f'        {src["url"]}' + (f' @ {src["commit"]}' if src.get('commit') else ''),
              f'Licence: {src["license"]}' + (f' ({src["license_url"]})' if src.get('license_url') else ''), '']
    notice += src.get('notice', [])
    notice += ['', 'Changes: converted from the authors\' CAD (' + ', '.join(
        (e if isinstance(e, str) else e.get('member', e['file'])) for e in src['files']) + ') by tools/robots-cad/cad2mjcf.py',
               f'with tools/robots-cad/{rid}-joints.json: tessellated, simplified, parts grouped into links with joints',
               'and actuators, masses and inertias estimated from volumes, recoloured' + (', ' + src['changes'] if src.get('changes') else '') + '.',
               f'Modified {src.get("modified", "")} by printedrobotics.cz. This derivative is shared under the same licence, {src["license"]}.']
    with open(os.path.join(out, 'NOTICE.txt'), 'w') as f:
        f.write('\n'.join(notice).rstrip() + '\n')
    summary['mass'] = round(summary['mass'], 3)
    return summary


def inspect(parts):
    rows = []
    for p in parts:
        lo, hi = p.V.min(0), p.V.max(0)
        rows.append(f'{(p.link or "-"):<14} {(p.material or "-"):<7} {fmt((lo + hi) / 2, 4):<28} {fmt(hi - lo, 4):<24} {p.path}')
    return '\n'.join([f'{"link":<14} {"mat":<7} {"bbox centre (CAD)":<28} {"size (CAD)":<24} part'] + rows)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('rules')
    ap.add_argument('--src', required=True, help='checkout of the source repository (paths in rules.source.files)')
    ap.add_argument('--out', help='output folder (default sim/models/<id>)')
    ap.add_argument('--inspect', action='store_true', help='list parts, materials, links and boxes; write nothing')
    ap.add_argument('--tol', type=float)
    ap.add_argument('--ang', type=float)
    a = ap.parse_args(argv)
    with open(a.rules) as f:
        rules = json.load(f)
    try:
        parts = load_parts(rules, a.src, a.tol, a.ang)
        if a.inspect:
            for p in parts:
                p.material = first_match(rules.get('materials', []), p.path) or rules.get('default', 'print')
                if any(re.search(x, p.path, re.I) for x in rules.get('drop', [])):
                    p.material = 'drop'
                p.link = first_match([(x, l['name']) for l in rules.get('links', []) for x in l['parts']], p.path) or rules.get('rest')
            print(inspect(parts))
            return 0
        parts = assign(rules, parts)
        out = a.out or os.path.join(REPO, 'sim', 'models', rules['id'])
        print(json.dumps(build(rules, parts, out)))
        lic = rules['source'].get('license_file')
        if lic:
            shutil.copyfile(os.path.join(a.src, lic), os.path.join(out, 'LICENSE'))
    except RulesError as e:
        print('cad2mjcf: ' + str(e), file=sys.stderr)
        return 2
    return 0


if __name__ == '__main__':
    sys.exit(main())
