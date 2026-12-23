"""CAD assembly -> MuJoCo model with joints for the shared simulation engine (sim/models/<id>/).

Usage:
  python3 cad2mjcf.py <id>-joints.json --src <checkout of the author's repo> [--out sim/models/<id>] [--inspect]

--inspect lists every part with its material, link and bounding box in CAD coordinates (no files written):
use it while writing the joint rules. Without it the converter writes into --out (default sim/models/<id>/):
  robot.xml        MJCF: one body per link, hinge/slide joints, position actuators from servos.json, floor, keyframe
  meshes/*.msh     one mesh per link and material, simplified to the link's face budget
  visual.glb       the same meshes in full detail, only for drawing (see write_visual); needs node (npx gltfpack)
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
import subprocess
import sys
import tempfile
import zipfile

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(HERE, '..', '..'))

# MJCF colours (linear-ish sRGB like the catalogue GLBs) and densities [kg/m3]. Printed materials (PRINTED) are
# weighed as printed: solid walls of WALL thickness over the surface, the rest at FILL infill (printed_mass);
# the others as solid at the given density (servo cases: measured mass / volume).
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
PRINTED = {'print': 1240, 'accent': 1240, 'rubber': 1200}   # PLA/PETG, TPU solid densities
WALL, FILL = 0.0016, 0.2                                      # 4 perimeters of 0.4 mm, 20 % infill
PRINT_COLOUR = '#F2F2EE'   # the site's filament colour, as for SO-101 (meta.render.materials)
UNITS = {'mm': 0.001, 'cm': 0.01, 'm': 1.0, 'in': 0.0254}
SERVOS = os.path.join(HERE, 'servos.json')


class RulesError(Exception):
    pass


def has_physics(rules):
    """S1 models and S3 machines (kinematic: true) only move their joints: they need no servos."""
    return rules.get('level', 'S2') != 'S1' and not rules.get('kinematic')


# ---------------------------------------------------------------- reading CAD

class Shape:
    __slots__ = ('path', 'V', 'M')

    def __init__(self, path, V, M=None):
        self.path, self.V, self.M = path, V, np.eye(4) if M is None else M


class Part:
    __slots__ = ('name', 'path', 'material', 'link', 'V', 'F', 'mass', 'M', 'role')

    def __init__(self, name, path, V, F, M=None):
        self.name, self.path, self.V, self.F = name, path, np.asarray(V, float), np.asarray(F, np.int64)
        self.material = self.link = self.mass = None
        self.role = 'both'      # 'visual': drawn, no contact; 'collision': contact only, not drawn
        self.M = np.eye(4) if M is None else M     # the part file's own frame -> CAD world (for "local" points)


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


def mesh_shape(shape, tol, ang):
    """Triangulate an OpenCASCADE shape: (V, F) in its own placement."""
    from OCP.BRep import BRep_Tool
    from OCP.BRepMesh import BRepMesh_IncrementalMesh
    from OCP.TopAbs import TopAbs_FACE, TopAbs_REVERSED
    from OCP.TopExp import TopExp_Explorer
    from OCP.TopLoc import TopLoc_Location
    from OCP.TopoDS import TopoDS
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


def read_fcstd(path, obj, tol, ang):
    """One object of a FreeCAD document (.FCStd: a zip whose Document.xml names each object's *.brp shape)."""
    import xml.etree.ElementTree as ET
    from OCP.BRep import BRep_Builder
    from OCP.BRepTools import BRepTools
    from OCP.TopoDS import TopoDS_Shape
    with zipfile.ZipFile(path) as z:
        root = ET.fromstring(z.read('Document.xml'))
        for o in root.find('ObjectData'):
            if o.get('name') != obj:
                continue
            for p in o.iter('Property'):
                if p.get('name') == 'Shape' and len(p) and p[0].get('file'):
                    with tempfile.NamedTemporaryFile(suffix='.brp', delete=False) as t:
                        t.write(z.read(p[0].get('file')))
                    shape = TopoDS_Shape()
                    BRepTools.Read_s(shape, t.name, BRep_Builder())
                    os.unlink(t.name)
                    return mesh_shape(shape, tol, ang)
    raise RulesError(f'{path}: no object "{obj}" with a shape')


def split_components(V, F):
    """Connected components of a mesh (welded first); exact duplicates (same vertices) kept once."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    V, F = weld(V, F, 1e-6)
    n = len(V)
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]]])
    _, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), directed=False)
    out, seen = [], set()
    for c in np.unique(lab[F[:, 0]]):
        Fc = F[lab[F[:, 0]] == c]
        used = np.unique(Fc)
        Vc = V[used]
        key = np.round(Vc[np.lexsort(Vc.T)], 4).tobytes()
        if key in seen:
            continue
        seen.add(key)
        remap = np.full(n, -1)
        remap[used] = np.arange(len(used))
        out.append((Vc, remap[Fc]))
    return out


def step_solids(path, tol, ang):
    """A STEP file that holds the whole robot as one part: each solid becomes [(path, name, V, F, M)], part_<n> in the
    file's order (rules: {"file": …, "split": true})."""
    from OCP.IFSelect import IFSelect_RetDone
    from OCP.STEPControl import STEPControl_Reader
    from OCP.TopAbs import TopAbs_SOLID
    from OCP.TopExp import TopExp_Explorer
    rd = STEPControl_Reader()
    if rd.ReadFile(path) != IFSelect_RetDone:
        raise RulesError('cannot read ' + path)
    rd.TransferRoots()
    out, ex = [], TopExp_Explorer(rd.OneShape(), TopAbs_SOLID)
    while ex.More():
        V, F = mesh_shape(ex.Current(), tol, ang)
        name = f'part_{len(out) + 1}'
        out.append((name, name, V, F, np.eye(4)))
        ex.Next()
    if not out:
        raise RulesError('no solids in ' + path)
    return out


def read_step(path, tol, ang):
    """Every solid of a STEP file (assembly or single part) in the file's world placement: [(path, name, V, F)]."""
    from OCP.IFSelect import IFSelect_RetDone
    from OCP.OCP.collections import Sequence_TDF_Label as LabelSeq
    from OCP.STEPCAFControl import STEPCAFControl_Reader
    from OCP.TCollection import TCollection_ExtendedString
    from OCP.TDataStd import TDataStd_Name
    from OCP.TDF import TDF_Label
    from OCP.TDocStd import TDocStd_Document
    from OCP.XCAFDoc import XCAFDoc_DocumentTool

    def name_of(label):
        attr = TDataStd_Name()
        return attr.Get().ToExtString() if label.FindAttribute(TDataStd_Name.GetID_s(), attr) else ''

    def mesh(shape):
        return mesh_shape(shape, tol, ang)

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
            out.append(('/'.join(trail + [name]), name, (np.c_[P, np.ones(len(P))] @ M.T)[:, :3], I, M))

    free = LabelSeq()
    st.GetFreeShapes(free)
    for i in range(1, free.Length() + 1):
        walk(free.Value(i), np.eye(4), [])
    return out


def step_assembly(path):
    """Placements of an assembly STEP whose parts live in separate STEP files (SolidWorks "external references"):
    [(product name, 4x4 world matrix)], resolved without OCP from NEXT_ASSEMBLY_USAGE_OCCURRENCE and the
    ITEM_DEFINED_TRANSFORMATION of each occurrence. Nested sub-assemblies are flattened."""
    with open(path, 'r', errors='replace') as f:
        text = f.read()
    data = text[text.index('DATA;') + 5:]
    ent = {int(m.group(1)): m.group(2) for m in re.finditer(r'#(\d+)\s*=\s*(.*?);\s*(?=#\d+\s*=|ENDSEC)', data, re.S)}
    refs = lambda s: [int(x) for x in re.findall(r'#(\d+)', s)]
    nums = lambda s: [float(x) for x in re.findall(r'[-+]?\d*\.?\d+(?:[Ee][-+]?\d+)?', s.split('(', 2)[-1])]

    def typ(n):
        m = re.match(r'\(?\s*([A-Z0-9_]+)', ent.get(n, ''))
        return m.group(1) if m else ''

    def vec(n):
        return np.array(nums(re.search(r'\(\s*\'[^\']*\'\s*,\s*\(([^)]*)\)', ent[n]).group(1)))

    def axis2(n):
        r = refs(ent[n])
        o = vec(r[0])
        z = vec(r[1]) if len(r) > 1 else np.array([0, 0, 1.0])
        x = vec(r[2]) if len(r) > 2 else np.array([1.0, 0, 0])
        z = z / np.linalg.norm(z)
        x = x - (x @ z) * z
        x = x / np.linalg.norm(x)
        M = np.eye(4)
        M[:3, :3] = np.c_[x, np.cross(z, x), z]
        M[:3, 3] = o
        return M

    product_of = {}
    for n, e in ent.items():
        if typ(n) == 'PRODUCT_DEFINITION':
            pdf = refs(e)[0]
            prod = [r for r in refs(ent[pdf]) if typ(r) == 'PRODUCT'][0]
            product_of[n] = re.search(r"'([^']*)'", ent[prod]).group(1)
    # occurrence -> transformation that places the child in the parent
    xf = {}
    for n, e in ent.items():
        if typ(n) == 'CONTEXT_DEPENDENT_SHAPE_REPRESENTATION':
            rr, pds = refs(e)[:2]
            idt = [r for r in refs(ent[rr]) if typ(r) == 'ITEM_DEFINED_TRANSFORMATION'][0]
            a1, a2 = refs(ent[idt])[:2]
            nauo = refs(ent[pds])[0]
            xf[nauo] = axis2(a1) @ np.linalg.inv(axis2(a2))
    children = {}
    for n, e in ent.items():
        if typ(n) == 'NEXT_ASSEMBLY_USAGE_OCCURRENCE':
            parent, child = [r for r in refs(e) if typ(r) == 'PRODUCT_DEFINITION'][:2]
            children.setdefault(parent, []).append((child, xf.get(n, np.eye(4))))
    roots = [p for p in children if not any(p == c for v in children.values() for c, _ in v)]
    out = []

    def walk(pd, M):
        if pd not in children:
            out.append((product_of[pd], M))
            return
        for c, T in children[pd]:
            walk(c, M @ T)
    for r in roots:
        walk(r, np.eye(4))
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
    entries = []
    for entry in rules['source']['files']:
        entry = {'file': entry} if isinstance(entry, str) else entry
        if 'assembly' in entry:     # an assembly STEP with external part files in the same folder
            folder = os.path.dirname(entry['assembly'])
            files = {os.path.splitext(f)[0].lower(): f for f in os.listdir(os.path.join(src, folder))}
            for name, M in step_assembly(os.path.join(src, entry['assembly'])):
                f = files.get(name.lower())
                if f is None:
                    raise RulesError(f'{entry["assembly"]}: no file for part "{name}"')
                entries.append({'file': os.path.join(folder, f), 'matrix': M.tolist()})
        else:
            entries.append(entry)
    for entry in entries:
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
            items = step_solids(path, tol, ang) if entry.get('split') else read_step(path, tol, ang)
        elif ext == 'stl' and entry.get('split'):    # one assembled STL: each connected piece a part
            items = [(f'part_{i}', f'part_{i}', V, F, np.eye(4))
                     for i, (V, F) in enumerate(split_components(*read_stl(path)), 1)]
        elif ext == 'stl':
            V, F = read_stl(path)
            items = [(stem, stem, V, F, np.eye(4))]
        elif ext == 'fcstd':
            if 'object' not in entry:
                raise RulesError(f'{entry["file"]}: a FreeCAD file needs "object" (the object name in Document.xml)')
            V, F = read_fcstd(path, entry['object'], tol, ang)
            items = [(entry['object'], entry['object'], V, F, np.eye(4))]
        else:
            raise RulesError(f'unsupported CAD format: {path}')
        R = rotation(*entry['rotate']) if 'rotate' in entry else np.eye(3)
        T = np.asarray(entry.get('translate', [0, 0, 0]), float)
        if 'matrix' in entry:
            M = np.asarray(entry['matrix'], float)
            R, T = M[:3, :3] @ R, M[:3, :3] @ T + M[:3, 3]
        E = np.eye(4)
        E[:3, :3], E[:3, 3] = R, T
        for p, name, V, F, M in items:
            parts.append(Part(name, stem + '/' + p if p != stem else stem, V @ R.T + T, F, E @ M))
    if tmp:
        shutil.rmtree(tmp, ignore_errors=True)
    number_instances(parts)
    return parts


def rpy_matrix(rpy):
    r, p, y = rpy
    return rotation([0, 0, 1], math.degrees(y)) @ rotation([0, 1, 0], math.degrees(p)) @ rotation([1, 0, 0], math.degrees(r))


def origin_of(el):
    """4x4 transform of a URDF <origin> child (identity if absent)."""
    M = np.eye(4)
    o = el.find('origin') if el is not None else None
    if o is not None:
        M[:3, :3] = rpy_matrix([float(v) for v in o.get('rpy', '0 0 0').split()])
        M[:3, 3] = [float(v) for v in o.get('xyz', '0 0 0').split()]
    return M


def load_urdf(rules, src):
    """The author's URDF (exported from their CAD) at q = 0: visual meshes in world placement, joints, inertials.

    Fixed joints merge the child into its parent link. Returns (parts, links, joints, inertials) where joints are
    in the rules format (pos/axis in URDF world, metres; range in degrees or metres) and inertials map a link to
    (mass, com, inertia about com) in URDF world.
    """
    import xml.etree.ElementTree as ET
    path = os.path.join(src, rules['source']['urdf'])
    if not os.path.exists(path):
        raise RulesError(f'URDF missing: {path}')
    with open(path) as f:
        text = f.read()
    xa = rules['source'].get('xacro')
    if xa:   # full xacro (pip install xacro): {"args": {name: value}, "packages": {ros_package: folder in the source}}
        import xacro
        import xacro.substitution_args as xsa
        pk = {k: os.path.join(src, v) for k, v in xa.get('packages', {}).items()}

        def find(pkg):
            if pkg not in pk:
                raise RulesError(f'xacro: $(find {pkg}): add it to source.xacro.packages')
            return pk[pkg]
        xsa._eval_find = find
        text = xacro.process_file(path, mappings={k: str(v) for k, v in xa.get('args', {}).items()}).toxml()
    elif path.endswith('.xacro'):   # enough xacro for exported descriptions: properties and ${expressions}
        props = {'pi': math.pi}
        for m in re.finditer(r'<xacro:property\s+name="([^"]+)"\s+value="([^"]*)"', text):
            try:
                props[m.group(1)] = float(eval(m.group(2), {'__builtins__': {}}, dict(props)))
            except Exception:
                props[m.group(1)] = m.group(2)
        text = re.sub(r'<xacro:macro\b.*?</xacro:macro>', '', text, flags=re.S)   # macros (inertial helpers) left out

        def expr(m):
            try:
                return repr(eval(m.group(1), {'__builtins__': {}, **vars(math)}, dict(props)))
            except Exception:
                return m.group(0)
        text = re.sub(r'\$\{([^}]*)\}', expr, text)
    root = ET.fromstring(text)
    # a fixed URDF joint the rules make a hinge or slide (a rocker pivot exported as fixed): its axis in the joint
    # frame from "urdf_axis" (default x), its range from the rules
    for j in root.findall('joint'):
        o = next((x for x in rules.get('joints', []) if x.get('urdf', x.get('name')) == j.get('name')), None)
        if j.get('type') == 'fixed' and o and o.get('type') in ('hinge', 'slide'):
            j.set('type', 'revolute' if o['type'] == 'hinge' else 'prismatic')
            ET.SubElement(j, 'axis', {'xyz': ' '.join(str(float(v)) for v in o.get('urdf_axis', [1, 0, 0]))})
    links = {l.get('name'): l for l in root.findall('link')}
    joints = root.findall('joint')
    # a floating/planar joint from the root ("world" -> chassis): dropped, its child becomes the root and
    # rules "free" makes it the freejoint ("free.height" puts the robot on the floor)
    children_of = {}
    for j in joints:
        children_of.setdefault(j.find('parent').get('link'), []).append(j)
    has_parent = {j.find('child').get('link') for j in joints}
    for j in list(joints):
        if j.get('type') in ('floating', 'planar'):
            par = j.find('parent').get('link')
            if par in has_parent:
                raise RulesError(f'joint {j.get("name")}: a {j.get("type")} joint is supported only from the root link')
            joints.remove(j)
            if len(children_of[par]) == 1 and links[par].find('visual') is None:
                del links[par]
    parent_joint = {j.find('child').get('link'): j for j in joints}
    world, owner = {}, {}

    def pose(name):
        if name not in world:
            j = parent_joint.get(name)
            world[name] = np.eye(4) if j is None else pose(j.find('parent').get('link')) @ origin_of(j)
        return world[name]

    def own(name):     # link that carries this link's geometry after merging fixed joints
        if name not in owner:
            j = parent_joint.get(name)
            owner[name] = own(j.find('parent').get('link')) if j is not None and j.get('type') == 'fixed' else name
        return owner[name]

    parts = []
    base = os.path.dirname(path)

    def primitive(name, el, k, kind):     # URDF box / cylinder / sphere as a part (a mesh in URDF world)
        g = el.find('geometry')
        for typ in ('box', 'cylinder', 'sphere'):
            q = g.find(typ) if g is not None else None
            if q is not None:
                V, F = primitive_mesh(typ, [float(x) for x in q.get('size', '0 0 0').split()],
                                      q.get('radius'), q.get('length'))
                M = pose(name) @ origin_of(el)
                part = Part(f'{name}_{kind}{k}', f'{own(name)}/{name}/{kind}{k}_{typ}', V @ M[:3, :3].T + M[:3, 3], F)
                part.link = own(name)
                parts.append(part)

    for name, el in links.items():
        visuals = el.findall('visual')
        if not visuals:      # no visual: the collision primitives stand for the link (wheels, chassis boxes)
            for k, col in enumerate(el.findall('collision')):
                primitive(name, col, k, 'collision')
        elif name in rules.get('urdf_collision', []):     # visual meshes drawn, the URDF's collision primitives collide
            for k, col in enumerate(el.findall('collision')):
                n0 = len(parts)
                primitive(name, col, k, 'collision')
                for part in parts[n0:]:
                    part.role = 'collision'
        for k, vis in enumerate(visuals):
            mesh = vis.find('geometry/mesh')
            if mesh is None:
                primitive(name, vis, k, 'visual')
                continue
            fn = mesh.get('filename')
            if fn.startswith('file://'):
                fn = fn[7:]
            rels = [fn]
            if fn.startswith('package://'):
                # package://name/meshes/x.stl (ROS), package:///x.stl (empty name, onshape-to-robot),
                # package://../meshes/x.stl: with and without the package name, against the folders below
                rest = fn[len('package://'):].lstrip('/')
                rels = [rest] + ([rest.split('/', 1)[1]] if '/' in rest and not rest.startswith('..') else [])
            # next to the URDF; its assets/ (onshape-to-robot); ROS packages: urdf/ and meshes/ under the package root
            tries = [r for r in rels if os.path.isabs(r)] + [os.path.join(d, r) for r in rels if not os.path.isabs(r)
                                                            for d in (base, os.path.join(base, 'assets'), os.path.join(base, '..'))]
            f = next((t for t in tries if os.path.exists(t)), tries[0])
            if not os.path.exists(f):
                raise RulesError(f'mesh {mesh.get("filename")} of link {name}: not found (tried {", ".join(tries)})')
            if f.lower().endswith('.stl'):
                V, F = read_stl(f)
            else:          # Collada, OBJ, ...: through trimesh (pip install trimesh pycollada)
                import trimesh
                mesh_ = trimesh.load(f, force='mesh')
                V, F = np.asarray(mesh_.vertices, float), np.asarray(mesh_.faces, np.int64)
            V = V * np.array([float(x) for x in mesh.get('scale', '1 1 1').split()])
            M = pose(name) @ origin_of(vis)
            part = Part(os.path.splitext(os.path.basename(fn))[0], f'{own(name)}/{name}/{os.path.basename(fn)}', V @ M[:3, :3].T + M[:3, 3], F)
            part.link = own(name)
            parts.append(part)

    out_links = [n for n in links if own(n) == n]
    out_joints = []
    for j in joints:
        typ = j.get('type')
        if typ == 'fixed':
            continue
        if typ not in ('revolute', 'continuous', 'prismatic'):
            raise RulesError(f'joint {j.get("name")}: type {typ} is not supported')
        child = j.find('child').get('link')
        M = pose(child)
        ax = j.find('axis')
        a = np.array([float(v) for v in (ax.get('xyz') if ax is not None else '1 0 0').split()])
        lim = j.find('limit')
        if typ == 'continuous':
            rng = None      # a wheel spins freely; any other continuous joint takes its range from the rules
        elif lim is None:
            rng = [-180, 180]
        else:
            lo, hi = float(lim.get('lower', 0)), float(lim.get('upper', 0))
            rng = [math.degrees(lo), math.degrees(hi)] if typ == 'revolute' else [lo, hi]
        e = {'name': j.get('name'), 'urdf': j.get('name'), 'parent': own(j.find('parent').get('link')), 'child': child,
             'type': 'slide' if typ == 'prismatic' else 'hinge', 'axis': (M[:3, :3] @ a).tolist(),
             'pos': M[:3, 3].tolist()}
        if rng is not None:
            e['range'] = rng
        if lim is not None and lim.get('effort'):
            e['effort'] = float(lim.get('effort'))
        mim = j.find('mimic')
        if mim is not None:
            e['follow'] = {'joint': mim.get('joint'), 'ratio': float(mim.get('multiplier', 1)), 'offset': float(mim.get('offset', 0))}
        out_joints.append(e)

    inertials = {}
    skip = rules.get('urdf_skip_inertial')       # regex: URDF links whose inertial is a placeholder
    for name, el in links.items():
        ine = el.find('inertial')
        if ine is None or ine.find('mass') is None or (skip and re.search(skip, name)):
            continue
        m = float(ine.find('mass').get('value'))
        i = ine.find('inertia')
        g = lambda k: float(i.get(k, 0))
        I = np.array([[g('ixx'), g('ixy'), g('ixz')], [g('ixy'), g('iyy'), g('iyz')], [g('ixz'), g('iyz'), g('izz')]])
        M = pose(name) @ origin_of(ine)
        com, Rw = M[:3, 3], M[:3, :3]
        inertials.setdefault(own(name), []).append((m, com, Rw @ I @ Rw.T))
    merged = {}
    for l, items in inertials.items():
        m = sum(x[0] for x in items)
        if m <= 0:
            continue
        com = sum(x[0] * x[1] for x in items) / m
        I = sum(x[2] + x[0] * ((x[1] - com) @ (x[1] - com) * np.eye(3) - np.outer(x[1] - com, x[1] - com)) for x in items)
        merged[l] = (m, com, I)
    return parts, out_links, out_joints, merged


def urdf_rules(rules, links, joints):
    """Rules for a URDF source: links and joints from the URDF; rules.joints (matched by "urdf" or "name") override
    names, labels, servos, ranges, home; rules.rename renames links. Joints the rules mark "lock": true are fixed."""
    r = json.loads(json.dumps(rules))
    rename = r.get('rename', {})
    over = {j.get('urdf', j['name']): j for j in r.get('joints', [])}
    known = {j['urdf'] for j in joints}
    for k in over:
        if k not in known:
            raise RulesError(f'rules.joints: "{k}" is not a joint of the URDF')
    names = {}
    out = []
    for j in joints:
        e = dict(j)
        e.update({k: v for k, v in over.get(j['urdf'], {}).items() if k != 'urdf'})
        names[j['urdf']] = e['name']
        out.append(e)
    for e in out:
        e['parent'] = rename.get(e['parent'], e['parent'])
        e['child'] = rename.get(e['child'], e['child'])
        if e.get('follow'):
            e['follow'] = dict(e['follow'], joint=names.get(e['follow']['joint'], e['follow']['joint']))
        if 'servo' not in e and not e.get('follow') and not e.get('passive') and not e.get('wheel') and 'effort' in e:
            e['servo'] = 'stepper' if e['type'] == 'hinge' else 'linear'
            e['torque'] = e['effort']
        e.pop('effort', None)
    r['links'] = [{'name': rename.get(l, l), 'parts': [], **r.get('link_options', {}).get(rename.get(l, l), {})} for l in links]
    r['joints'] = out
    r['source'] = dict(r['source'], up=r['source'].get('up', 'z'), units=r['source'].get('units', 'm'))
    return r


# ---------------------------------------------------------------- rules

def matches(pattern, part):
    """A rules pattern: a regex on the part path, or {"part": regex, "box": [[x0,y0,z0],[x1,y1,z1]]} which also needs
    the part's bounding-box centre inside the box (CAD coordinates): tells identical instances apart (left/right
    wheel, the servos of each leg) and survives re-exports that renumber instances."""
    if isinstance(pattern, str):
        return re.search(pattern, part.path, re.I) is not None
    if 'part' in pattern and not re.search(pattern['part'], part.path, re.I):
        return False
    if 'box' in pattern:
        lo, hi = np.min(pattern['box'], 0), np.max(pattern['box'], 0)
        c = (part.V.min(0) + part.V.max(0)) / 2
        if np.any(c < lo) or np.any(c > hi):
            return False
    return True


def first_match(rules_list, part):
    for pattern, value in rules_list:
        if matches(pattern, part):
            return value
    return None


def primitive_mesh(typ, size=None, radius=None, length=None):
    """Triangle mesh of a box (full size), a cylinder along z or a sphere, centred on the origin."""
    if typ == 'box':
        h = np.asarray(size, float) / 2
        V = np.array([[x, y, z] for x in (-h[0], h[0]) for y in (-h[1], h[1]) for z in (-h[2], h[2])])
        F = np.array([[0, 1, 3], [0, 3, 2], [4, 6, 7], [4, 7, 5], [0, 4, 5], [0, 5, 1],
                      [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]])
    elif typ == 'cylinder':
        n, r, L = 32, float(radius), float(length)
        t = np.linspace(0, 2 * math.pi, n, endpoint=False)
        ring = np.c_[r * np.cos(t), r * np.sin(t)]
        V = np.vstack([np.c_[ring, np.full(n, -L / 2)], np.c_[ring, np.full(n, L / 2)], [[0, 0, -L / 2], [0, 0, L / 2]]])
        F = []
        for i in range(n):
            j = (i + 1) % n
            F += [[i, n + j, j], [i, n + i, n + j], [2 * n, i, j], [2 * n + 1, n + j, n + i]]
        F = np.array(F)
    elif typ == 'sphere':
        nu, nv, r = 24, 12, float(radius)
        V = [[0, 0, r], [0, 0, -r]]
        for i in range(1, nv):
            th = math.pi * i / nv
            V += [[r * math.sin(th) * math.cos(2 * math.pi * k / nu), r * math.sin(th) * math.sin(2 * math.pi * k / nu),
                   r * math.cos(th)] for k in range(nu)]
        F = []
        ring = lambda i, k: 2 + (i - 1) * nu + k % nu
        for k in range(nu):
            F.append([0, ring(1, k), ring(1, k + 1)])
            F.append([1, ring(nv - 1, k + 1), ring(nv - 1, k)])
            for i in range(1, nv - 1):
                F += [[ring(i, k), ring(i + 1, k), ring(i + 1, k + 1)], [ring(i, k), ring(i + 1, k + 1), ring(i, k + 1)]]
        V, F = np.array(V, float), np.array(F)
    else:
        raise RulesError(f'primitive type {typ}: box, cylinder or sphere')
    return V, F


def primitive_parts(rules):
    """Stand-ins for bought parts missing from the authors' CAD (rules.primitives), as parts in CAD coordinates:
    {"name", "link", "type": "box"|"cylinder", "center": [..], "size": [..] (box) | "radius", "length", "axis": [..]
    (cylinder), "material", optional "mass" [kg]}. Named in NOTICE as simplified stand-ins."""
    out = []
    for q in rules.get('primitives', []):
        c = np.asarray(q['center'], float)
        typ = q.get('type', 'box')
        if typ not in ('box', 'cylinder'):
            raise RulesError(f'primitive {q.get("name")}: type must be box or cylinder')
        V, F = primitive_mesh(typ, q.get('size'), q.get('radius'), q.get('length'))
        if typ == 'cylinder':
            a = np.asarray(q.get('axis', [0, 0, 1]), float)
            a = a / np.linalg.norm(a)
            z = np.array([0, 0, 1.0])
            ang = math.degrees(math.acos(max(-1, min(1, a @ z))))
            if ang > 1e-9:
                ax = np.cross(z, a) if np.linalg.norm(np.cross(z, a)) > 1e-12 else np.array([1.0, 0, 0])
                V = V @ rotation(ax, ang).T
        part = Part(q['name'], f'primitive/{q["name"]}', V + c, F)
        part.link, part.material, part.mass = q['link'], q.get('material', 'accent'), q.get('mass')
        if q.get('visual', True) is False:
            part.role = 'collision'
        if part.material not in MATERIALS:
            raise RulesError(f'primitive {q["name"]}: unknown material "{part.material}"')
        out.append(part)
    return out


def number_instances(parts):
    """Repeated paths get "#2", "#3", ... in reading order, so an instance can be named in a regex."""
    seen = {}
    for p in parts:
        seen[p.path] = seen.get(p.path, 0) + 1
        if seen[p.path] > 1:
            p.path = f'{p.path}#{seen[p.path]}'


def assign(rules, parts):
    """Material, link and explicit mass of every part; drops parts the rules leave out. Returns kept parts."""
    drop = rules.get('drop', [])
    mats = [(p, m) for p, m in rules.get('materials', [])]
    links = [(p, l['name']) for l in rules['links'] for p in l['parts']]
    masses = [(p, float(m)) for p, m in rules.get('masses', [])]
    kept, unmatched = [], []
    for part in parts:
        for p, by in rules.get('shift', []):      # CAD units: a part the authors placed wrong (floating, sunk)
            if matches(p, part):
                part.V = part.V + np.asarray(by, float)
        if part.path.startswith('primitive/'):
            kept.append(part)
            continue
        if any(matches(x, part) for x in drop):
            continue
        part.material = first_match(mats, part) or rules.get('default', 'print')
        if part.material == 'drop':
            continue
        if part.material not in MATERIALS:
            raise RulesError(f'{part.path}: unknown material "{part.material}"')
        part.link = first_match(links, part) or part.link or rules.get('rest')
        if part.link is None:
            unmatched.append(part.path)
            continue
        part.mass = first_match(masses, part)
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
    sel = [p for p in parts if matches({k: v for k, v in spec.items() if k in ('part', 'box')}, p)]
    if not sel:
        raise RulesError(f'{where}: no part matches "{spec["part"]}"')
    if 'local' in spec:   # a point in the part file's own coordinates (e.g. a servo's shaft), placed like the part
        if len(sel) != 1:
            raise RulesError(f'{where}: "local" needs exactly one part, "{spec["part"]}" matches {len(sel)}')
        return sel[0].M[:3, :3] @ np.asarray(spec['local'], float) + sel[0].M[:3, 3]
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


def area(V, F):
    return float(np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1).sum() / 2)


