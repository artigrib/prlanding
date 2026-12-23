"""Self-test of cad2mjcf.py on a synthetic three-link arm (STL boxes; a STEP box too when cadquery-ocp is installed).

  python3 -I tools/robots-cad/test_cad2mjcf.py      (needs numpy; mujoco and node make the test stronger)

Checks the rules (links, materials, drop, masses, follow), the mass properties against closed-form values,
the MJCF frames and joints in MuJoCo (python), and the contract with the browser's MuJoCo build
(tools/robots-cad/check-model.mjs) when node is available.
"""
import json
import os
import re
import shutil
import struct
import subprocess
import sys
import tempfile
import unittest
import zipfile

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import cad2mjcf as c2m  # noqa: E402


def box(lo, hi):
    lo, hi = np.asarray(lo, float), np.asarray(hi, float)
    V = np.array([[x, y, z] for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])])
    F = np.array([[0, 1, 3], [0, 3, 2], [4, 6, 7], [4, 7, 5], [0, 4, 5], [0, 5, 1],
                  [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]])
    return V, F


def write_stl(path, V, F):
    with open(path, 'wb') as f:
        f.write(b'\0' * 80 + struct.pack('<I', len(F)))
        for t in F:
            f.write(struct.pack('<3f', 0, 0, 0) + V[t].astype('<f4').tobytes() + b'\0\0')


# CAD frame of the synthetic arm: millimetres, Y up (like many SolidWorks exports)
PARTS = {
    'base_plate': ([-40, 0, -40], [40, 20, 40]),          # base, 80 x 20 x 80
    'servo_base': ([-12, 20, -20], [12, 60, 20]),         # base servo, explicit mass
    'upper_arm': ([-10, 60, -10], [10, 160, 10]),         # link 1, rotates about Y (vertical) at y = 60
    'fore_arm': ([-8, 160, -8], [8, 240, 8]),             # link 2, pitches about X at y = 160
    'finger_l': ([-8, 240, -2], [-2, 270, 2]),
    'finger_r': ([2, 240, -2], [8, 270, 2]),
    'screw_m3': ([0, 0, 0], [3, 3, 10]),                  # dropped
    'caster': ([30, 0, 30], [40, 10, 40]),                # passive wheel on the base
}

RULES = {
    'id': 'testarm', 'level': 'S2', 'name': {'cs': 'Testovací ruka', 'en': 'Test arm'},
    'source': {'url': 'https://example.org/testarm', 'authors': 'Tests', 'license': 'CC0-1.0', 'modified': '2026-12-18',
               'up': 'y', 'units': 'mm', 'files': [f'{n}.stl' for n in PARTS]},
    'drop': ['screw'],
    'materials': [['servo', 'servo']],
    'masses': [['servo_base', 0.055]],
    'links': [
        {'name': 'base', 'parts': ['base_plate', 'servo_base']},
        {'name': 'upper', 'parts': ['upper_arm']},
        {'name': 'fore', 'parts': ['fore_arm']},
        {'name': 'jaw_l', 'parts': ['finger_l']},
        {'name': 'jaw_r', 'parts': ['finger_r']},
        {'name': 'wheel', 'parts': ['caster']},          # listed last, but first child of base in the MJCF tree
    ],
    'joints': [
        {'name': 'pan', 'parent': 'base', 'child': 'upper', 'axis': [0, 1, 0], 'pos': [0, 60, 0], 'range': [-150, 150],
         'servo': 'sts3215', 'label': {'cs': 'Otočení', 'en': 'Pan'}, 'group': 'arm'},
        {'name': 'lift', 'parent': 'upper', 'child': 'fore', 'axis': [1, 0, 0],
         'pos': {'part': 'fore_arm', 'at': ['center', 'min', 'center']}, 'range': [-90, 90], 'home': 10,
         'servo': 'sts3215', 'label': {'cs': 'Rameno', 'en': 'Lift'}, 'group': 'arm'},
        {'name': 'grip', 'parent': 'fore', 'child': 'jaw_l', 'type': 'slide', 'axis': [1, 0, 0], 'pos': [-5, 240, 0],
         'range': [-6, 0], 'servo': 'linear', 'torque': 5, 'label': {'cs': 'Chapadlo', 'en': 'Gripper'}, 'grip': True},
        {'name': 'grip_r', 'parent': 'fore', 'child': 'jaw_r', 'type': 'slide', 'axis': [1, 0, 0], 'pos': [5, 240, 0],
         'range': [0, 6], 'follow': {'joint': 'grip', 'ratio': -1}, 'label': {'cs': 'Prst', 'en': 'Finger'}},
        {'name': 'caster', 'parent': 'base', 'child': 'wheel', 'axis': [1, 0, 0], 'pos': [35, 5, 35], 'range': [-180, 180],
         'passive': True, 'frictionloss': 0.001},
    ],
    'groups': [{'id': 'arm', 'label': {'cs': 'Ruka', 'en': 'Arm'}}],
    'mesh': {'faces': 500},
    'primitives': [{'name': 'camera', 'link': 'fore', 'type': 'cylinder', 'center': [0, 200, 15], 'radius': 5, 'length': 10,
                    'axis': [0, 0, 1], 'material': 'accent', 'mass': 0.01}],
}


