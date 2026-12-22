// sim/core — the drawn meshes of a model (meta.render.visual): a meshopt-packed GLB with one named node per MuJoCo
// mesh, in full detail and with its normals. The .msh meshes are a physics budget and look crumpled when drawn.
// Written by tools/robots-cad/cad2mjcf.py (write_visual), docs/pipeline/sim-models.md.

/** Load the GLB: Map of mesh name -> { geometry, matrix } (matrix: geometry -> frame of the .msh file). */
export async function loadVisual(url) {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/addons/loaders/GLTFLoader.js'),
    import('three/addons/libs/meshopt_decoder.module.js')
  ]);
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
  gltf.scene.updateMatrixWorld(true);
  const out = new Map();
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    let n = o, name;                         // the packer may put the mesh below its named node
    while (n && !name) { const a = gltf.parser.associations.get(n); if (a && a.nodes != null) name = gltf.parser.json.nodes[a.nodes].name; n = n.parent; }
    if (name) out.set(name, { geometry: o.geometry, matrix: o.matrixWorld });
  });
  return out;
}

/** MuJoCo moves every mesh to its inertia frame when it compiles: matrix from the .msh file's frame to that frame. */
export function compiledFrame(T, m, k) {
  const p = m.mesh_pos, q = m.mesh_quat;
  return new T.Matrix4().compose(new T.Vector3(p[3 * k], p[3 * k + 1], p[3 * k + 2]),
    new T.Quaternion(q[4 * k + 1], q[4 * k + 2], q[4 * k + 3], q[4 * k]), new T.Vector3(1, 1, 1)).invert();
}
