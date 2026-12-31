import * as T from "three";
// Closed triangulated load, with a curved rear fillet, cutback at the lip
// and granular relief. Top and base share a perimeter skirt.
export function makeFill(
  parent,
  width = 2.52,
  front = -0.84,
  rear = 0.43,
  floor = -0.205,
  depth = 1.15,
  bed = false,
) {
  const nx = 32,
    nz = 18,
    stride = nx + 1,
    count = stride * (nz + 1),
    idx = [];
  const geo = new T.BufferGeometry(),
    pos = new T.BufferAttribute(new Float32Array(count * 6), 3),
    colors = new T.BufferAttribute(new Float32Array(count * 6), 3);
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      let k = j * stride + i;
      let shade =
        0.72 + 0.26 * Math.sin(k * 81.31) + 0.12 * Math.cos(j * 17 + i * 36);
      for (let l of [k, k + count])
        colors.setXYZ(l, 0.243 * shade, 0.116 * shade, 0.046 * shade);
      if (i < nx && j < nz)
        idx.push(
          k,
          k + stride,
          k + 1,
          k + 1,
          k + stride,
          k + stride + 1,
          k + count,
          k + 1 + count,
          k + stride + count,
          k + stride + count,
          k + 1 + count,
          k + stride + 1 + count,
        );
      function edge(b) {
        idx.push(k, b, b + count, k, b + count, k + count);
      }
      if ((i === 0 && j < nz) || (i === nx && j < nz)) edge(k + stride);
      if ((j === 0 && i < nx) || (j === nz && i < nx)) edge(k + 1);
    }
  geo.setIndex(idx);
  geo.setAttribute("position", pos);
  geo.setAttribute("color", colors);
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.97,
    side: T.DoubleSide,
    flatShading: true,
  });
  const load = new T.Mesh(geo, mat);
  const carrier = new T.Group();
  parent.add(carrier);
  carrier.add(load);
  load.frustumCulled = false;
  load.castShadow = load.receiveShadow = true;
  const stones = new T.InstancedMesh(
      new T.DodecahedronGeometry(0.031),
      new T.MeshStandardMaterial({ color: 0x765239 }),
      42,
    ),
    o = new T.Object3D();
  load.add(stones);
  stones.frustumCulled = false;
  let smooth = 0,
    prev = -1;
  load.visible = false;
  function update(fraction, tilt = 0, dt = 0.016, gravel = false) {
    mat.color.setRGB(gravel ? 1.24 : 1, gravel ? 2.75 : 1, gravel ? 7.4 : 1);
    stones.material.color.setHex(gravel ? 0x828992 : 0x765239);
    let f = Math.max(0, Math.min(1, fraction));
    load.visible = f > 0.00001;
    if (!load.visible) {
      prev = -1;
      return;
    }
    smooth += (tilt - smooth) * (1 - Math.exp(-dt * 7));
    if (prev === f && Math.abs(tilt - smooth) < 0.0001) return;
    prev = f;
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        const k = j * stride + i,
          u = (i / nx) * 2 - 1,
          v = j / nz,
          x = u * width * 0.5,
          z = front + (rear - front) * v;
        let base =
          floor + (bed ? 0 : 0.125 * Math.max(0, (v - 0.78) / 0.22) ** 2);
        let factor = bed ? 0.94 : Math.min(1, 0.03 + v * 1.87);
        let heap = (1 - u * u) * 4 * v * (1 - v);
        let thickness =
          f *
          depth *
          (factor *
            (0.84 + 0.038 * Math.sin(k * 81) + 0.018 * Math.sin(k * 17)) +
            0.5 * heap * f);
        thickness *=
          1 + Math.max(-0.7, Math.min(0.7, smooth)) * (v - 0.5) * 0.74;
        if (!bed)
          thickness = Math.min(
            thickness,
            depth * (Math.min(0.045 + v * 1.91, 1) + 0.59 * heap),
          );
        pos.setXYZ(k, x, base + thickness, z);
        pos.setXYZ(k + count, x, base, z);
      }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    for (let i = 0; i < 42; i++) {
      let k = (3 + ((i * 17) % 13)) * stride + 2 + ((i * 7) % 28);
      o.position.fromBufferAttribute(pos, k);
      o.rotation.set(i, i * 3, i * 0.56);
      o.scale.setScalar(Math.min(1, f * 5) * (0.43 + (i % 7) * 0.16));
      o.updateMatrix();
      stones.setMatrixAt(i, o.matrix);
    }
    stones.instanceMatrix.needsUpdate = true;
  }
  return { load, update, pos, count };
}