class Cad2Mjcf(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(prefix='cad2mjcf-test-')
        cls.src = os.path.join(cls.tmp, 'src')
        cls.out = os.path.join(cls.tmp, 'testarm')
        os.makedirs(cls.src)
        for n, (lo, hi) in PARTS.items():
            write_stl(os.path.join(cls.src, n + '.stl'), *box(lo, hi))
        parts = c2m.assign(RULES, c2m.load_parts(RULES, cls.src) + c2m.primitive_parts(RULES))
        cls.parts = parts
        cls.summary = c2m.build(json.loads(json.dumps(RULES)), parts, cls.out)

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.tmp, ignore_errors=True)

    def test_visual(self):
        # normals: flat on a box (90 degree edges stay sharp), shared across the facets of a sphere
        V, F = c2m.primitive_mesh('box', [2, 2, 2])
        n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
        n = n / np.linalg.norm(n, axis=1)[:, None]
        np.testing.assert_allclose(c2m.corner_normals(V, F), np.repeat(n, 3, axis=0), atol=1e-9)
        V, F = c2m.primitive_mesh('sphere', radius=1)
        out = np.einsum('ij,ij->i', c2m.corner_normals(V, F), V[F.reshape(-1)])
        self.assertGreater(abs(out).min(), 0.97)
        # visual.glb: one node per drawn mesh, listed in meta.json, the CAD surface kept
        rules, d = json.loads(json.dumps(RULES)), os.path.join(self.tmp, 'visual')
        parts = c2m.assign(rules, c2m.load_parts(rules, self.src) + c2m.primitive_parts(rules))
        c2m.build(rules, parts, d, visual=parts)
        with open(os.path.join(d, 'meta.json')) as f:
            self.assertEqual(json.load(f)['render']['visual'], 'visual.glb')
        glb = os.path.join(d, 'visual.glb')
        with open(glb, 'rb') as f:
            b = f.read()
        nodes = {x.get('name') for x in json.loads(b[20:20 + int.from_bytes(b[12:16], 'little')])['nodes']}
        with open(os.path.join(d, 'robot.xml')) as f:
            drawn = set(re.findall(r'class="visual" mesh="([^"]+)"', f.read()))
        self.assertTrue(drawn and drawn <= nodes, (drawn, nodes))
        r = subprocess.run(['node', os.path.join(HERE, '..', '..', 'tests', 'sim-glb.mjs'), glb], capture_output=True, text=True)
        self.assertIn(' 0.0 % crumpled', r.stdout, r.stderr)

    def test_rules(self):
        names = {p.path: (p.link, p.material) for p in self.parts}
        self.assertNotIn('screw_m3', names)
        self.assertEqual(names['servo_base'], ('base', 'servo'))
        self.assertEqual(names['upper_arm'], ('upper', 'print'))

    def test_unmatched_part_is_an_error(self):
        rules = dict(RULES, links=RULES['links'][:-1])
        with self.assertRaises(c2m.RulesError):
            c2m.assign(rules, c2m.load_parts(rules, self.src))

    def test_s2_joint_needs_a_drive(self):
        rules = json.loads(json.dumps(RULES))
        del rules['joints'][-1]['passive']
        with self.assertRaises(c2m.RulesError):
            c2m.build(rules, c2m.assign(rules, c2m.load_parts(rules, self.src)), os.path.join(self.tmp, 'bad'))

    def test_instances_and_regions(self):
        V, F = box([-5, -5, -5], [5, 5, 5])
        parts = [c2m.Part('wheel', 'car/wheel', V + [x, 0, 0], F) for x in (-100, 100, -100)]
        c2m.number_instances(parts)
        self.assertEqual([p.path for p in parts], ['car/wheel', 'car/wheel#2', 'car/wheel#3'])
        left = {'part': 'wheel', 'box': [[-1000, -1000, -1000], [0, 1000, 1000]]}
        self.assertEqual([c2m.matches(left, p) for p in parts], [True, False, True])
        self.assertTrue(c2m.matches(r'wheel#2$', parts[1]))
        rules = {'links': [{'name': 'left', 'parts': [left]}, {'name': 'right', 'parts': ['wheel']}],
                 'drop': [{'box': [[-200, -1, -1], [-50, 1, 1]], 'part': '#3'}]}
        kept = c2m.assign(rules, parts)
        self.assertEqual([(p.path, p.link) for p in kept], [('car/wheel', 'left'), ('car/wheel#2', 'right')])
        np.testing.assert_allclose(c2m.point({'part': 'wheel', 'box': [[0, -9, -9], [999, 9, 9]]}, parts, 't'), [100, 0, 0])

    def test_step_external_assembly(self):
        # a SolidWorks-style assembly STEP: placements only, each part in its own file (here an STL)
        d = os.path.join(self.tmp, 'asm')
        os.makedirs(d, exist_ok=True)
        write_stl(os.path.join(d, 'Cube.stl'), *box([0, 0, 0], [10, 10, 10]))
        step = '''ISO-10303-21;
HEADER;
ENDSEC;
DATA;
#1 = PRODUCT ( 'Top', 'Top', '', ( #90 ) ) ;
#2 = PRODUCT_DEFINITION_FORMATION_WITH_SPECIFIED_SOURCE ( 'ANY', '', #1, .NOT_KNOWN. ) ;
#3 = PRODUCT_DEFINITION ( 'UNKNOWN', '', #2, #91 ) ;
#4 = PRODUCT ( 'Cube', 'Cube', '', ( #90 ) ) ;
#5 = PRODUCT_DEFINITION_FORMATION_WITH_SPECIFIED_SOURCE ( 'ANY', '', #4, .NOT_KNOWN. ) ;
#6 = PRODUCT_DEFINITION ( 'UNKNOWN', '', #5, #91 ) ;
#7 = NEXT_ASSEMBLY_USAGE_OCCURRENCE ( 'NAUO1', ' ', 'Cube-1', #3, #6, $ ) ;
#8 = PRODUCT_DEFINITION_SHAPE ( 'NONE', 'NONE', #7 ) ;
#9 = CONTEXT_DEPENDENT_SHAPE_REPRESENTATION ( #10, #8 ) ;
#10 =( REPRESENTATION_RELATIONSHIP ('NONE','NONE', #30, #31 ) REPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION ( #11 )SHAPE_REPRESENTATION_RELATIONSHIP( ) );
#11 = ITEM_DEFINED_TRANSFORMATION ( 'NONE', 'NONE', #12, #13 ) ;
#12 = AXIS2_PLACEMENT_3D ( 'NONE', #14, #16, #17 ) ;
#13 = AXIS2_PLACEMENT_3D ( 'NONE', #15, #16, #17 ) ;
#14 = CARTESIAN_POINT ( 'NONE',  ( 100.0, 0.0, 5.0 ) ) ;
#15 = CARTESIAN_POINT ( 'NONE',  ( 0.0, 0.0, 0.0 ) ) ;
#16 = DIRECTION ( 'NONE',  ( 0.0, 0.0, 1.0 ) ) ;
#17 = DIRECTION ( 'NONE',  ( 1.0, 0.0, 0.0 ) ) ;
ENDSEC;
END-ISO-10303-21;
'''
        with open(os.path.join(d, 'Top.STEP'), 'w') as f:
            f.write(step)
        rows = c2m.step_assembly(os.path.join(d, 'Top.STEP'))
        self.assertEqual([r[0] for r in rows], ['Cube'])
        np.testing.assert_allclose(rows[0][1][:3, 3], [100, 0, 5])
        parts = c2m.load_parts({'source': {'files': [{'assembly': 'asm/Top.STEP'}]}}, self.tmp)
        np.testing.assert_allclose(parts[0].V.min(0), [100, 0, 5])
        # a point given in the part file's own frame is placed with the part
        np.testing.assert_allclose(c2m.point({'part': 'Cube', 'local': [10, 0, 0]}, parts, 't'), [110, 0, 5])

    def test_budget_with_many_small_pieces(self):
        # 400 separate little boxes (screws, PCB parts): quadric decimation stalls, clustering keeps the budget
        rng = np.random.default_rng(1)
        Vs, Fs = [], []
        for k in range(400):
            lo = rng.uniform(0, 100, 3)
            V, F = box(lo, lo + rng.uniform(0.5, 2, 3))
            Fs.append(F + 8 * k)
            Vs.append(V)
        V, F = c2m.simplify(np.concatenate(Vs), np.concatenate(Fs), 1000)
        self.assertLessEqual(len(F), 1250)
        self.assertGreater(len(F), 100)
        self.assertEqual(F.max() + 1, len(V))

    def test_drive_wheels(self):
        try:
            import mujoco
        except ImportError:
            self.skipTest('mujoco not installed')
        src = os.path.join(self.tmp, 'car')
        os.makedirs(src, exist_ok=True)
        geo = {'chassis': ([-60, -40, 30], [60, 40, 50]), 'wheel_l': ([-30, 40, 0], [30, 50, 60]),
               'wheel_r': ([-30, -50, 0], [30, -40, 60]), 'caster': ([50, -10, 0], [70, 10, 20])}
        for n, (lo, hi) in geo.items():
            write_stl(os.path.join(src, n + '.stl'), *box(lo, hi))
        rules = {'id': 'car', 'level': 'S2', 'name': {'cs': 'Auto', 'en': 'Car'}, 'free': {'height': 0.001},
                 'source': {'url': 'https://example.org/car', 'authors': 'Tests', 'license': 'CC0-1.0', 'up': 'z',
                            'files': [n + '.stl' for n in geo]},
                 'links': [{'name': n, 'parts': [n]} for n in geo],
                 'joints': [
                     {'name': 'left', 'parent': 'chassis', 'child': 'wheel_l', 'axis': [0, 1, 0], 'pos': [0, 45, 30], 'wheel': 'left', 'torque': 2},
                     {'name': 'right', 'parent': 'chassis', 'child': 'wheel_r', 'axis': [0, 1, 0], 'pos': [0, -45, 30], 'wheel': 'right', 'torque': 2},
                     {'name': 'steer', 'parent': 'chassis', 'child': 'caster', 'axis': [0, 0, 1], 'pos': [60, 0, 10], 'range': [-30, 30],
                      'servo': 'sts3215', 'steer': True}],
                 'drive': {'speed': 12}, 'view': {'follow': 'chassis'}}
        out = os.path.join(self.tmp, 'car-out')
        c2m.build(rules, c2m.assign(rules, c2m.load_parts(rules, src)), out)
        with open(os.path.join(out, 'meta.json')) as f:
            meta = json.load(f)
        self.assertEqual(meta['drive'], {'left': ['left'], 'right': ['right'], 'speed': 12.0,
                                         'steer': {'actuators': ['steer'], 'max': round(np.radians(30), 6)}})
        self.assertEqual(meta['joints'], [])          # nothing on the panel: the car is driven through meta.drive
        self.assertEqual(meta['view']['follow'], 'chassis')
        m = mujoco.MjModel.from_xml_path(os.path.join(out, 'robot.xml'))
        d = mujoco.MjData(m)
        mujoco.mj_resetDataKeyframe(m, d, 0)
        self.assertFalse(m.jnt_limited[m.joint('left').id])
        d.ctrl[m.actuator('left').id] = d.ctrl[m.actuator('right').id] = 5
        for _ in range(1000):
            mujoco.mj_step(m, d)
        self.assertGreater(abs(d.qpos[0]), 0.02)       # the car rolled along x

        # "nocollide" as part patterns: drawn without contact; a primitive with "visual": false: contact only
        rules2 = dict(rules, nocollide=['caster'], primitives=[{'name': 'skid', 'link': 'chassis', 'type': 'box', 'center': [50, 0, 5],
                                                                'size': [10, 10, 10], 'visual': False, 'mass': 0.001}])
        out2 = os.path.join(self.tmp, 'car-out2')
        c2m.build(rules2, c2m.assign(rules2, c2m.load_parts(rules2, src) + c2m.primitive_parts(rules2)), out2)
        m2 = mujoco.MjModel.from_xml_path(os.path.join(out2, 'robot.xml'))
        geoms = {(m2.body(m2.geom_bodyid[i]).name, int(m2.geom_group[i])) for i in range(m2.ngeom)}
        self.assertIn(('caster', 2), geoms)
        self.assertNotIn(('caster', 3), geoms)
        names = [m2.geom(i).name for i in range(m2.ngeom)]
        mesh_of = [m2.mesh(m2.geom_dataid[i]).name if m2.geom_dataid[i] >= 0 else '' for i in range(m2.ngeom)]
        skid = [i for i, n in enumerate(mesh_of) if 'collision' in n]
        self.assertEqual([int(m2.geom_group[i]) for i in skid], [3])    # only a collision geom, nothing drawn
        del names

        # "steer": -1: the actuator turns the joint opposite to the command (gear -1, mirrored ctrlrange)
        rules['joints'][2]['steer'] = -1
        c2m.build(rules, c2m.assign(rules, c2m.load_parts(rules, src)), out)
        m = mujoco.MjModel.from_xml_path(os.path.join(out, 'robot.xml'))
        a = m.actuator('steer')
        self.assertEqual(a.gear[0], -1)
        d = mujoco.MjData(m)
        mujoco.mj_resetDataKeyframe(m, d, 0)
        d.ctrl[a.id] = 0.3
        for _ in range(500):
            mujoco.mj_step(m, d)
        self.assertAlmostEqual(d.qpos[m.jnt_qposadr[m.joint('steer').id]], -0.3, delta=0.03)
        rules['joints'][2]['steer'] = True

        # omni wheels: the left wheel as an omni wheel in group "front"; the axle is driven, a capsule grips in
        # the rolling direction and slides along the axle
        rules['joints'][0].update(wheel='front', omni={})
        out = os.path.join(self.tmp, 'kiwi-out')
        c2m.build(rules, c2m.assign(rules, c2m.load_parts(rules, src)), out)
        with open(os.path.join(out, 'meta.json')) as f:
            drive = json.load(f)['drive']
        # engine contract: actuator, rolling direction (axle x up: +y axle rolls along +x), contact point from the root
        self.assertEqual(drive['omni'], [{'actuator': 'left', 'dir': [1.0, 0.0], 'pos': [0.0, 0.045]}])
        self.assertEqual(drive['right'], ['right'])
        self.assertNotIn('left', drive)
        self.assertNotIn('wheels', drive)
        m = mujoco.MjModel.from_xml_path(os.path.join(out, 'robot.xml'))
        g = m.geom('left_floor')
        self.assertEqual(g.type[0], mujoco.mjtGeom.mjGEOM_CAPSULE)
        self.assertAlmostEqual(g.size[0], np.hypot(0.030, 0.030), places=6)   # box corner from the axle
        R = np.zeros(9)
        mujoco.mju_quat2Mat(R, g.quat)
        self.assertAlmostEqual(abs(R.reshape(3, 3)[:, 2] @ m.joint('left').axis), 1, places=6)   # lies along the axle
        self.assertEqual(m.npair, 1)
        self.assertEqual({m.pair_geom1[0], m.pair_geom2[0]}, {m.geom('floor').id, g.id})
        np.testing.assert_allclose(m.pair_friction[0][:2], [0.01, 1])
        d = mujoco.MjData(m)
        mujoco.mj_resetDataKeyframe(m, d, 0)
        for _ in range(200):
            mujoco.mj_step(m, d)
        self.assertFalse(np.isnan(d.qpos).any())

    def test_authors_mjcf(self):
        """source.mjcf: the authors' MJCF kept, meshes to .msh, screws left out, model placed, meta and NOTICE."""
        src = tempfile.mkdtemp()
        out = tempfile.mkdtemp()
        try:
            os.makedirs(os.path.join(src, 'm', 'assets'))
            write_stl(os.path.join(src, 'm', 'assets', 'plate.stl'), *box([-.02, -.02, 0], [.02, .02, .01]))
            write_stl(os.path.join(src, 'm', 'assets', 'm2_screw.stl'), *box([0, 0, 0], [.002, .002, .01]))
            with open(os.path.join(src, 'm', 'robot.xml'), 'w') as f:
                f.write('<mujoco><compiler angle="radian" meshdir="assets"/><asset><mesh file="plate.stl"/>'
                        '<mesh file="m2_screw.stl"/></asset><worldbody><body name="base"><geom type="mesh" mesh="plate"/>'
                        '<geom type="mesh" mesh="m2_screw"/><body name="lid" pos="0 0 .01"><joint name="hinge" range="-1 1"/>'
                        '<geom type="mesh" mesh="plate"/></body></body></worldbody>'
                        '<actuator><position name="hinge" joint="hinge" kp="2"/></actuator></mujoco>')
            rules = {'id': 'mj', 'level': 'S2', 'name': {'cs': 'MJ', 'en': 'MJ'}, 'drop': ['screw'],
                     'place': {'pos': [0, 0, 0.05], 'euler': [90, 0, 0]},
                     'source': {'url': 'https://example.org/mj', 'authors': 'Test', 'license': 'CC0-1.0', 'mjcf': 'm/robot.xml'},
                     'joints': [{'name': 'hinge', 'label': {'cs': 'Víko', 'en': 'Lid'}}]}
            r = c2m.build_mjcf(rules, src, out)
            self.assertEqual(r['dropped'], ['m2_screw'])
            with open(os.path.join(out, 'meta.json')) as f:
                meta = json.load(f)
            self.assertEqual(meta['joints'], [{'name': 'hinge', 'actuator': 'hinge', 'label': {'cs': 'Víko', 'en': 'Lid'}}])
            self.assertEqual(sorted(meta['files']), ['meshes/plate.msh', 'robot.xml'])
            with open(os.path.join(out, 'NOTICE.txt')) as f:
                self.assertIn('left out: m2_screw', f.read())
            try:
                import mujoco
            except ImportError:
                return
            m = mujoco.MjModel.from_xml_path(os.path.join(out, 'robot.xml'))
            d = mujoco.MjData(m)
            mujoco.mj_forward(m, d)
            b = mujoco.mj_name2id(m, mujoco.mjtObj.mjOBJ_BODY, 'lid')
            np.testing.assert_allclose(d.xpos[b], [0, -0.01, 0.05], atol=1e-9)   # 90 deg about x: local z -> world -y
            self.assertEqual(m.nmesh, 1)
        finally:
            shutil.rmtree(src)
            shutil.rmtree(out)

    def test_urdf_mesh_paths(self):
        """package:///x (onshape-to-robot), package://../meshes/x, package://name/x: next to the URDF, in its assets/
        or one folder up; a continuous joint has no range; a floating joint from the root is dropped; collision primitives
        stand for a link with no visual."""
        src = tempfile.mkdtemp()
        try:
            os.makedirs(os.path.join(src, 'r', 'assets'))
            write_stl(os.path.join(src, 'r', 'assets', 'body.stl'), *box([0, 0, 0], [.01, .01, .01]))
            write_stl(os.path.join(src, 'r', 'leg.stl'), *box([0, 0, 0], [.01, .01, .02]))
            os.makedirs(os.path.join(src, 'meshes'))
            write_stl(os.path.join(src, 'meshes', 'foot.stl'), *box([0, 0, 0], [.02, .01, .01]))
            with open(os.path.join(src, 'r', 'robot.urdf'), 'w') as f:
                f.write('<robot name="r"><link name="world"/><joint name="j0" type="floating"><parent link="world"/>'
                        '<child link="body"/><origin xyz="0 0 0.38"/></joint><link name="body"><visual><geometry><mesh filename="package:///body.stl"/>'
                        '</geometry></visual><collision><geometry><sphere radius="0.01"/></geometry></collision></link><link name="leg"><visual><geometry>'
                        '<mesh filename="package://r/leg.stl"/></geometry></visual></link>'
                        '<joint name="hip" type="revolute"><parent link="body"/><child link="leg"/>'
                        '<axis xyz="0 0 1"/><limit lower="-1" upper="1" effort="1" velocity="1"/></joint>'
                        '<link name="foot"><visual><geometry><mesh filename="package://../meshes/foot.stl"/></geometry>'
                        '</visual></link><joint name="wheel" type="continuous"><parent link="leg"/><child link="foot"/>'
                        '<axis xyz="0 1 0"/></joint>'
                        '<link name="tyre"><collision><origin xyz="0 0 0.1"/><geometry><cylinder radius="0.05" length="0.04"/>'
                        '</geometry></collision></link><joint name="spin" type="continuous"><parent link="leg"/>'
                        '<child link="tyre"/><axis xyz="0 0 1"/><limit effort="2" velocity="5"/></joint></robot>')
            parts, links, joints, _ = c2m.load_urdf({'source': {'urdf': 'r/robot.urdf'}}, src)
            self.assertEqual(sorted(p.name for p in parts), ['body', 'foot', 'leg', 'tyre_collision0'])
            self.assertEqual(sorted(links), ['body', 'foot', 'leg', 'tyre'])
            tyre = [p for p in parts if p.link == 'tyre'][0]           # collision cylinder stands for a link with no visual
            np.testing.assert_allclose(np.ptp(tyre.V, 0), [0.1, 0.1, 0.04], atol=1e-3)
            sph = [p for p in c2m.load_urdf({'source': {'urdf': 'r/robot.urdf'}, 'urdf_collision': ['body']}, src)[0]
                   if p.name == 'body_collision0']
            self.assertEqual([p.role for p in sph], ['collision'])        # urdf_collision: the sphere collides, not drawn
            r = c2m.urdf_rules({'source': {'urdf': 'r/robot.urdf'}, 'joints': [{'urdf': 'spin', 'name': 'spin', 'wheel': 'left'}]},
                               links, joints)
            self.assertNotIn('servo', [j for j in r['joints'] if j['name'] == 'spin'][0])   # a wheel gets no default servo          # floating joint and world dropped
            self.assertAlmostEqual(min(p.V[:, 2].min() for p in parts), 0)     # the chassis is the root, at the origin
            self.assertEqual([j['range'] for j in joints if 'range' in j], [[np.degrees(-1), np.degrees(1)]])  # continuous: none
        finally:
            shutil.rmtree(src)

    def test_authors_mjcf_split(self):
        """source.mjcf as several files plus source.body (models split for include), default mesh scale, regroup."""
        src = tempfile.mkdtemp()
        out = tempfile.mkdtemp()
        try:
            os.makedirs(os.path.join(src, 'v', 'parts'))
            write_stl(os.path.join(src, 'v', 'parts', 'arm.stl'), *box([0, 0, 0], [10, 10, 40]))    # millimetres
            files = {'opt.xml': '<mujoco><compiler angle="radian"/><default><mesh scale="0.001 0.001 0.001"/></default></mujoco>',
                     'hand.xml': '<mujoco><asset><mesh name="arm" file="parts/arm.stl"/></asset>'
                                 '<actuator><position name="a" joint="j" kp="1"/></actuator></mujoco>',
                     'body.xml': '<mujoco><body name="arm"><joint name="j" range="-1 1"/><geom type="mesh" mesh="arm"/>'
                                 '<geom type="mesh" mesh="arm" group="1"/></body></mujoco>'}
            for n, x in files.items():
                with open(os.path.join(src, 'v', n), 'w') as f:
                    f.write(x)
            rules = {'id': 'sp', 'level': 'S2', 'name': {'cs': 'S', 'en': 'S'}, 'regroup': {'1': 3},
                     'source': {'url': 'https://example.org/s', 'authors': 'T', 'license': 'MIT', 'meshdir': 'v',
                                'mjcf': ['v/opt.xml', 'v/hand.xml'], 'body': 'v/body.xml'},
                     'joints': [{'name': 'j', 'actuator': 'a', 'label': {'cs': 'J', 'en': 'J'}}]}
            c2m.build_mjcf(rules, src, out)
            try:
                import mujoco
            except ImportError:
                return
            m = mujoco.MjModel.from_xml_path(os.path.join(out, 'robot.xml'))
            self.assertAlmostEqual(float(np.ptp(m.mesh_vert[:, 2])), 0.040, places=6)   # mm scaled once, not twice
            self.assertEqual(sorted(m.geom_group[1:].tolist()), [0, 3])               # floor first; group 1 -> 3
        finally:
            shutil.rmtree(src)
            shutil.rmtree(out)

    def test_urdf_xacro_and_fixed_to_hinge(self):
        """source.xacro runs the real xacro with args and $(find pkg); a fixed joint the rules make a hinge moves."""
        try:
            import xacro  # noqa: F401
        except ImportError:
            self.skipTest('xacro not installed')
        src = tempfile.mkdtemp()
        try:
            os.makedirs(os.path.join(src, 'pkg', 'urdf'))
            os.makedirs(os.path.join(src, 'pkg', 'meshes'))
            write_stl(os.path.join(src, 'pkg', 'meshes', 'b.stl'), *box([0, 0, 0], [.01, .01, .01]))
            with open(os.path.join(src, 'pkg', 'urdf', 'parts.xacro'), 'w') as f:
                f.write('<robot xmlns:xacro="http://www.ros.org/wiki/xacro"><xacro:macro name="part" params="n x">'
                        '<link name="${n}"><visual><origin xyz="${x * 2} 0 0"/><geometry>'
                        '<mesh filename="file://$(find mypkg)/meshes/b.stl"/></geometry></visual></link></xacro:macro></robot>')
            with open(os.path.join(src, 'pkg', 'urdf', 'r.urdf.xacro'), 'w') as f:
                f.write('<robot name="r" xmlns:xacro="http://www.ros.org/wiki/xacro"><xacro:arg name="big" default="false"/>'
                        '<xacro:include filename="$(find mypkg)/urdf/parts.xacro"/>'
                        '<xacro:part n="base" x="0"/><xacro:if value="$(arg big)"><xacro:part n="rocker" x="0.05"/></xacro:if>'
                        '<joint name="pivot" type="fixed"><parent link="base"/><child link="rocker"/></joint></robot>')
            rules = {'source': {'urdf': 'pkg/urdf/r.urdf.xacro',
                                'xacro': {'args': {'big': 'true'}, 'packages': {'mypkg': 'pkg'}}},
                     'joints': [{'urdf': 'pivot', 'name': 'pivot', 'type': 'hinge', 'urdf_axis': [0, 1, 0],
                                 'range': [-20, 20], 'passive': True}]}
            parts, links, joints, _ = c2m.load_urdf(rules, src)
            self.assertEqual(sorted(links), ['base', 'rocker'])
            self.assertEqual([(j['name'], j['axis']) for j in joints], [('pivot', [0, 1, 0])])
            self.assertAlmostEqual([p for p in parts if p.link == 'rocker'][0].V[:, 0].min(), 0.1)
        finally:
            shutil.rmtree(src)

    def test_split_step(self):
        """"split" on a STEP file with several solids in one part -> a part per solid, in the file's order."""
        try:
            from OCP.BRep import BRep_Builder
            from OCP.BRepPrimAPI import BRepPrimAPI_MakeBox
            from OCP.gp import gp_Pnt
            from OCP.STEPControl import STEPControl_AsIs, STEPControl_Writer
            from OCP.TopoDS import TopoDS_Compound
        except ImportError:
            self.skipTest('no OCP')
        src = tempfile.mkdtemp()
        try:
            both, b = TopoDS_Compound(), BRep_Builder()
            b.MakeCompound(both)
            b.Add(both, BRepPrimAPI_MakeBox(4.0, 5.0, 6.0).Shape())
            b.Add(both, BRepPrimAPI_MakeBox(gp_Pnt(20, 0, 0), 7.0, 5.0, 6.0).Shape())
            wr = STEPControl_Writer()
            wr.Transfer(both, STEPControl_AsIs)
            wr.Write(os.path.join(src, 'robot.stp'))
            parts = c2m.load_parts({'source': {'files': [{'file': 'robot.stp', 'split': True}]}}, src)
            self.assertEqual([p.path for p in parts], ['robot/part_1', 'robot/part_2'])
            self.assertEqual([round(float(np.ptp(p.V[:, 0]))) for p in parts], [4, 7])
            self.assertAlmostEqual(float(parts[1].V[:, 0].min()), 20, places=3)
        finally:
            shutil.rmtree(src)

    def test_split_stl_and_fcstd(self):
        """"split": one assembled STL -> a part per connected piece, duplicates once; FreeCAD .FCStd objects."""
        src = tempfile.mkdtemp()
        try:
            A, B = box([0, 0, 0], [10, 10, 10]), box([20, 0, 0], [30, 5, 5])
            V = np.concatenate([A[0], B[0], A[0]])
            F = np.concatenate([A[1], B[1] + 8, A[1] + 16])                  # the second copy of A is a duplicate
            write_stl(os.path.join(src, 'car.stl'), V, F)
            parts = c2m.load_parts({'source': {'files': [{'file': 'car.stl', 'split': True}]}}, src)
            self.assertEqual(sorted(p.path for p in parts), ['car/part_1', 'car/part_2'])
            self.assertEqual(sorted(round(float(np.ptp(p.V[:, 0]))) for p in parts), [10, 10])
            try:
                from OCP.BRepPrimAPI import BRepPrimAPI_MakeBox
                from OCP.BRepTools import BRepTools
            except ImportError:
                return
            brp = os.path.join(src, 'b.brp')
            BRepTools.Write_s(BRepPrimAPI_MakeBox(4.0, 5.0, 6.0).Shape(), brp)
            with zipfile.ZipFile(os.path.join(src, 'chassis.FCStd'), 'w') as z:
                z.writestr('Document.xml', '<Document><ObjectData><Object name="Body071"><Properties>'
                           '<Property name="Shape" type="Part::PropertyPartShape"><Part file="Body071.Shape.brp"/>'
                           '</Property></Properties></Object></ObjectData></Document>')
                z.write(brp, 'Body071.Shape.brp')
            parts = c2m.load_parts({'source': {'files': [{'file': 'chassis.FCStd', 'object': 'Body071',
                                                          'translate': [1, 0, 0]}]}}, src)
            self.assertEqual(parts[0].path, 'chassis/Body071')
            np.testing.assert_allclose(parts[0].V.min(0), [1, 0, 0], atol=1e-6)
            np.testing.assert_allclose(parts[0].V.max(0), [5, 5, 6], atol=1e-6)
        finally:
            shutil.rmtree(src)

    def test_box_moments(self):
        V, F = box([0, 0, 0], [2, 4, 6])
        vol, first, C = c2m.moments(V * 1.0, F)
        self.assertAlmostEqual(vol, 48)
        np.testing.assert_allclose(first / vol, [1, 2, 3])
        com = first / vol
        Cc = C - vol * np.outer(com, com)
        I = np.trace(Cc) * np.eye(3) - Cc
        np.testing.assert_allclose(np.diag(I), [vol * (16 + 36) / 12, vol * (4 + 36) / 12, vol * (4 + 16) / 12], rtol=1e-9)
        # an open mesh (one face missing) falls back to its hull and still gives the box
        vol2, _, _ = c2m.moments(V, F[:-1])
        self.assertAlmostEqual(vol2, 48)

    def test_files(self):
        with open(os.path.join(self.out, 'meta.json')) as f:
            meta = json.load(f)
        self.assertEqual(meta['id'], 'testarm')
        self.assertEqual([j['name'] for j in meta['joints']], ['pan', 'lift', 'grip'])   # follower, passive: no control
        self.assertTrue(meta['joints'][2]['grip'])
        for p in meta['files']:
            self.assertTrue(os.path.exists(os.path.join(self.out, p)), p)
        with open(os.path.join(self.out, 'NOTICE.txt')) as f:
            notice = f.read()
        self.assertIn('Licence: CC0-1.0', notice)
        self.assertIn('testarm-joints.json', notice)
        self.assertIn('stand-ins', notice)
        self.assertIn('camera', notice)

    def test_mujoco(self):
        try:
            import mujoco
        except ImportError:
            self.skipTest('mujoco not installed')
        m = mujoco.MjModel.from_xml_path(os.path.join(self.out, 'robot.xml'))
        d = mujoco.MjData(m)
        # CAD Y up -> MuJoCo Z up; origin on the floor under the base centre
        b = lambda n: mujoco.mj_name2id(m, mujoco.mjtObj.mjOBJ_BODY, n)
        j = lambda n: mujoco.mj_name2id(m, mujoco.mjtObj.mjOBJ_JOINT, n)
        mujoco.mj_forward(m, d)
        np.testing.assert_allclose(d.xpos[b('upper')], [0, 0, 0.060], atol=1e-9)
        np.testing.assert_allclose(d.xpos[b('fore')], [0, 0, 0.160], atol=1e-9)
        np.testing.assert_allclose(m.jnt_axis[j('pan')], [0, 0, 1], atol=1e-9)
        np.testing.assert_allclose(m.jnt_axis[j('lift')], [1, 0, 0], atol=1e-9)
        np.testing.assert_allclose(m.jnt_range[j("lift")], np.radians([-90, 90]), rtol=1e-6)
        np.testing.assert_allclose(m.jnt_range[j('grip')], [-0.006, 0])
        # masses: printed box 20 x 100 x 20 mm at 560 kg/m3; servo as given
        pm = lambda x, y, z: 1240 * (min(1, 2 * (x * y + y * z + x * z) * 1.6 / (x * y * z)) * (1 - 0.2) + 0.2) * x * y * z * 1e-9
        self.assertAlmostEqual(m.body_mass[b('upper')], pm(20, 100, 20), places=6)                # walls + 20 % infill
        self.assertAlmostEqual(m.body_mass[b('fore')], pm(16, 80, 16) + 0.01, places=6)          # + camera stand-in
        base_plate = pm(80, 20, 80)
        self.assertAlmostEqual(m.body_mass[b('base')], base_plate + 0.055, places=6)
        np.testing.assert_allclose(m.body_ipos[b('upper')], [0, 0, 0.050], atol=1e-9)   # COM 50 mm above the joint
        # keyframe: lift home 10 deg; follower obeys the equality
        mujoco.mj_resetDataKeyframe(m, d, 0)
        self.assertAlmostEqual(d.qpos[m.jnt_qposadr[j('lift')]], np.radians(10))
        self.assertAlmostEqual(d.qpos[m.jnt_qposadr[j('caster')]], 0)
        self.assertEqual(m.nu, 3)                                     # pan, lift, grip; not the caster
        self.assertGreaterEqual(j('caster'), 0)
        d.ctrl[2] = -0.005
        for _ in range(1500):
            mujoco.mj_step(m, d)
        self.assertAlmostEqual(d.qpos[m.jnt_qposadr[j('grip')]], -0.005, delta=0.001)
        self.assertAlmostEqual(d.qpos[m.jnt_qposadr[j('grip_r')]], 0.005, delta=0.001)

    def test_browser_mujoco(self):
        if not shutil.which('node'):
            self.skipTest('node not installed')
        r = subprocess.run(['node', os.path.join(HERE, 'check-model.mjs'), self.out], capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def test_step(self):
        try:
            from OCP.BRepPrimAPI import BRepPrimAPI_MakeBox
            from OCP.STEPControl import STEPControl_AsIs, STEPControl_Writer
            from OCP.gp import gp_Pnt
        except ImportError:
            self.skipTest('cadquery-ocp not installed')
        path = os.path.join(self.tmp, 'box.step')
        w = STEPControl_Writer()
        w.Transfer(BRepPrimAPI_MakeBox(gp_Pnt(10, 20, 30), 10, 20, 30).Shape(), STEPControl_AsIs)
        w.Write(path)
        rows = c2m.read_step(path, 0.1, 0.3)
        self.assertEqual(len(rows), 1)
        _, _, V, F, _ = rows[0]
        np.testing.assert_allclose(V.min(0), [10, 20, 30], atol=1e-6)
        np.testing.assert_allclose(V.max(0), [20, 40, 60], atol=1e-6)
        self.assertAlmostEqual(c2m.moments(V, F)[0], 6000, places=3)


if __name__ == '__main__':
    unittest.main(verbosity=2)