def printed_mass(vol, surface, density, scale_m=1.0):
    """Mass of a printed part [kg] from its volume and surface (metres): walls solid, the inside at FILL."""
    walls = min(vol, surface * WALL / scale_m)
    return density * (walls + FILL * (vol - walls))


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
    """Simplify to about target faces: quadric decimation (fast-simplification), then, where that stalls (many small
    disconnected pieces: screws, connectors, PCB parts), vertex clustering on a growing grid until the budget holds."""
    if len(F) <= target:
        return V, F
    try:
        import fast_simplification
        V2, F2 = fast_simplification.simplify(V.astype(np.float32), F.astype(np.int32), 1 - target / len(F))
        V, F = np.asarray(V2, float), np.asarray(F2, np.int64)
    except ImportError:
        pass
    if len(F) > 1.25 * target:
        eps = 1e-4 * float(np.ptp(V, 0).max())
        while len(F) > 1.25 * target and eps < float(np.ptp(V, 0).max()):
            V2, F2 = weld(V, F, eps)
            F2 = F2[np.sort(np.unique(np.sort(F2, 1), axis=0, return_index=True)[1])]   # drop duplicate faces
            if len(F2) >= 4:
                V, F = V2, F2
            eps *= 1.5
        used = np.unique(F)
        remap = np.full(len(V), -1)
        remap[used] = np.arange(len(used))
        V, F = V[used], remap[F]
    return V, F


