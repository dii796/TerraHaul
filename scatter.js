import {growth} from "./environment"
import * as T from "three";
import { type, ground, id, comp, h, original } from "./soil";
import { origin } from "./landscape";
// Each instance samples the persistent surface. No extra physical mass.
export function surfaceDetail(scene) {
  // Deterministically jittered solids: angular stone, soil clod, broken block, clay flake.
  const rough = (g, sx, sy, sz, k) => {
    const q = g.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const x = q.getX(i), y = q.getY(i), z = q.getZ(i),
        j = 1 + k * Math.sin(x * 12.7 + y * 31.3 + z * 74.1);
      q.setXYZ(i, x * j * sx + 0.2 * z, y * j * sy, z * j * sz);
    }
    g.computeVertexNormals();
    return g;
  };
  const shapes = [
    rough(new T.DodecahedronGeometry(1), 1.1, 0.7, 0.85, 0.28),
    rough(new T.IcosahedronGeometry(1, 1), 1, 0.66, 1.1, 0.2),
    rough(new T.BoxGeometry(1.5, 1.1, 1.3, 2, 1, 2), 1, 0.8, 1, 0.2),
    rough(new T.DodecahedronGeometry(1), 1.35, 0.34, 1, 0.22),
  ];
  const skin = new T.MeshStandardMaterial({ roughness: 0.93, flatShading: true });
  const stones = shapes.map((g) => new T.InstancedMesh(g, skin, 3200));
  const blade = new T.ConeGeometry(0.026, 1, 3).translate(0, 0.5, 0);
  const grass = new T.InstancedMesh(blade, new T.MeshLambertMaterial(), 11000);
  const temp = new T.Object3D(),
    color = new T.Color();
  for (const m of [...stones, grass]) {
    m.count = 0;
    m.frustumCulled = false;
    m.receiveShadow = true;
    scene.add(m);
  }
  let bx,
    bz,
    rev,
    time = -1;
  function emit(m, x, y, z, c, t) {
    if (m.count >= m.instanceMatrix.count) return;
    temp.position.set(x, y, z);
    temp.updateMatrix();
    m.setMatrixAt(m.count, temp.matrix);
    m.setColorAt(m.count++, color.setHex(c).multiplyScalar(t));
  }
  return (px, pz, quality) => {
    let X = Math.floor(px / 3) * 3,
      Z = Math.floor(pz / 3) * 3;
    if (
      bx === X &&
      bz === Z &&
      rev === origin.revision &&
      performance.now() - time < 320
    )
      return;
    time = performance.now();
    bx = X;
    bz = Z;
    rev = origin.revision;
    for (const m of [...stones, grass]) m.count = 0;
    for (let i = X - 15; i < X + 15; i++)
      for (let j = Z - 15; j < Z + 15; j++) {
        let u = i + origin.x,
          v = j + origin.z,
          seed = (Math.imul(u, 73856093) ^ Math.imul(v, 19349663)) >>> 0 || 721;
        const rand = () =>
          (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
        let g = type[id(i + 0.5, j + 0.5)] === 2;
        const far = Math.hypot(i - px, j - pz),
          fade = far < 9 ? 1 : Math.max(0.2, 1 - (far - 9) / 9),
          cell = id(i + 0.5, j + 0.5),
          dug = original[cell] - h[cell] > 0.03;
        let count =
          (g ? 46 : dug ? 24 : 9) *
          fade *
          (quality === 0 ? 0.4 : quality > 1 ? 1.35 : 1);
        for (let k = 0; k < count; k++) {
          let x = i + rand(),
            z = j + rand(),
            a = id(x, z),
            is = type[a] === 2;
          // Mostly fine grit, some clods, a few large fragments; packed ground stays smooth.
          if (rand() < comp[a] * 0.8) continue;
          const pick = rand();
          let size = (is ? 0.012 : 0.014) + pick ** 3 * (is ? 0.045 : 0.05);
          if (!is && rand() < (dug ? 0.05 : 0.012)) size = 0.08 + rand() * 0.07;
          const kind = is ? (rand() < 0.85 ? 0 : 2) : 1 + Math.floor(rand() * 3);
          temp.rotation.set(rand() * 0.7 - 0.35, rand() * 6, rand() * 0.7 - 0.35);
          temp.scale.set(size, size * (1 - comp[a] * 0.45), size * (0.75 + rand() * 0.45));
          emit(
            stones[kind],
            x,
            ground(x, z) - size * 0.22,
            z,
            is ? (pick > 0.5 ? 0x9a9da1 : 0x7e8288) : dug ? 0x6b3520 : 0x96522f,
            0.7 + rand() * 0.65,
          );
        }
        let edge = Math.abs(u + 1.4 * Math.sin(v * 0.71));
        if (edge > 10.6 && edge < 29 && Math.abs(v) < 50)
          for (let k = 0; k < (quality ? 7 : 3); k++) {
            let x = i + rand(),
              z = j + rand(),
              a = id(x, z);
            if (
              growth(x+origin.x,z+origin.z)<.35||comp[a] > 0.1 ||
              Math.abs(h[a] - original[a]) > 0.035 ||
              type[a] === 2
            )
              continue;
            for (let t = 0; t < 6; t++) {
              temp.rotation.set(rand() - 0.5, rand() * 6, rand() - 0.5);
              temp.scale.set(1.2, 0.11 + rand() * 0.32, 1);
              emit(
                grass,
                x + rand() * 0.13,
                ground(x, z) - 0.03,
                z + rand() * 0.13,
                t % 2 ? 0x728937 : 0x94a547,
                0.48 + rand() * 0.85,
              );
            }
          }
      }
    for (const m of [...stones, grass]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  };
}
