import * as T from "three";
import { visible, object, events, growth } from "./environment";
import { origin } from "./landscape";
import { ground, id, h, original, type } from "./soil";
import { effect } from "./sound";
export function habitat(scene, sets, wood, rock, field, tufts) {
  const dummy = new T.Object3D(),
    tint = new T.Color(),
    up = new T.Vector3(0, 1, 0);
  const pool = [];
  function batch(geo, mat, n) {
    let m = new T.InstancedMesh(geo, mat, n);
    m.frustumCulled = false;
    m.receiveShadow = true;
    m.castShadow = true;
    m.count = 0;
    pool.push(m);
    scene.add(m);
    return m;
  }
  let stones = batch(new T.DodecahedronGeometry(1, 0), rock, 2400),
    trunks = batch(new T.CylinderGeometry(0.78, 1, 1, 10), wood, 1600),
    bushes = batch(
      new T.IcosahedronGeometry(1, 1),
      new T.MeshLambertMaterial({ color: 0x688233 }),
      450,
    ),
    bits = batch(
      new T.TetrahedronGeometry(1),
      new T.MeshLambertMaterial(),
      144,
    );
  const leaf = sets.map((s) => batch(s.obj.geometry, s.obj.material, 980));
  const branches = sets.map((s) =>
    s.limbs ? batch(s.limbs.geometry, wood, 360) : null,
  );
  const chips = Array.from({ length: 144 }, () => ({ life: 0 }));
  let cursor = 0,
    last = -1;
  const chain = new T.Line(
    new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]),
    new T.LineBasicMaterial({ color: 0x24262a }),
  );
  chain.frustumCulled = false;
  scene.add(chain);
  function emit(m, x, y, z, w, l, d, a = 0, b = 0, col = 0xffffff) {
    if (m.count >= m.instanceMatrix.count) return;
    dummy.position.set(x, y, z);
    dummy.rotation.set(b, a, 0, "YXZ");
    dummy.scale.set(w, l, d);
    dummy.updateMatrix();
    m.setMatrixAt(m.count, dummy.matrix);
    m.setColorAt(m.count++, tint.setHex(col));
  }
  return (p, dt, quality) => {
    const X = origin.x,
      Z = origin.z,
      now = performance.now();
    for (let m of pool) m.count = 0;
    const list = visible(p.x + X, p.z + Z, quality === 0 ? 61 : 89);
    for (const o of list) {
      let x = o.x - X,
        z = o.z - Z,
        r = o.r,
        y = o.y;
      if (o.kind === "rock") {
        if (o.burial >= 2 * r) continue;
        emit(
          stones,
          x,
          y,
          z,
          r * 1.08,
          r,
          r,
          o.angle,
          o.roll,
          o.damage > 0.2 ? 0xaaa7a0 : 0xe5e4df,
        );
      } else if (o.kind === "bush") emit(bushes, x, y + 0.35, z, r, 0.5, r);
      else {
        const tree = o.kind === "tree",
          cut = o.kind === "stump",
          l = o.length,
          a = o.angle,
          b = tree ? o.lean : cut ? 0 : Math.PI / 2 - (o.pitch || 0),
          height = tree ? l * 0.5 : 0,
          dx = Math.sin(a) * Math.sin(b),
          dz = Math.cos(a) * Math.sin(b);
        emit(
          trunks,
          x + dx * height,
          y + height * Math.cos(b),
          z + dz * height,
          r,
          l,
          r,
          a,
          b,
        );
        if (tree || o.leafy) {
          let n =
            (o.pine === false ? 2 : 0) +
            (Math.hypot(x - p.x, z - p.z) < 19 + quality * 5 ? 0 : 1);
          let start = tree ? 0 : -l * 0.5;
          if (branches[n])
            emit(
              branches[n],
              x + dx * start,
              y + Math.cos(b) * start,
              z + dz * start,
              l,
              l,
              l,
              a,
              b,
            );
          emit(
            leaf[n],
            x + dx * start,
            y + Math.cos(b) * start,
            z + dz * start,
            l,
            l,
            l,
            a,
            b,
            0xe2edd6,
          );
        }
      }
    }
    let link = p.chain && object(p.chain);
    chain.visible = !!link && !link.gone;
    if (chain.visible) {
      let a = chain.geometry.attributes.position;
      a.setXYZ(0, p.x, p.y + 0.82, p.z);
      a.setXYZ(1, link.x - X, link.y, link.z - Z);
      a.needsUpdate = true;
    }
    for (const e of events.splice(0)) {
      effect(e.name);
      for (let k = 0; k < e.count; k++)
        Object.assign(chips[cursor++ % chips.length], {
          x: e.x,
          y: e.y,
          z: e.z,
          vx: Math.random() * 4 - 2,
          vz: Math.random() * 4 - 2,
          vy: 1 + Math.random() * 3,
          life: 0.65,
          color: ["wood", "crack"].includes(e.name)
            ? k % 2
              ? 0x788c36
              : 0x996543
            : k % 2
              ? 0x6a6561
              : 0xc3b09a,
        });
    }
    for (const q of chips)
      if (q.life > 0) {
        q.life -= dt;
        q.vy -= dt * 9.81;
        q.y += dt * q.vy;
        q.x += dt * q.vx;
        q.z += dt * q.vz;
        emit(
          bits,
          q.x - X,
          q.y,
          q.z - Z,
          0.062,
          0.04,
          0.084,
          q.life * 17,
          q.life * 6,
          q.color,
        );
      }
    for (const m of pool) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    if (now - last > 160 || last < 0) {
      last = now;
      for (let i = 0; i < field.count; i++) {
        let [x, y, z, t, a] = tufts[i],
          k = id(x - X, z - Z),
          f = growth(x, z);
        if (
          Math.max(Math.abs(x - X), Math.abs(z - Z)) < 45 &&
          (type[k] === 2 || Math.abs(h[k] - original[k]) > 0.047)
        )
          f = 0;
        dummy.position.set(x, y, z);
        dummy.rotation.set(
          (1 - f) * 1.14 + 0.105 * Math.sin(x + z + now * 0.002),
          a,
          0,
          "YXZ",
        );
        dummy.scale.set(t, f * t, t);
        dummy.updateMatrix();
        field.setMatrixAt(i, dummy.matrix);
      }
      field.instanceMatrix.needsUpdate = true;
    }
  };
}