def write_msh(path, V, F):
    """MuJoCo binary mesh: int32 nvertex nnormal ntexcoord nface, float32 vertices, int32 faces."""
    V = np.asarray(V, '<f4')
    F = np.asarray(F, '<i4')
    with open(path, 'wb') as f:
        f.write(struct.pack('<4i', len(V), 0, 0, len(F)))
        f.write(V.tobytes())
        f.write(F.tobytes())


# ---------------------------------------------------------------- what the page draws

# The .msh meshes are a physics budget (a few thousand faces per link) and look crumpled when drawn. visual.glb holds
# the same meshes, by the same names and in the same frames, from the full CAD: normals computed before simplification
# (CREASE keeps CAD edges sharp), then simplified only as far as VIS_ERRORS of the mesh size allow, and packed with
# meshopt. meta.render.visual points to it, the engine draws it in place of the .msh meshes.
CREASE = 0.6                 # rad, as creasedGeometry() in sim/core/geometry.js
VIS_TOL, VIS_ANG = 0.1, 0.25  # tessellation of STEP/FreeCAD shapes for drawing (CAD units, rad)
VIS_ERRORS = (0.001, 0.002, 0.004)   # allowed deviation, share of the mesh size: the first that fits VIS_BYTES
VIS_BYTES = 900_000           # wanted download size of visual.glb (hard limit: tests/sim-visual.test.mjs)
VIS_FACES = 160_000           # target of the quadric decimation when the error steps are not enough
VIS_RATIO = 0.02              # lower bound of the kept triangles: the error decides, not the ratio
GLTFPACK = 'gltfpack@0.25.0'


