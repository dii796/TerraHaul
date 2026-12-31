import { seedObject, unloadFar, object } from "./environment";
import * as T from "three";
import { origin, cell, colors, road } from "./landscape";
import { base, ground } from "./soil";
const { sin, cos, abs, max, min } = Math;
const rnd = (n) => {
  const f = sin(n * 38.238 + origin.seed) * 42753.314;
  return f - Math.floor(f);
};
export function outskirts(scene, canopies, wood, trunk, rock, obstacles) {
  const matrix = new T.Object3D(),
    col = new T.Color();
  function batch(geo, mat, n = 1200) {
    let m = new T.InstancedMesh(geo, mat, n);
    scene.add(m);
    m.frustumCulled = false;
    m.count = 0;
    return m;
  }
  const stems = batch(trunk, wood),
    leaves = [1, 3].map((i) =>
      batch(canopies[i].obj.geometry, canopies[i].obj.material.clone()),
    );
  const blocks = batch(
      new T.BoxGeometry(),
      new T.MeshStandardMaterial({ roughness: 0.7 }),
    ),
    boulders = batch(new T.IcosahedronGeometry(1, 1), rock);
  const groups = [stems, ...leaves, blocks, boulders];
  function instance(m, x, y, z, w, h, d, a, color) {
    if (m.count >= 1200) return;
    matrix.position.set(x, y, z);
    matrix.scale.set(w, h, d);
    matrix.rotation.y = a;
    matrix.updateMatrix();
    m.setMatrixAt(m.count, matrix.matrix);
    m.setColorAt(m.count++, col.setHex(color));
  }
  const positions = [],
    indices = [];
  let last = 0,
    prev = 0;
  for (let r = 48; r <= 192; r += 3) {
    let n = r === 48 ? 512 : 64,
      start = positions.length / 3;
    for (let side = 0; side < 4; side++)
      for (let j = 0; j < n; j++) {
        let u = r * ((j * 2) / n - 1);
        positions.push([u, r, -u, -r][side], 0, [-r, u, r, -u][side]);
      }
    if (last)
      for (let i = 0; i < 4 * n; i++) {
        const factor = last / n,
          a = start + i,
          b = start + ((i + 1) % (4 * n));
        for (let j = 0; j < factor; j++)
          indices.push(
            a,
            prev + i * factor + j,
            prev + ((i * factor + j + 1) % (4 * last)),
          );
        indices.push(a, prev + (((i + 1) * factor) % (4 * last)), b);
      }
    last = n;
    prev = start;
  }
  let geo = new T.BufferGeometry(),
    pos = new T.Float32BufferAttribute(positions, 3),
    tone = new T.Float32BufferAttribute(positions, 3);
  geo.setAttribute("position", pos);
  geo.setAttribute("color", tone);
  geo.setIndex(indices);
  let outer = new T.Mesh(
    geo,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  outer.frustumCulled = false;
  scene.add(outer);
  let lake = new T.Mesh(
    new T.PlaneGeometry(320, 320).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({
      color: 0x407e8d,
      roughness: 0.28,
      metalness: 0.2,
    }),
  );
  scene.add(lake);
  lake.position.y = -0.65;
  return () => {
    for (let j = obstacles.length - 1; j >= 0; j--)
      if (obstacles[j][3]) obstacles.splice(j, 1);
    for (let m of groups) m.count = 0;
    let X = origin.x,
      Z = origin.z,
      region = cell(X, Z);
    unloadFar(X, Z);
    lake.visible = [4, 5, 14, 16].includes(region);
    for (let j = 0; j < pos.count; j++) {
      let x = pos.getX(j),
        z = pos.getZ(j),
        u = x + X,
        v = z + Z;
      pos.setY(j, j < 2048 ? ground(x, z) : base(u, v));
      col
        .setHex(road(u, v) < 3 ? 0x9e8769 : colors[cell(u, v)])
        .multiplyScalar(0.78 + 0.16 * cos(0.38 * u + v * 0.12));
      tone.setXYZ(j, col.r, col.g, col.b);
    }
    pos.needsUpdate = tone.needsUpdate = true;
    geo.computeVertexNormals();
    for (let i = -19; i <= 19; i++)
      for (let j = -19; j <= 19; j++) {
        let u = Math.floor(X / 6) + i,
          v = Math.floor(Z / 6) + j,
          n = u + v * 199999;
        let a = u * 6 + rnd(n) * 5,
          b = v * 6 + rnd(n + 1) * 5;
        if (max(abs(a), abs(b)) < 57 || road(a, b) < 5) continue;
        let x = a - X,
          z = b - Z,
          t = cell(a, b),
          y = base(a, b),
          s = rnd(n + 3),
          r = rnd(n + 5);
        if (lake.visible && y < -0.4) continue;
        if ([12, 17].includes(t) && u % 2 === 0 && v % 2 === 0) {
          if (max(abs(x), abs(z)) < 45) obstacles.push([x, z, 3.44, true]);
          let height = 4 + s * (t === 17 ? 14 : 6);
          instance(
            blocks,
            x,
            y + height / 2 - 0.5,
            z,
            6,
            height + 1,
            6,
            0,
            s < 0.5 ? 0xbfa382 : 0x8a999a,
          );
          instance(blocks, x, y + height, z, 6.4, 0.25, 6.4, 0, 0x445967);
          for (let k = 2; k < height; k += 3)
            instance(blocks, x, y + k, z, 6.04, 0.85, 6.04, 0, 0x334957);
        } else if (
          r <
          [
            0.52, 0.81, 0, 0.05, 0.22, 0.07, 0.03, 0.047, 0.12, 0, 0.09, 0,
            0.01, 0.01, 0.32, 0.05, 0.05, 0.08, 0.66, 0.01,
          ][t]
        ) {
          let size = 4 + 8 * s,
            leaf = leaves[+(t === 1 || t === 4 || t === 10 || r < 0.09)];
          if (max(abs(x), abs(z)) < 80) {
            seedObject("tileT" + n, "tree", a, y, b, size * 0.024, size);
            continue;
          }
          if (object("tileT" + n)) continue;
          instance(stems, x, y - 0.21, z, size, size, size, 0, 0xffffff);
          instance(
            leaf,
            x,
            y - 0.21,
            z,
            size,
            size,
            size,
            n,
            t === 18 ? 0xd0eded : t === 10 ? 0xf9d575 : 0xe2f9d2,
          );
        } else if (s > 0.91) {
          if (max(abs(x), abs(z)) < 80) {
            seedObject(
              "tileR" + n,
              "rock",
              a,
              y + (r + 0.07) * 0.83,
              b,
              r + 0.07,
            );
            continue;
          }
          if (object("tileR" + n)) continue;
          instance(
            boulders,
            x,
            y,
            z,
            r * 2 + 0.2,
            r + 0.22,
            r * 1.55,
            n,
            0xdad1c4,
          );
        }
      }
    for (let m of groups) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  };
}
