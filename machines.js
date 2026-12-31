import { pipe, hub as hubcap, ring, decal, panel } from "./trim";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { reflection } from "./metal";
import { buildDigger } from "./rig";
import { width } from "./attachments";
import { steering } from "./dynamics";
import * as T from "three";
import { mesh, box, group, batch, cyl, scene } from "./scene";
import { paint, chrome, steel, tyre } from "./metal";
import { makeFill } from "./fill";
import { parked, specs, excavator, attachment, offset, falling } from "./fleet";
import { ground } from "./soil";
import { root, pose } from "./loader";
const { sin, cos, PI, abs } = Math,
  B = 0x252b2d,
  D = 0x383b3b;
const glass = new T.MeshStandardMaterial({
  color: 0x486576,
  transparent: true,
  opacity: 0.49,
  envMap: reflection,
  envMapIntensity: 0.79,
  depthWrite: false,
  roughness: 0.24,
  metalness: 0.32,
});
const models = [],
  temp = new T.Object3D(),
  axis = new T.Vector3(0, 1, 0);
function beam(o, color, a, b, w, h = w) {
  let start = new T.Vector3(...a),
    end = new T.Vector3(...b),
    mid = start.clone().lerp(end, 0.5);
  let m = box(o, color, mid.x, mid.y, mid.z, w, h, start.distanceTo(end));
  m.lookAt(end);
  return m;
}
function ram(parent) {
  let o = group(parent);
  let body = cyl(o, B, 0, 0, 0, 0.091, 1, 10),
    shaft = cyl(o, chrome, 0, 0, 0, 0.053, 1, 10);
  return (a, b) => {
    let start = new T.Vector3(...a),
      end = new T.Vector3(...b),
      d = end.clone().sub(start),
      len = d.length();
    for (let m of [body, shaft]) {
      m.position.copy(start).lerp(end, m === body ? 0.29 : 0.76);
      m.quaternion.setFromUnitVectors(axis, d.clone().normalize());
      m.scale.y = len * (m === body ? 0.58 : 0.48);
    }
  };
}
function cab(o, x, y, z, w, h, l, Y) {
  let c = group(o, x, y, z);
  box(c, glass, 0, h * 0.5, 0, w, h, l);
  box(c, Y, 0, h + 0.04, 0, w + 0.17, 0.13, l + 0.18);
  box(c, B, 0, 0.04, 0, w + 0.1, 0.2, l + 0.12);
  box(c, B, 0, h * 0.4, 0.19, 0.56, 0.19, 0.5);
  box(c, D, 0, h * 0.65, 0.4, 0.6, h * 0.54, 0.16);
  box(c, D, 0, h * 0.32, -l * 0.37, w * 0.92, 0.22, 0.22);
  mesh(
    c,
    new T.TorusGeometry(0.19, 0.02, 5, 14),
    B,
    0,
    h * 0.48,
    -l * 0.32,
  ).rotation.x = 0.91;
  for (let s of [-1, 1]) {
    for (let t of [-1, 1])
      box(c, B, s * w * 0.5, h * 0.5, t * l * 0.5, 0.075, h, 0.079);
    box(c, B, s * w * 0.5, h * 0.45, 0, 0.066, 0.069, l);
    box(c, B, s * (w * 0.5 + 0.13), h * 0.78, -l * 0.46, 0.32, 0.045, 0.048);
    box(
      c,
      chrome,
      s * (w * 0.5 + 0.29),
      h * 0.71,
      -l * 0.46,
      0.082,
      0.24,
      0.135,
    );
  }
  for (let side of [-1, 1]) {
    box(c, B, side * (w * 0.5 + 0.026), h * 0.22, 0, 0.049, h * 0.42, l * 0.97);
    box(c, Y, side * (w * 0.5 + 0.059), h * 0.23, 0, 0.045, h * 0.35, l * 0.86);
    box(c, B, side * (w * 0.5 + 0.095), h * 0.35, l * 0.28, 0.046, 0.034, 0.24);
    box(
      c,
      B,
      side * (w * 0.5 + 0.04),
      h * 0.71,
      l * 0.18,
      0.04,
      h * 0.55,
      0.043,
    );
    box(c, chrome, side * w * 0.4, h + 0.02, -l * 0.52, 0.16, 0.072, 0.07);
  }
  box(c, B, 0, h * 0.956, -l * 0.51, w, 0.082, 0.053);
  beam(
    c,
    B,
    [-w * 0.23, h * 0.35, -l * 0.515],
    [w * 0.19, h * 0.83, -l * 0.515],
    0.022,
  );
  for (const side of [-1, 1]) {
    pipe(
      c,
      B,
      0.021,
      [side * w * 0.53, 0.25, -l * 0.3],
      [side * w * 0.57, 0.33, -l * 0.37],
      [side * w * 0.57, 0.74 * h, -l * 0.37],
      [side * w * 0.52, 0.8 * h, -l * 0.35],
    );
    panel(c, B, side * w * 0.37, h + 0.044, -l * 0.57, 0.26, 0.14, 0.1);
    box(
      c,
      0xffefba,
      side * w * 0.37,
      h + 0.04,
      -l * 0.57 - 0.055,
      0.205,
      0.084,
      0.02,
    );
    box(c, B, side * w * 0.5, h * 0.7, 0.24 * l, 0.05, h * 0.58, 0.044);
  }
  batch(c);
  return c;
}
function wheel(o, x, z, r, Y) {
  let hub = group(o, x, r, z),
    w = group(hub);
  for (let [col, rad, depth] of [
    [tyre, r, 0.49],
    [D, r * 0.66, 0.511],
    [Y, r * 0.48, 0.53],
    [B, r * 0.21, 0.56],
  ])
    cyl(w, col, 0, 0, 0, rad, depth, 18).rotation.z = PI / 2;
  for (let k = 0; k < 20; k++) {
    let a = (k * PI) / 10;
    box(
      w,
      0x272827,
      0,
      r * cos(a),
      r * sin(a),
      0.5,
      0.07,
      r * 0.18,
    ).rotation.set(a, 0.18, 0);
  }
  for (let k = 0; k < 8; k++) {
    let a = (k * PI) / 4;
    cyl(
      w,
      chrome,
      Math.sign(x) * 0.276,
      0.31 * r * cos(a),
      0.31 * r * sin(a),
      r * 0.044,
      0.043,
      6,
    ).rotation.z = PI / 2;
  }
  mesh(
    w,
    new T.TorusGeometry(r * 0.56, 0.024, 5, 28),
    D,
    Math.sign(x) * 0.256,
    0,
    0,
  ).rotation.y = PI / 2;
  for (let v of [0.74, 0.85, 0.89])
    ring(w, tyre, Math.sign(x) * 0.249, 0, 0, v * r, 0.016);
  hubcap(w, Math.sign(x), 0.26, 0, 0, r * 0.45, Y);
  batch(w);
  return { hub, w, r, z, x };
}
function track(o, s, Y) {
  const t = group(o, s * 1.17, 0, 0);
  box(t, B, 0, 0.55, 0, 0.58, 0.78, 3.43);
  for (let i = -3; i <= 3; i++) {
    cyl(t, D, 0, 0.51, i * 0.52, 0.43, 0.64, 14).rotation.z = PI / 2;
    cyl(t, Y, 0, 0.51, i * 0.52, 0.26, 0.656, 14).rotation.z = PI / 2;
  }
  for (let k = -3; k <= 3; k++) hubcap(t, s, 0.328, 0.51, k * 0.52, 0.233, Y);
  box(t, D, 0, 0.84, 0, 0.68, 0.125, 2.46);
  batch(t);
  let chains = new T.InstancedMesh(
    mergeGeometries([
      new T.BoxGeometry(0.72, 0.078, 0.224),
      new T.BoxGeometry(0.7, 0.052, 0.045).translate(0, -0.05, 0),
      new T.BoxGeometry(0.56, 0.059, 0.042).translate(0, 0.045, 0.09),
    ]),
    steel,
    38,
  );
  t.add(chains);
  chains.frustumCulled = false;
  return (v) => {
    let h = 3.12,
      c = PI * 0.48,
      total = 2 * (h + c);
    for (let j = 0; j < 38; j++) {
      let u = ((((j / 38) * total + v) % total) + total) % total,
        z,
        y,
        a = 0;
      if (u < h) {
        y = 0.065;
        z = u - 1.56;
      } else if (u < h + c) {
        a = (u - h) / 0.48;
        z = 1.56 + 0.48 * sin(a);
        y = 0.545 - 0.48 * cos(a);
      } else if (u < h * 2 + c) {
        a = PI;
        z = 1.56 - (u - h - c);
        y = 1.025;
      } else {
        a = PI + (u - 2 * h - c) / 0.48;
        z = -1.56 + 0.48 * sin(a);
        y = 0.545 - 0.48 * cos(a);
      }
      temp.rotation.set(-a, 0, 0);
      temp.position.set(0, y, z);
      temp.updateMatrix();
      chains.setMatrixAt(j, temp.matrix);
    }
    chains.instanceMatrix.needsUpdate = true;
  };
}
function scoop(o, Y) {
  box(o, steel, 0, -0.25, -0.2, 2.7, 0.087, 1.34);
  box(o, steel, 0, 0.32, 0.51, 2.7, 1.19, 0.13);
  for (let s of [-1, 1]) {
    box(o, steel, 1.31 * s, 0.16, -0.2, 0.1, 0.87, 1.39);
    box(o, Y, 1.32 * s, 0.66, 0.13, 0.093, 0.27, 0.73);
  }
  for (let j = -4; j <= 4; j++)
    box(o, chrome, j * 0.297, -0.225, -0.96, 0.15, 0.12, 0.29);
  batch(o);
  return makeFill(o);
}
function build(i) {
  let o = group(scene),
    Y = paint.clone(),
    wheels = [],
    fn = [],
    chassis = o,
    tracks = i === 1 || i === 2;
  const shade = new T.MeshBasicMaterial({
    transparent: true,
    color: 0x171210,
    opacity: 0.24,
    depthWrite: false,
  });
  const shadow = mesh(
    o,
    new T.PlaneGeometry(i === 7 ? 1.8 : 2.67, specs[i][7] + 1.05).rotateX(
      -PI / 2,
    ),
    shade,
    0,
    0.04,
    0,
  );
  shadow.castShadow = false;
  if (tracks)
    for (let s of [-1, 1]) {
      let run = track(o, s, Y);
      fn.push((p) => run(s < 0 ? p.trackL : p.trackR));
    }
  if (i === 2) {
    let digger = buildDigger(o, Y, cab);
    chassis = digger.upper;
    fn.push(digger.update);
  } else if (i === 3) {
    let rear = group(o);
    box(o, Y, 0, 1.08, -1.85, 0.9, 0.81, 3.36); // narrow frame clears steered tyres
    box(o, Y, 0, 1.62, -1.48, 0.9, 0.28, 1.68);
    box(o, B, 0, 1.37, -3.51, 1.96, 0.62, 0.15);
    cab(o, 0, 1.74, -1.48, 2.25, 1.59, 1.68, Y);
    box(rear, B, 0, 1, 0.99, 2, 0.51, 4.53);
    const bed = group(rear, 0, 1.54, 3.29),
      gate = group(bed, 0, 1.4, 0);
    box(bed, Y, 0, 0, -2.03, 2.98, 0.18, 4.16);
    box(bed, Y, 0, 0.79, -4.05, 3, 1.56, 0.14);
    box(gate, Y, 0, -0.65, 0, 2.85, 1.36, 0.12);
    for (let s of [-1, 1]) {
      box(bed, Y, s * 1.45, 0.67, -2.04, 0.13, 1.45, 4.21);
      for (let j = 0; j < 7; j++)
        box(
          bed,
          Y,
          s * 1.55,
          0.71,
          -0.32 - j * 0.59,
          0.13,
          1.38,
          0.12,
        ).rotation.x = 0.21;
      for (let z of [-2.25, 0.73, 2.38])
        wheels.push(wheel(z < 0 ? o : rear, s * 1.19, z, 0.785, Y));
    }
    let fill = makeFill(bed, 2.71, -3.92, -0.09, 0.1, 1.12, true),
      piston = ram(rear);
    batch(rear);
    for (const s of [-1, 1]) {
      panel(bed, Y, s * 1.5, 1.43, -2.02, 0.21, 0.13, 4.29);
      panel(bed, B, s * 1.535, 0.27, -2.01, 0.09, 0.17, 4.06);
      box(gate, steel, s * 1.02, -0.67, 0.077, 0.14, 1.31, 0.061);
      pipe(
        o,
        B,
        0.037,
        [s * 1.22, 1.78, -2.04],
        [s * 1.29, 2.1, -2.09],
        [s * 1.28, 2.65, -2.09],
        [s * 1.11, 2.69, -2.09],
      );
      decal(o, s, 1.15, 2.1, -1.48, 1.54, 0.37, "HX  22");
    }
    batch(bed);
    fn.push((p) => {
      let a = p.lift * 1.03;
      bed.rotation.x = a;
      gate.rotation.x = -a * 1.64;
      piston([0, 0.88, 0.39], [0, 1.54 + 3.4 * sin(a), 3.29 - 3.4 * cos(a)]);
      fill.update(p.load / p.cap, a, 0.016, p.stone > p.load * 0.48);
      rear.position.y = -0.009 * p.cargo;
    });
  } else if (i === 1 || i === 5) {
    let grader = i === 5;
    if (grader) {
      box(o, Y, 0, 1.63, -0.4, 0.59, 0.48, 5.68);
      for (let s of [-1, 1])
        for (let z of [-2.55, 1.59, 2.73])
          wheels.push(wheel(o, s * 1.14, z, 0.679, Y));
    }
    box(o, Y, 0, 1.23, grader ? 1.83 : 0, 2, 0.96, grader ? 2.73 : 3.6);
    cab(o, 0, 1.68, 0.51, 1.85, 1.56, 1.6, Y);
    let blade = group(o),
      rams = [];
    box(blade, steel, 0, 0.62, 0, 3.65, 1.26, 0.22);
    box(blade, chrome, 0, 0.08, -0.145, 3.7, 0.16, 0.09);
    box(blade, Y, 0, 1.27, 0, 3.72, 0.15, 0.28);
    for (let s of [-1, 1]) {
      box(blade, Y, s * 1.8, 0.59, -0.14, 0.12, 1.28, 0.42);
      rams.push(ram(o));
    }
    for (let k = -8; k <= 8; k++)
      cyl(blade, B, k * 0.205, 0.089, -0.204, 0.031, 0.03, 6).rotation.x =
        PI / 2;
    for (let k = 0; k < 10; k++) {
      let a = k * 0.11 - 0.5;
      box(
        blade,
        steel,
        0,
        0.64 + 0.985 * sin(a),
        -0.185 + 0.99 * (cos(a) - 1),
        3.48,
        0.126,
        0.041,
      ).rotation.x = -a;
    }
    for (let s of [-1, 1]) {
      panel(o, Y, s * 0.86, 1.45, 0.95, 0.43, 0.55, 1.8);
      decal(o, s, 1.086, 1.47, 1.03, 1.17, 0.282, grader ? "G  16" : "D  19");
      pipe(
        o,
        B,
        0.028,
        [s * 0.99, 1.6, 1.67],
        [s * 0.99, 2.03, 1.69],
        [s * 0.99, 2.07, 0.72],
        [s * 0.99, 1.55, 0.65],
      );
    }
    batch(blade);
    let rip = group(o, 0, 1.13, 2.33);
    if (!grader) {
      box(rip, Y, 0, 0, 0, 2.12, 0.38, 0.33);
      for (let j of [-1, 0, 1])
        box(rip, steel, j * 0.67, -0.46, 0, 0.145, 1.1, 0.18).rotation.x =
          -0.17;
      batch(rip);
    }
    fn.push((p) => {
      let b = attachment(p);
      blade.position.set(p.shift, b.y - p.y, grader ? -0.2 : -2.86);
      blade.rotation.set(0, p.angle, p.bank);
      rams.forEach((r, k) => {
        let s = k ? 1 : -1;
        r(
          [s * 0.82, 1.49, grader ? 0.32 : -1.32],
          [
            p.shift + s * cos(p.angle),
            blade.position.y + 0.63,
            blade.position.z - s * sin(p.angle),
          ],
        );
      });
      rip.position.y = p.rip ? 0.77 : 1.38;
    });
  } else if (i === 4) {
    box(o, Y, 0, 1.18, 0.74, 2.23, 0.77, 2.47);
    cab(o, 0, 1.56, 0.27, 1.87, 1.59, 1.61, Y);
    const pivot = group(o, 0, 0.85, -1.5),
      roller = group(pivot);
    cyl(roller, steel, 0, 0, 0, 0.873, 2.41, 44).rotation.z = PI / 2;
    for (let s of [-1, 1]) {
      wheels.push(wheel(o, s * 1.08, 1.45, 0.757, Y));
      box(o, Y, s * 1.32, 0.94, -1, 0.16, 0.31, 2.13);
      cyl(roller, Y, s * 1.23, 0, 0, 0.49, 0.076).rotation.z = PI / 2;
    }
    for (let s of [-1, 1]) {
      hubcap(roller, s, 1.28, 0, 0, 0.4, Y);
      ring(roller, chrome, s * 1.19, 0, 0, 0.849, 0.027);
      ring(roller, steel, s * 1.212, 0, 0, 0.74, 0.048);
      panel(pivot, Y, s * 1.33, 0.05, -0.59, 0.152, 0.235, 1.12);
      pipe(
        pivot,
        B,
        0.029,
        [s * 1.4, 0.12, 0.04],
        [s * 1.45, 0.32, 0.23],
        [s * 1.35, 0.33, 0.65],
        [s * 1.28, 0.17, 0.99],
      );
      decal(o, s, 1.12, 1.23, 1.2, 1.08, 0.26, "R  12");
    }
    panel(pivot, Y, 0, 0.12, -1.04, 2.8, 0.215, 0.194);
    box(pivot, steel, 0, 0.015, -0.946, 2.45, 0.115, 0.071);
    for (let j = -5; j <= 5; j++)
      box(pivot, B, j * 0.218, 0.12, -1.144, 0.104, 0.192, 0.012).rotation.z =
        -0.48;
    batch(roller);
    fn.push((p, dt) => {
      roller.rotation.x -= (p.v * dt) / 0.87;
      pivot.rotation.y = steering(p, 0, -1.5);
      pivot.position.y =
        0.872 +
        (Number.isFinite(p.drumY)
          ? p.drumY - p.y - 1.5 * sin(p.pitch)
          : p.contacts?.[0]?.travel || 0) +
        (p.vibrate && p.engine ? 0.007 * sin(performance.now() * 0.201062) : 0);
    });
  }
  if (i === 6) {
    box(o, Y, 0, 0.94, 0, 1.93, 0.63, 4.9);
    box(o, B, 0, 0.61, 0, 1.77, 0.24, 4.7);
    cab(o, 0, 1.23, -0.36, 1.79, 0.89, 1.85, Y);
    box(o, Y, 0, 1.32, -1.85, 1.86, 0.18, 1.19);
    box(o, B, 0, 1.11, -2.47, 1.47, 0.27, 0.08);
    box(o, B, 0, 0.77, -2.54, 2, 0.19, 0.19);
    box(o, B, 0, 1.27, 1.5, 1.67, 0.08, 1.69);
    for (let s of [-1, 1]) {
      box(o, Y, s * 0.91, 1.41, 1.52, 0.13, 0.38, 1.86);
      box(o, B, s * 0.97, 0.64, -0.13, 0.26, 0.1, 1.8);
      for (let z of [-1.45, 1.45]) {
        wheels.push(wheel(o, s * 0.92, z, 0.49, Y));
        box(o, B, s * 0.98, 1.08, z, 0.34, 0.13, 1.13);
      }
    }
    for (let s of [-1, 1]) {
      pipe(
        o,
        B,
        0.044,
        [s * 0.86, 1.5, 0.62],
        [s * 0.86, 2.05, 0.79],
        [s * 0.86, 2.06, 1.09],
        [s * 0.86, 1.52, 1.64],
      );
      panel(o, 0xffebc4, s * 0.716, 1.14, -2.519, 0.35, 0.151, 0.066);
      decal(o, s, 0.971, 1.01, 0.06, 0.76, 0.19, "4 × 4");
    }
    for (let k = -4; k <= 4; k++)
      box(o, chrome, k * 0.109, 1.09, -2.518, 0.03, 0.218, 0.02);
    box(o, Y, 0, 1.41, 2.4, 1.84, 0.34, 0.16);
    cyl(o, chrome, 0, 0.79, -2.67, 0.098, 0.52).rotation.z = PI / 2;
  }
  if (i === 7) {
    box(o, Y, 0, 0.71, 0.05, 1.66, 0.68, 2.18);
    cab(o, 0, 0.97, -0.03, 1.25, 1.19, 1.21, Y);
    for (let side of [-1, 1]) {
      for (let k = -3; k <= 3; k++)
        box(o, B, side * 0.67, 1.75, k * 0.157, 0.032, 0.83, 0.023);
      for (let k = -2; k <= 2; k++)
        box(o, B, side * 0.67, 1.76 + k * 0.168, 0, 0.031, 0.023, 1.04);
      decal(o, side, 0.835, 0.866, 0.39, 0.78, 0.18, "S  34");
    }
    const mount = group(o),
      tub = group(mount),
      skblade = group(mount);
    tub.scale.set(0.64, 0.65, 0.63);
    let fill = scoop(tub, Y);
    box(skblade, steel, 0, 0.18, 0, 1.89, 0.82, 0.12);
    box(skblade, Y, 0, 0.61, 0, 1.93, 0.1, 0.19);
    let links = [];
    for (let s of [-1, 1]) {
      for (let z of [-0.8, 0.8]) wheels.push(wheel(o, s * 0.69, z, 0.38, Y));
      for (let j = 0; j < 5; j++)
        box(o, B, s * 0.64, 1.61, -0.47 + j * 0.218, 0.031, 1.16, 0.037);
      let lift = ram(o),
        bar = group(o, s * 0.87, 1.54, 0.97);
      box(bar, Y, 0, 0, -0.5, 0.13, 0.16, 1);
      links.push((h, d) => {
        let z = d + 0.97,
          a = Math.atan2(h - 1.54, z);
        bar.rotation.x = a;
        bar.scale.z = Math.hypot(h - 1.54, z);
        lift(
          [s * 0.87, 0.55, 0.47],
          [s * 0.87, 1.54 + (h - 1.54) * 0.58, 0.97 - z * 0.58],
        );
      });
    }
    fn.push((p) => {
      let h = 0.13 + p.lift * 2.94,
        d = 1.47 - 0.45 * p.lift;
      mount.position.set(0, h, -d);
      tub.rotation.x = p.tilt;
      skblade.visible = p.blade;
      tub.visible = !p.blade;
      skblade.position.z = -0.56;
      fill.update(p.load / p.cap, p.tilt, 0.016, p.stone > p.load * 0.48);
      for (let f of links) f(h, d);
    });
  }
  if (i !== 2 && i !== 6 && i !== 7) {
    let z = i === 3 ? -2.5 : 1.37;
    cyl(o, B, 0.78, 2, z, 0.088, 1.66);
    cyl(o, chrome, 0.78, 2.44, z, 0.107, 0.38);
    for (let j = 0; j < 8; j++)
      box(
        o,
        B,
        0,
        1.01 + j * 0.082,
        i === 3 ? -3.59 : 1.826,
        1.53,
        0.034,
        0.044,
      );
  }
  let lamp = new T.MeshStandardMaterial({
      color: 0xffdeb1,
      emissive: 0xffe4c3,
    }),
    beacon = new T.MeshStandardMaterial({
      color: 0xda6413,
      emissive: 0xf57908,
    });
  for (let s of [-1, 1])
    box(
      chassis,
      lamp,
      s * 0.72,
      i === 2 ? 0.65 : i === 6 ? 1.22 : i === 7 ? 2.16 : 1.51,
      i === 3
        ? -3.56
        : i === 2
          ? -1.26
          : i === 6
            ? -2.49
            : i === 7
              ? -0.71
              : i === 4
                ? -0.56
                : -1.82,
      0.26,
      0.16,
      0.11,
    );
  cyl(
    chassis,
    beacon,
    0,
    i === 2 ? 2.52 : i === 6 ? 2.31 : i === 7 ? 2.33 : 3.39,
    0.46,
    0.098,
    0.17,
  );
  let light = new T.SpotLight(0xffefcb, 0, 23, 0.77, 0.48, 1.4);
  chassis.add(light, light.target);
  light.position.set(0, 2.68, -1);
  light.target.position.set(0, -0.4, -8);
  batch(o);
  return {
    o,
    Y,
    update(p, dt, active) {
      o.position.set(p.x, p.y, p.z);
      o.rotation.set(p.pitch, p.a, p.roll, "YXZ");
      let powered = p.lights || p.workLight;
      light.visible = !!powered;
      light.intensity = powered ? (p.workLight ? 310 : 205) : 0;
      lamp.emissiveIntensity = powered ? 2.6 : 0;
      beacon.emissiveIntensity = p.beacon
        ? 1.5 + sin(performance.now() * 0.009)
        : 0;
      for (let { hub, w, x, r, z } of wheels) {
        let q = p.contacts?.find((t) => t.x === x && t.z === z);
        hub.rotation.y = steering(p, x, z);
        hub.position.y =
          (r + 0.025 + (q?.travel || 0)) / (cos(p.pitch) * cos(p.roll));
        w.rotation.x -= (dt * (q?.speed ?? p.v)) / (r + 0.025);
      }
      for (let f of fn) f(p, dt);
    },
  };
}
export function renderFleet(p, dt, garage, home) {
  for (let q of parked) {
    if (q.i === 0) {
      root.visible = !garage || p.i === 0;
      paint.color.setHex(colors[q.color || 0]);
      pose(q, q === p ? dt : 0);
      continue;
    }
    let model = (models[q.i] ??= build(q.i));
    model.Y.color.setHex(colors[q.color || 0]);
    model.o.visible =
      q === p || (!garage && Math.hypot(q.x - p.x, q.z - p.z) < 68);
    if (home && q !== p && q.i === 2) {
      let time = performance.now() * 0.00043;
      model.update(
        {
          ...q,
          lift: 0.49 + 0.29 * Math.sin(time),
          slew: 0.76 * Math.sin(time * 0.68),
        },
        dt,
        false,
      );
      continue;
    }
    if (home && q !== p && q.i === 3) {
      model.update(
        {
          ...q,
          z: 8 + Math.sin(performance.now() * 0.00018) * 10,
          v: -1.8 * Math.cos(performance.now() * 0.00018),
        },
        dt,
        false,
      );
      continue;
    }
    if (model.o.visible) model.update(q, dt, q === p);
  }
}

export const colors = [0xffffff, 0xff6d59, 0x88f2ef, 0x888888];
const cable = new T.Line(
  new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]),
  new T.LineBasicMaterial({ color: 0x352822 }),
);
cable.frustumCulled = false;
scene.add(cable);
export function drawCable(p) {
  cable.visible = p.i === 6 && p.winch && p.anchor !== undefined;
  if (cable.visible) {
    let t = parked[p.anchor],
      b = offset(p, 2.6),
      v = cable.geometry.attributes.position;
    v.setXYZ(0, b.x, p.y + 0.78, b.z);
    v.setXYZ(1, t.x, t.y + 0.88, t.z);
    v.needsUpdate = true;
  }
}