def corner_normals(V, F, crease=CREASE):
    """Normal of every face corner: area-weighted over the faces around the vertex within `crease` of this face."""
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    unit = n / np.maximum(np.linalg.norm(n, axis=1), 1e-30)[:, None]
    corner_v = F.reshape(-1)
    order = np.argsort(corner_v, kind='stable')
    face = order // 3                                       # incident faces, grouped by vertex
    deg = np.bincount(corner_v, minlength=len(V))
    start = np.concatenate([[0], np.cumsum(deg)])
    out = np.zeros((len(corner_v), 3))
    k = deg[corner_v]                                       # neighbours of each corner
    ends = np.cumsum(k)
    lo = 0
    while lo < len(k):                                      # corner x incident-face pairs, in chunks
        hi = max(lo + 1, int(np.searchsorted(ends, (ends[lo - 1] if lo else 0) + 4_000_000, 'right')))
        c = np.repeat(np.arange(lo, hi), k[lo:hi])
        first = np.repeat(ends[lo:hi] - k[lo:hi], k[lo:hi])
        g = face[start[corner_v[c]] + np.arange(len(c)) + (ends[lo - 1] if lo else 0) - first]
        ok = np.einsum('ij,ij->i', unit[g], unit[c // 3]) >= math.cos(crease)
        for a in range(3):
            out[lo:hi, a] = np.bincount(c[ok] - lo, weights=n[g[ok], a], minlength=hi - lo)
        lo = hi
    ln = np.linalg.norm(out, axis=1)
    bad = ln < 1e-30
    out[bad] = unit[np.nonzero(bad)[0] // 3]
    return out / np.maximum(np.linalg.norm(out, axis=1), 1e-30)[:, None]


def write_glb(path, meshes):
    """Plain GLB: one node per {name: (V, F)} with positions and creased normals."""
    chunks, views, acc, gm, nodes, at = [], [], [], [], [], 0

    def add(a, target):
        nonlocal at
        b = a.tobytes()
        b += b'\0' * (-len(b) % 4)
        views.append({'buffer': 0, 'byteOffset': at, 'byteLength': len(b), 'target': target})
        chunks.append(b)
        at += len(b)
        return len(views) - 1
    for name, (V, F) in meshes.items():
        N = corner_normals(V, F)
        key = np.c_[F.reshape(-1), np.round(N * 1000).astype(np.int64)]
        _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        P = np.asarray(V[F.reshape(-1)[first]], '<f4')
        Q = np.asarray(N[first], '<f4')
        i = len(acc)
        acc += [{'bufferView': add(P, 34962), 'componentType': 5126, 'count': len(P), 'type': 'VEC3',
                 'min': P.min(0).tolist(), 'max': P.max(0).tolist()},
                {'bufferView': add(Q, 34962), 'componentType': 5126, 'count': len(Q), 'type': 'VEC3'},
                {'bufferView': add(np.asarray(inv.reshape(-1), '<u4'), 34963), 'componentType': 5125, 'count': len(F) * 3, 'type': 'SCALAR'}]
        gm.append({'name': name, 'primitives': [{'attributes': {'POSITION': i, 'NORMAL': i + 1}, 'indices': i + 2}]})
        nodes.append({'name': name, 'mesh': len(gm) - 1})
    doc = {'asset': {'version': '2.0', 'generator': 'cad2mjcf.py'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}],
           'nodes': nodes, 'meshes': gm, 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': at}]}
    j = json.dumps(doc).encode()
    j += b' ' * (-len(j) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + at))
        f.write(struct.pack('<I4s', len(j), b'JSON') + j)
        f.write(struct.pack('<I4s', at, b'BIN\0'))
        for c in chunks:
            f.write(c)


def write_visual(out, meshes, want=VIS_BYTES):
    """visual.glb from {mesh name: (V, F)} in full detail. A file over `want` bytes (a phone downloads it) is packed
    again with a larger error; if thousands of small holes and bearings still keep it large, once more after quadric
    decimation, which may close them. The first file that fits wins, else the smallest."""
    best = None
    with tempfile.TemporaryDirectory(prefix='cad2mjcf-') as tmp:
        raw, packed = os.path.join(tmp, 'raw.glb'), os.path.join(tmp, 'packed.glb')

        def pack(errors):
            nonlocal best
            for e in errors:
                subprocess.run(['npx', '-y', GLTFPACK, '-i', raw, '-o', packed, '-kn', '-cc', '-vp', '14', '-vn', '8', '-sp',
                                '-si', str(VIS_RATIO), '-se', str(e)], check=True, stdout=subprocess.DEVNULL)
                with open(packed, 'rb') as f:
                    b = f.read()
                if best is None or len(b) < len(best):
                    best = b
                if len(b) <= want:
                    return True
            return False
        write_glb(raw, meshes)
        if not pack(VIS_ERRORS):
            import fast_simplification
            total, small = sum(len(F) for _, F in meshes.values()), {}
            for name, (V, F) in meshes.items():
                t = max(1500, int(VIS_FACES * len(F) / total))
                if len(F) > t:
                    lo, k = V.min(0), float(np.ptp(V, 0).max())
                    V2, F2 = fast_simplification.simplify(((V - lo) / k).astype(np.float32), F.astype(np.int32), 1 - t / len(F), agg=3)
                    V, F = weld(np.asarray(V2, float) * k + lo, np.asarray(F2, np.int64), 1e-6)
                small[name] = (V, F)
            write_glb(raw, small)
            pack(VIS_ERRORS[:2])
    with open(os.path.join(out, 'visual.glb'), 'wb') as f:
        f.write(best)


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


def build(rules, parts, out, presets=None, inertials=None, visual=None):
    """Write robot.xml, meshes, meta.json and NOTICE.txt for the assigned parts. Returns a summary dict.
    inertials: link -> (mass, com, inertia about com) in CAD coordinates (the author's values) instead of estimates.
    visual: None (no visual.glb), or the assigned parts to draw (`parts` itself, or the same parts tessellated finer)."""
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

    cad = [Shape(p.path, p.V, p.M) for p in parts]      # CAD coordinates, for points named in the rules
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
    if visual is not None and visual is not parts:
        for p in visual:
            p.V = to_model(p.V) - origin

    # joint anchors: CAD point -> model coordinates
    anchor = {root: np.zeros(3)}
    axis = {}
    for l, j in joint_of.items():
        anchor[l] = to_model(point(j['pos'], cad, f'joint {j["name"]}.pos') + np.asarray(j.get('shift', [0, 0, 0]), float)) - origin
        a = j.get('axis', [0, 0, 1])
        if isinstance(a, dict):   # {"part": regex, "local": [dx, dy, dz]}: a direction in the part file's frame
            sel = [q for q in cad if matches({k: v for k, v in a.items() if k in ('part', 'box')}, q)]
            if len(sel) != 1:
                raise RulesError(f'joint {j["name"]}.axis: "{a.get("part")}" matches {len(sel)} parts, needs 1')
            a = sel[0].M[:3, :3] @ np.asarray(a['local'], float)
        a = np.asarray(a, float) @ R.T
        axis[l] = a / np.linalg.norm(a) * (-1 if j.get('reverse') else 1)     # "reverse": positive the other way

    # meshes and inertia per link
    budget = rules.get('mesh', {}).get('faces', 3000)
    budgets = {l['name']: l.get('faces', budget) for l in rules['links']}
    os.makedirs(os.path.join(out, 'meshes'), exist_ok=True)
    for f in os.listdir(os.path.join(out, 'meshes')):
        if f.endswith('.msh'):
            os.remove(os.path.join(out, 'meshes', f))
    geoms = {l: [] for l in links}
    nocol = rules.get('nocollide', {})

    def by_material(ps):
        out = {}
        for k, p in enumerate(ps):
            if isinstance(nocol, list) and p.role == 'both' and any(matches(x, p) for x in nocol):
                p.role = 'visual'
            # collision-only pieces stay separate geoms (MuJoCo collides a mesh as its convex hull)
            out.setdefault((p.material, p.role, k if p.role == 'collision' else 0), []).append(p)
        return out

    def merged(ps, l):
        V = np.concatenate([p.V for p in ps]) - anchor[l]
        off = np.cumsum([0] + [len(p.V) for p in ps[:-1]])
        return weld(V, np.concatenate([p.F + o for p, o in zip(ps, off)]), 1e-6)

    glide = {}                # collision piece -> its friction with the floor (ball casters)
    drawn = {}
    inertial, summary = {}, {'links': {}, 'faces': 0, 'mass': 0.0}
    for l in links:
        mine = [p for p in parts if p.link == l]
        m_tot, first_tot, C_tot = 0.0, np.zeros(3), np.zeros((3, 3))
        for p in mine:
            vol, first, C = moments(p.V, p.F)
            if p.mass is not None:
                m = p.mass
            elif p.material in PRINTED:
                m = printed_mass(vol, area(p.V, p.F), PRINTED[p.material], scale_m=1.0)
            else:
                m = MATERIALS[p.material][1] * vol
            k = m / vol if vol > 0 else 0
            m_tot += m
            first_tot += k * first
            C_tot += k * C
        if inertials and l in inertials:
            m_tot, c_cad, I_cad = inertials[l]
            com = to_model(c_cad) - origin
            I = R @ I_cad @ R.T * scale ** 2
        elif m_tot > 0:
            com = first_tot / m_tot
            Cc = C_tot - m_tot * np.outer(com, com)
            I = np.trace(Cc) * np.eye(3) - Cc
        else:
            com, I, m_tot = np.zeros(3) + anchor[l], np.eye(3) * 1e-7, 1e-3
        I = I + np.eye(3) * 1e-9
        inertial[l] = (m_tot, com - anchor[l], I)
        total = sum(len(p.F) for p in mine) or 1
        fine = by_material([p for p in visual if p.link == l]) if visual is not None and visual is not parts else None
        for (mat, role, k), ps in sorted(by_material(mine).items()):
            nf = sum(len(p.F) for p in ps)
            V, F = full = merged(ps, l)
            V, F = simplify(V, F, max(200, int(budgets[l] * nf / total)))
            if len(F) < 4:
                continue
            ext = np.ptp(V, 0)
            name = f'{l}_{mat}' + {'both': '', 'visual': '_visual', 'collision': f'_collision{k}'}[role]
            write_msh(os.path.join(out, 'meshes', name + '.msh'), V, F)
            if visual is not None and role != 'collision':
                drawn[name] = merged(fine[(mat, role, k)], l) if fine else full
            if role == 'collision' and any(matches(x, p) for x in rules.get('glide', []) for p in ps):
                glide[name] = 0.01
            geoms[l].append((name, mat, role != 'visual' and bool(ext.min() > 0.0015), role != 'collision'))
            summary['faces'] += len(F)
        summary['links'][l] = {'parts': len(mine), 'mass_kg': round(m_tot, 4)}
        summary['mass'] += m_tot

    if drawn:
        write_visual(out, drawn)

    # MJCF
    for j in joints:
        if j.get('passive') and (j.get('servo') or j.get('follow')):
            raise RulesError(f'joint {j["name"]}: passive joints have no servo and follow nothing')
        if j.get('wheel') and (not isinstance(j['wheel'], str) or j.get('servo') or j.get('follow') or j.get('passive')):
            raise RulesError(f'joint {j["name"]}: "wheel" is "left", "right" or another group id, without servo/follow/passive')
        if j.get('omni', False) is not False and not j.get('wheel'):
            raise RulesError(f'joint {j["name"]}: "omni" is for drive wheels ("wheel")')
        if j.get('wheel') and j['wheel'] not in ('left', 'right') and j.get('omni', False) is False:
            raise RulesError(f'joint {j["name"]}: a wheel that is not "left" or "right" must be "omni"')
        if j.get('steer') and not j.get('servo'):
            raise RulesError(f'joint {j["name"]}: a steering joint needs a servo')
        if 'range' not in j and not (j.get('wheel') or j.get('passive')):     # wheels turn without end
            raise RulesError(f'joint {j["name"]}: needs a range')
        if rules.get('kinematic') and rules.get('level') != 'S3':
            raise RulesError('kinematic: only at level S3')
        if has_physics(rules) and not (j.get('servo') or j.get('passive') or j.get('follow') or j.get('wheel')):
            raise RulesError(f'joint {j["name"]}: at {rules.get("level", "S2")} a joint needs "servo", "wheel", "passive" or "follow"')
        if 'label' not in j and not (j.get('passive') or j.get('follow') or j.get('wheel') or j.get('steer')):
            raise RulesError(f'joint {j["name"]}: needs a label {{cs, en}}')
    servo = {l: (None if j.get('passive') else servo_of(j, presets)) for l, j in joint_of.items()}
    # omni wheels: a capsule along the axle touches the floor. MuJoCo aligns a plane-capsule contact with the capsule,
    # so an explicit <pair> can slide along the axle (the rollers, which are not modelled) and grip in the rolling
    # direction. A sphere on two free hinges does not work: once it rolled 90°, a hinge lines up with the axle.
    omni = {}
    for l, j in joint_of.items():
        if j.get('omni', False) is not False:      # true or {"radius": mm, "slide": friction along the axle}
            o = j['omni'] if isinstance(j['omni'], dict) else {}
            a = np.asarray(axis[l], float)
            a = a / np.linalg.norm(a)
            if 'radius' in o:
                r = float(o['radius']) * scale
            else:
                V = np.concatenate([p.V for p in parts if p.link == l]) - anchor[l]
                r = float(np.max(np.linalg.norm(V - np.outer(V @ a, a), axis=1)))
            omni[l] = (r, a, float(o.get('slide', 0.01)))
    # other wheels: a cylinder around the axle touches the floor. The hull of a tyre mesh is a polygon and makes the robot hop
    tyre = {}
    for l, j in joint_of.items():
        if l in omni or not (j.get('wheel') or (j.get('passive') and 'range' not in j)) or l in parent.values():
            continue
        a = np.asarray(axis[l], float)
        a = a / np.linalg.norm(a)
        V = np.concatenate([p.V for p in parts if p.link == l]) - anchor[l]
        h, rad = V @ a, np.linalg.norm(V - np.outer(V @ a, a), axis=1)
        if rad.max() > np.ptp(h) / 2:              # a ball caster or a roller is no wheel
            tyre[l] = (float(rad.max()), float(np.ptp(h) / 2), a * float((h.max() + h.min()) / 2), a)
    ts = rules.get('timestep', 0.002)
    for l, s in servo.items():
        # once forcerange clips the actuator force, its kv acts explicitly: kv * dt must stay well below the
        # armature, or a light joint rings at the step rate (a 10 g jaw with kv 40 did)
        if s and s.get('kv', 0) * ts > 0.5 * s['armature']:
            raise RulesError(f'joint {joint_of[l]["name"]}: kv {s["kv"]} too high for armature {s["armature"]} at timestep {ts} '
                             f'(need kv <= {0.5 * s["armature"] / ts:g}); raise armature or lower kv')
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
    used = sorted({g[1] for gs in geoms.values() for g in gs if g[3]})
    for m in used:
        c = MATERIALS[m][0]
        xml.append(f'    <material name="{m}" rgba="{fmt(c, 3)} 1"/>')
    for l in links:
        for name, *_ in geoms[l]:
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
            k = math.pi / 180 if typ == 'hinge' else scale
            attrs = f'name="{j["name"]}" type="{typ}" axis="{fmt(axis[l])}"'
            if 'range' in j:      # drive wheels may spin freely (no range)
                lo, hi = j['range']
                attrs += f' range="{fmt(lo * k)} {fmt(hi * k)}"'
            if s:
                attrs += f' damping="{fmt(s["damping"])}" armature="{fmt(s["armature"])}" frictionloss="{fmt(s["frictionloss"])}"'
            else:   # passive (wheel, rocker, caster), follower or drive-wheel joint: no position servo
                attrs += f' damping="{fmt(j.get("damping", 0.05))}" armature="{fmt(j.get("armature", 0.001))}"'
                if j.get('frictionloss'):
                    attrs += f' frictionloss="{fmt(j["frictionloss"])}"'
            xml.append(f'{pad}  <joint {attrs}/>')
        for name, mat, coll, vis in geoms[l]:
            if vis:
                xml.append(f'{pad}  <geom class="visual" mesh="{name}" material="{mat}"/>')
            nocol = rules.get('nocollide', {})
            if coll and not (isinstance(nocol, dict) and nocol.get(l)) and l not in omni and l not in tyre:
                slip = f' priority="1" friction="{fmt(glide[name])} 0.005 0.0001"' if name in glide else ''
                xml.append(f'{pad}  <geom class="collision" mesh="{name}"{slip}/>')
        if l in omni:
            r, a, _ = omni[l]
            xml.append(f'{pad}  <geom name="{joint_of[l]["name"]}_floor" class="collision" type="capsule" size="{fmt(r)} 0.004" zaxis="{fmt(a)}"/>')
        if l in tyre:
            r, half, mid, a = tyre[l]
            xml.append(f'{pad}  <geom name="{joint_of[l]["name"]}_floor" class="collision" type="cylinder" size="{fmt(r)} {fmt(half)}" pos="{fmt(mid)}" zaxis="{fmt(a)}"/>')
        for c in children[l]:
            body(c, depth + 1, anchor[l])
        xml.append(f'{pad}</body>')

    body(root, 2, np.zeros(3))
    xml.append('  </worldbody>')

    def dfs(l):      # MJCF joint order = depth-first body order (keyframe qpos follows it)
        return [l] + [x for c in children[l] for x in dfs(c)]
    order = [l for l in dfs(root) if l in joint_of]
    acts = [l for l in order if servo[l] and not joint_of[l].get('follow')]
    eq = [l for l in order if joint_of[l].get('follow')]
    if eq:
        xml.append('  <equality>')
        for l in eq:
            f = joint_of[l]['follow']
            xml.append(f'    <joint joint1="{joint_of[l]["name"]}" joint2="{f["joint"]}" polycoef="{fmt(f.get("offset", 0))} {fmt(f.get("ratio", 1))} 0 0 0" solref="0.005 1"/>')
        xml.append('  </equality>')
    excl = rules.get('exclude', [])
    if excl or omni:
        xml.append('  <contact>')
        for a, b in excl:
            xml.append(f'    <exclude body1="{a}" body2="{b}"/>')
        for l in order:
            if l in omni:
                xml.append(f'    <pair geom1="floor" geom2="{joint_of[l]["name"]}_floor" condim="4" friction="{fmt(omni[l][2])} 1 0.003 0.0001 0.0001"/>')
        xml.append('  </contact>')
    wheels = [l for l in order if joint_of[l].get('wheel')]

    def gear(j):
        st = j.get('steer')
        return -1 if (not isinstance(st, bool) and isinstance(st, (int, float)) and st < 0) else 1
    if acts or wheels:
        xml.append('  <actuator>')
        for l in acts:
            j, s = joint_of[l], servo[l]
            lo, hi = j['range']
            k = math.pi / 180 if j.get('type', 'hinge') == 'hinge' else scale
            g = gear(j)       # "steer": -1: a steering joint that turns opposite to the steering command
            lo, hi = sorted([lo * g, hi * g])
            xml.append(f'    <position name="{j["name"]}" joint="{j["name"]}" kp="{fmt(s["kp"])}" kv="{fmt(s.get("kv", 0))}" '
                       f'forcerange="{fmt(-s["torque"])} {fmt(s["torque"])}" ctrlrange="{fmt(lo * k)} {fmt(hi * k)}"'
                       + (' gear="-1"' if g < 0 else '') + '/>')
        speed = float(rules.get('drive', {}).get('speed', 10))
        for l in wheels:      # drive wheels: velocity actuators (meta.drive), ctrl = wheel speed in rad/s
            j = joint_of[l]
            t = float(j.get('torque', 1.0))
            xml.append(f'    <velocity name="{j["name"]}" joint="{j["name"]}" kv="{fmt(j.get("kv", 1.0))}" '
                       f'forcerange="{fmt(-t)} {fmt(t)}" ctrlrange="{fmt(-speed)} {fmt(speed)}"/>')
        xml.append('  </actuator>')

    def home(j):
        f = j.get('follow')
        if f:               # a follower starts where its joint equality puts it (SI units, like the polycoef above)
            return f.get('offset', 0) + f.get('ratio', 1) * home(next(joint_of[l] for l in order if joint_of[l]['name'] == f['joint']))
        h = j.get('home', 0)
        return h * (math.pi / 180 if j.get('type', 'hinge') == 'hinge' else scale)

    qpos = []
    if rules.get('free'):
        qpos += [0, 0, float(rules['free'].get('height', 0)), 1, 0, 0, 0]
    for l in order:
        qpos += [home(joint_of[l])]
    ctrl = [home(joint_of[l]) * gear(joint_of[l]) for l in acts] + [0.0] * len(wheels)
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
        for name, *_ in geoms[l]:
            files[f'meshes/{name}.msh'] = f'meshes/{name}.msh'
    level = rules.get('level', 'S2')
    mj = []
    for l in order:
        j = joint_of[l]
        if j.get('follow') or j.get('passive') or j.get('wheel') or j.get('steer'):
            continue      # not a control on the panel (wheels and steering are driven through meta.drive)
        e = {'name': j['name']}
        if servo[l]:
            e['actuator'] = j['name']
        e['label'] = j['label']
        if 'group' in j:
            e['group'] = j['group']
        if j.get('grip'):
            e['grip'] = True
        mj.append(e)
    meta = {'id': rid, 'version': 1, 'level': level}
    if rules.get('kinematic'):
        meta['kinematic'] = True            # S3 without physics: joints only move (sim/core/meta.js hasPhysics)
    meta['name'] = rules['name']
    if rules.get('page'):
        meta['page'] = rules['page']
    meta.update({'model': 'robot.xml', 'files': files, 'keyframe': 'home', 'joints': mj})
    if rules.get('groups'):
        meta['groups'] = rules['groups']
    if wheels:
        drive = {'left': [joint_of[l]['name'] for l in wheels if joint_of[l]['wheel'] == 'left'],
                 'right': [joint_of[l]['name'] for l in wheels if joint_of[l]['wheel'] == 'right'],
                 'speed': float(rules.get('drive', {}).get('speed', 10))}
        for k in ('left', 'right'):
            if not drive[k] and omni:
                del drive[k]
        if omni:
            # engine contract: per omni wheel its velocity actuator, rolling direction for positive speed
            # (axle x up, body frame at the start pose) and contact point (x, y) from the root body origin
            drive['omni'] = []
            for l in order:
                if l in omni:
                    a = np.asarray(axis[l], float) / np.linalg.norm(axis[l])
                    d = np.cross(a, [0, 0, 1.0])[:2]
                    d = d / np.linalg.norm(d)
                    pos = (anchor[l] - anchor[root])[:2]
                    drive['omni'].append({'actuator': joint_of[l]['name'], 'dir': [round(float(x), 6) for x in d],
                                          'pos': [round(float(x), 6) for x in pos]})
        steer = [l for l in acts if joint_of[l].get('steer')]
        if steer:
            mx = rules.get('drive', {}).get('steer_max')
            if mx is None:
                mx = min(min(abs(x) for x in joint_of[l]['range']) for l in steer)
            drive['steer'] = {'actuators': [joint_of[l]['name'] for l in steer], 'max': round(math.radians(mx), 6)}
        meta['drive'] = drive
    if rules.get('tip'):
        meta['tip'] = rules['tip']          # machines with up to three axes: the point WASD move (sim/core/axes.js)
    if rules.get('view'):
        meta['view'] = rules['view']        # may carry "follow": "<body>" for mobile robots
    render = {'materials': {'print': rules.get('colour', PRINT_COLOUR)}} if 'print' in used else {}
    render.update(rules.get('render', {}))
    if drawn:
        render['visual'] = 'visual.glb'
    if render:
        meta['render'] = render
    if rules.get('gait'):
        meta['gait'] = rules['gait']        # legged: open-loop gait from a search in simulation (sim/core/gait.js)
    if rules.get('stand'):
        meta['stand'] = rules['stand']      # legged: held as on a stand while joints are moved by hand (sim/core/joints.js)
    if rules.get('tasks'):
        meta['tasks'] = rules['tasks']      # S3: missions, gripper tips, LeRobot naming (docs/pipeline/sim-tasks.md)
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
    shown = [q['name'] for q in rules.get('primitives', []) if q.get('visual', True)]
    contact = [q['name'] for q in rules.get('primitives', []) if not q.get('visual', True)]
    if contact:
        notice += ['', 'Not from the authors\' CAD: simplified contact shapes, not drawn: ' + ', '.join(contact) + '.']
    if shown:
        notice += ['', 'Not from the authors\' CAD: simplified stand-ins (boxes, cylinders) for bought parts the CAD does not contain: '
                   + ', '.join(shown) + '.']
    notice += ['', 'Changes: converted from the authors\' CAD (' + ', '.join(
        (e if isinstance(e, str) else e.get('member') or e.get('file') or e.get('assembly')) for e in (src.get('files') or [src['urdf']])) + ') by tools/robots-cad/cad2mjcf.py',
               f'with tools/robots-cad/{rid}-joints.json: tessellated, simplified (visual.glb: in full detail, for drawing), parts grouped into links with joints',
               'and actuators, masses and inertias estimated from volumes, recoloured' + (', ' + src['changes'] if src.get('changes') else '') + '.',
               f'Modified {src.get("modified", "")} by printedrobotics.cz. This derivative is shared under the same licence, {src["license"]}.']
    with open(os.path.join(out, 'NOTICE.txt'), 'w') as f:
        f.write('\n'.join(notice).rstrip() + '\n')
    summary['mass'] = round(summary['mass'], 3)
    return summary


def build_mjcf(rules, src, out, visual=False):
    """source.mjcf: the authors' own MJCF, exported from their CAD (e.g. onshape-to-robot), kept as it is
    (closed linkages, ball joints, equality constraints the converter does not model) with its meshes simplified
    to .msh, parts in rules.drop left out, a floor added and the model placed by rules.place
    ({"pos": [..] m, "euler": [..] deg}); meta.json, NOTICE.txt and LICENSE as for CAD input."""
    import xml.etree.ElementTree as ET
    rid, srcd = rules['id'], rules['source']
    # source.mjcf: one file, or several merged in order (an options file, then the model); source.body: a file
    # whose bodies go into the worldbody (models split for include); source.meshdir: mesh paths relative to it
    paths = [os.path.join(src, x) for x in ([srcd['mjcf']] if isinstance(srcd['mjcf'], str) else srcd['mjcf'])]
    root = ET.parse(paths[-1]).getroot()
    paths_rel = [os.path.relpath(x, src) for x in paths] + ([srcd['body']] if srcd.get('body') else [])
    for p in paths[:-1]:
        for i, c in enumerate(ET.parse(p).getroot()):
            if c.tag in ('compiler', 'option', 'size') and root.find(c.tag) is not None:
                for k, v in c.attrib.items():
                    root.find(c.tag).attrib.setdefault(k, v)
            else:
                root.insert(i, c)
    if srcd.get('body'):
        wb = root.find('worldbody')
        if wb is None:
            wb = ET.SubElement(root, 'worldbody')
        for c in ET.parse(os.path.join(src, srcd['body'])).getroot():
            wb.append(c)
    comp = root.find('compiler')
    if comp is None:
        comp = ET.Element('compiler')
        root.insert(0, comp)
    if srcd.get('meshdir') is not None:
        meshdir = os.path.join(src, srcd['meshdir'])
    else:
        meshdir = os.path.join(os.path.dirname(paths[-1]), comp.get('meshdir', ''))
    comp.set('meshdir', 'meshes')
    # a default mesh scale (top-level <default><mesh scale>) goes into the vertices, like a mesh's own scale
    dscale = np.ones(3)
    for d in root.findall('default'):
        for m in d.findall('mesh'):
            dscale = np.array([float(x) for x in m.get('scale', '1 1 1').split()])
            d.remove(m)
    # geom groups to the engine's convention (0-2 visual, 3 collision), e.g. {"1": 3}
    regroup = {str(k): str(v) for k, v in rules.get('regroup', {}).items()}
    if regroup:
        for g in root.iter('geom'):
            if g.get('group') in regroup:
                g.set('group', regroup[g.get('group')])
    drop = rules.get('drop', [])
    budget = rules.get('mesh', {}).get('faces', 1500)
    os.makedirs(os.path.join(out, 'meshes'), exist_ok=True)
    for f in os.listdir(os.path.join(out, 'meshes')):
        os.remove(os.path.join(out, 'meshes', f))
    dropped, files, faces, drawn = set(), {'robot.xml': 'robot.xml'}, 0, {}
    # meshes some geom draws: the rest (collision copies) stay out of visual.glb
    group_of = {d.get('class'): g.get('group') for d in root.iter('default') for g in d.findall('geom') if g.get('group')}
    shown = {g.get('mesh') for g in root.iter('geom') if g.get('mesh')
             and int(g.get('group') or group_of.get(g.get('class')) or 0) <= 2}
    for asset in root.findall('asset'):
        for mesh in list(asset.findall('mesh')):
            name = mesh.get('name') or os.path.splitext(os.path.basename(mesh.get('file')))[0]
            if any(re.search(x, name, re.I) for x in drop):
                asset.remove(mesh)
                dropped.add(name)
                continue
            V, F = read_stl(os.path.join(meshdir, mesh.get('file')))
            sc = np.array([float(x) for x in mesh.get('scale').split()]) if mesh.get('scale') else dscale
            V, F = weld(V * sc, F, 1e-7)
            if visual and name in shown:
                drawn[name] = (V, F)
            V, F = simplify(V, F, budget)
            fn = re.sub(r'[^A-Za-z0-9_.-]+', '_', name)[:60] + '.msh'
            write_msh(os.path.join(out, 'meshes', fn), V, F)
            mesh.set('file', fn)
            mesh.set('name', name)
            mesh.attrib.pop('scale', None)
            files['meshes/' + fn] = 'meshes/' + fn
            faces += len(F)

    def prune(el):
        for c in list(el):
            if c.tag == 'geom' and c.get('mesh') in dropped:
                el.remove(c)
            else:
                prune(c)
    prune(root)
    wb = root.find('worldbody')
    place = rules.get('place', {})
    mount = ET.Element('body', {'name': rules.get('mount', 'mount'), 'pos': fmt(place.get('pos', [0, 0, 0])),
                                'euler': fmt(place.get('euler', [0, 0, 0]))})
    for c in list(wb):
        wb.remove(c)
        mount.append(c)
    wb.append(ET.Element('light', {'pos': '0 0 1.5', 'dir': '0 0 -1', 'directional': 'true'}))
    wb.append(ET.Element('geom', {'name': 'floor', 'type': 'plane', 'size': '2 2 0.05', 'group': '3'}))
    wb.append(mount)
    if comp is not None and comp.get('angle', 'degree') == 'radian':
        mount.set('euler', fmt([math.radians(x) for x in place.get('euler', [0, 0, 0])]))
    ET.indent(root, '  ')
    body = ET.tostring(root, encoding='unicode')
    with open(os.path.join(out, 'robot.xml'), 'w') as f:
        f.write(f'<!-- printedrobotics.cz: {rules["name"]["en"]} for the shared engine (sim/robot/?id={rid}).\n'
                f'     Generated by tools/robots-cad/cad2mjcf.py from the authors\' MJCF with\n'
                f'     tools/robots-cad/{rid}-joints.json; do not edit by hand. -->\n' + body + '\n')
    mj = []
    for j in rules['joints']:
        e = {'name': j['name']}
        if has_physics(rules) or j.get('actuator'):
            e['actuator'] = j.get('actuator', j['name'])
        e['label'] = j['label']
        for k in ('group', 'grip'):
            if k in j:
                e[k] = j[k]
        mj.append(e)
    meta = {'id': rid, 'version': 1, 'level': rules.get('level', 'S2'), 'name': rules['name'], 'model': 'robot.xml',
            'files': files, 'joints': mj}
    if rules.get('page'):
        meta['page'] = rules['page']
    for k in ('kinematic', 'groups', 'tip', 'view', 'render', 'gait', 'stand', 'tasks'):
        if rules.get(k):
            meta[k] = rules[k]
    if drawn:
        write_visual(out, drawn)
        meta['render'] = dict(meta.get('render', {}), visual='visual.glb')
    meta['source'] = {'cad': srcd['url'], 'authors': srcd['authors'], 'license': srcd['license'], 'notice': 'NOTICE.txt',
                      'joints': f'tools/robots-cad/{rid}-joints.json'}
    with open(os.path.join(out, 'meta.json'), 'w') as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)
        f.write('\n')
    notice = [f'{rules["name"]["en"]} simulation model (sim/models/{rid}/)', '',
              f'Source: {srcd.get("title", rules["name"]["en"])} by {srcd["authors"]}',
              f'        {srcd["url"]}' + (f' @ {srcd["commit"]}' if srcd.get('commit') else ''),
              f'Licence: {srcd["license"]}' + (f' ({srcd["license_url"]})' if srcd.get('license_url') else ''), '']
    notice += srcd.get('notice', [])
    notice += ['', f'Changes: the authors\' MJCF ({", ".join(paths_rel)}) taken over by tools/robots-cad/cad2mjcf.py with',
               f'tools/robots-cad/{rid}-joints.json: meshes simplified and converted to .msh (visual.glb: in full detail, for drawing)'
               + (', left out: ' + ', '.join(sorted(dropped)) if dropped else '') + ', floor added, model placed'
               + (', ' + srcd['changes'] if srcd.get('changes') else '') + '.',
               f'Modified {srcd.get("modified", "")} by printedrobotics.cz. This derivative is shared under the same licence, {srcd["license"]}.']
    with open(os.path.join(out, 'NOTICE.txt'), 'w') as f:
        f.write('\n'.join(notice).rstrip() + '\n')
    return {'meshes': len(files) - 1, 'faces': faces, 'dropped': sorted(dropped)}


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
    ap.add_argument('--no-visual', action='store_true', help='skip visual.glb (no node, or a quick look at the physics)')
    a = ap.parse_args(argv)
    with open(a.rules) as f:
        rules = json.load(f)
    try:
        inertials = None
        if rules['source'].get('mjcf'):
            out = a.out or os.path.join(REPO, 'sim', 'models', rules['id'])
            print(json.dumps(build_mjcf(rules, a.src, out, not a.no_visual)))
            lic = rules['source'].get('license_file')
            if lic:
                shutil.copyfile(os.path.join(a.src, lic), os.path.join(out, 'LICENSE'))
            return 0
        if rules['source'].get('urdf'):
            parts, links, joints, inertials = load_urdf(rules, a.src)
            rename = dict({'world': 'base'}, **rules.get('rename', {}))   # "world" is MuJoCo's own body
            rules = dict(rules, rename=rename)
            for p in parts:
                p.link = rename.get(p.link, p.link)
            inertials = {rename.get(k, k): v for k, v in inertials.items()} if rules.get('inertia', 'urdf') == 'urdf' else None
            rules = urdf_rules(rules, links, joints)
        else:
            parts = load_parts(rules, a.src, a.tol, a.ang)
        parts += primitive_parts(rules)
        if a.inspect:
            for p in parts:
                if p.path.startswith('primitive/'):
                    continue
                p.material = first_match(rules.get('materials', []), p) or rules.get('default', 'print')
                if any(matches(x, p) for x in rules.get('drop', [])):
                    p.material = 'drop'
                p.link = first_match([(x, l['name']) for l in rules.get('links', []) for x in l['parts']], p) or p.link or rules.get('rest')
            print(inspect(parts))
            return 0
        parts = assign(rules, parts)
        visual = None if a.no_visual else parts
        if visual and any(re.search(r'\.(step|stp|fcstd)$', str(e if isinstance(e, str) else e.get('member') or e.get('file') or e.get('assembly')), re.I)
                          for e in rules['source'].get('files', [])):      # B-rep sources: tessellate finer for drawing
            m = rules.get('mesh', {})
            visual = assign(rules, load_parts(rules, a.src, min(VIS_TOL, m.get('tol', 0.2)), min(VIS_ANG, m.get('ang', 0.4)))
                            + primitive_parts(rules))
        out = a.out or os.path.join(REPO, 'sim', 'models', rules['id'])
        print(json.dumps(build(rules, parts, out, inertials=inertials, visual=visual)))
        lic = rules['source'].get('license_file')
        if lic:
            shutil.copyfile(os.path.join(a.src, lic), os.path.join(out, 'LICENSE'))
    except RulesError as e:
        print('cad2mjcf: ' + str(e), file=sys.stderr)
        return 2
    return 0


if __name__ == '__main__':
    sys.exit(main())
