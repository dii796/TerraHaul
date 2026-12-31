import { pipe, ring, decal, hub as hubcap, panel } from "./trim";
import { width } from "./attachments";
import * as T from "three";
import { group, box, cyl, scene, batch, mesh } from "./scene";
import { ground, clamp, capacity } from "./soil";
import {
  paint as Y,
  steel as G,
  chrome as S,
  tyre as R,
  reflection,
} from "./metal";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
const B = 0x242a2c;
const root = group(scene),
  body = group(root),
  front = group(root),
  arms = group(front, 0, 1.46, -0.48),
  bucket = group(arms, 0, 0, -2.51);
const glass = new T.MeshStandardMaterial({
  transparent: true,
  opacity: 0.52,
  envMap: reflection,
  envMapIntensity: 0.72,
  depthWrite: false,
  color: 0x577986,
  roughness: 0.19,
  metalness: 0.32,
});
box(body, B, 0, 1.92, 0.46, 0.68, 0.18, 0.58);
box(body, G, 0, 2.24, 0.73, 0.62, 0.73, 0.17).rotation.x = 0.14;
box(body, B, 0, 2.68, 0.78, 0.4, 0.24, 0.15);
cyl(body, B, 0, 2, -0.15, 0.048, 0.56).rotation.x = 0.26;
mesh(
  body,
  new T.TorusGeometry(0.237, 0.024, 7, 22),
  B,
  0,
  2.29,
  -0.12,
).rotation.x = 1.02;
box(body, G, 0, 2.25, -0.32, 1.49, 0.22, 0.18);
for (let side of [-1, 1]) {
  box(body, S, side * 1.26, 2.69, -0.303, 0.114, 0.34, 0.026);
  for (let i = 0; i < 9; i++)
    box(body, B, side * 0.945, 1.92, 1.9 + i * 0.088, 0.025, 0.19, 0.047);
  for (let j = 0; j < 2; j++) {
    let curve = new T.CatmullRomCurve3([
      new T.Vector3(side * 0.52, 0, 0),
      new T.Vector3(side * 0.56, 0.28 + j * 0.07, -0.64),
      new T.Vector3(side * 0.56, 0.12 + j * 0.07, -1.72),
      new T.Vector3(side * 0.31, 0.14, -1.66),
    ]);
    mesh(arms, new T.TubeGeometry(curve, 14, 0.028, 6, false), B, 0, 0, 0);
  }
}
box(body, B, 0, 1, 1.18, 1.68, 0.63, 3.46);
box(body, Y, 0, 1.62, 2, 1.88, 0.8, 1.95);
box(body, Y, 0, 1.25, 2.87, 2.37, 0.49, 0.57);
box(body, B, 0, 1.7, 3, 1.58, 0.73, 0.07);
for (let j = 0; j < 9; j++)
  box(body, G, 0, 1.41 + j * 0.074, 3.045, 1.48, 0.024, 0.048);
box(body, G, 0, 2.05, 2, 1.78, 0.08, 1.67);
box(body, B, 0, 1.54, 0.31, 1.96, 0.34, 1.64);
box(body, glass, 0, 2.39, 0.29, 1.63, 1.47, 1.47);
box(body, B, 0, 3.16, 0.29, 1.93, 0.13, 1.78);
box(body, Y, 0, 3.26, 0.29, 1.85, 0.09, 1.71);
cyl(body, B, -0.65, 2.48, 1.64, 0.097, 1.15);
cyl(body, S, -0.65, 2.39, 1.64, 0.13, 0.62);
cyl(body, B, 0, 3.36, 0.25, 0.14, 0.1);
cyl(body, 0xff6000, 0, 3.48, 0.25, 0.103, 0.18);
const wheels = [],
  rods = [];
box(front, B, 0, 0.93, -1, 1.68, 0.54, 2.05);
for (let side of [-1, 1]) {
  for (let z of [-0.44, 1.02])
    box(body, B, side * 0.815, 2.38, z, 0.105, 1.5, 0.12);
  box(body, B, side * 0.83, 2.19, 0.29, 0.07, 0.07, 1.45);
  box(body, B, side * 1.04, 2.86, -0.43, 0.53, 0.047, 0.06);
  box(body, B, side * 1.26, 2.69, -0.43, 0.13, 0.39, 0.24);
  box(body, 0xff3221, side * 0.91, 1.52, 3.171, 0.35, 0.16, 0.038);
  box(body, 0xfff5da, side * 0.63, 3.17, 1.2, 0.28, 0.13, 0.06);
  box(body, Y, side * 1.16, 1.75, 1.53, 0.65, 0.14, 1.8);
  for (let i = 0; i < 3; i++)
    box(body, G, side * 1.13, 0.55 + i * 0.32, 0.28, 0.34, 0.08, 0.66);
  for (let z of [1.42, 2.57]) cyl(body, B, side * 0.98, 2.11, z, 0.034, 0.72);
  box(body, B, side * 0.98, 2.46, 2, 0.062, 0.06, 1.2);
  for (let f of [false, true]) {
    let w = group(f ? front : body, side * 1.13, 0.78, f ? -1.48 : 1.55);
    wheels.push({ w, f, side });
    function axle(col, d, l, x = 0) {
      cyl(w, col, x, 0, 0, d, l, 32).rotation.z = Math.PI / 2;
    }
    axle(R, 0.742, 0.68);
    axle(B, 0.61, 0.703);
    axle(Y, 0.46, 0.73);
    axle(0xb5740d, 0.34, 0.75);
    axle(Y, 0.21, 0.86);
    for (let j = 0; j < 26; j++) {
      let a = (j * Math.PI) / 13;
      for (let b of [-1, 1]) {
        let m = box(
          w,
          0x242221,
          b * 0.17,
          0.754 * Math.cos(a),
          0.754 * Math.sin(a),
          0.364,
          0.082,
          0.125,
        );
        m.rotation.set(a, b * 0.28, 0);
      }
      if (j % 2 === 0)
        cyl(
          w,
          G,
          side * 0.39,
          0.28 * Math.sin(a),
          0.28 * Math.cos(a),
          0.028,
          0.05,
          6,
        ).rotation.z = Math.PI / 2;
    }
    hubcap(w, side, 0.41, 0, 0, 0.247, Y);
    ring(w, R, side * 0.338, 0, 0, 0.606, 0.023);
    batch(w);
  }
  box(arms, Y, side * 0.82, 0, -0.87, 0.24, 0.32, 1.84);
  for (let z of [0, -1.74])
    cyl(arms, G, side * 0.82, 0, z, 0.185, 0.32).rotation.z = Math.PI / 2;
  let ram = group(front, side * 0.82, 0.66, -0.71);
  cyl(ram, B, 0, 0.48, 0, 0.12, 0.96);
  let rod = cyl(ram, S, 0, 1, 0, 0.074, 1);
  rods.push({ ram, rod });
  let shape = new T.Shape();
  shape.moveTo(-0.57, -0.29);
  shape.lineTo(0.83, -0.29);
  shape.lineTo(0.12, 0.99);
  shape.lineTo(-0.57, 0.99);
  shape.closePath();
  mesh(
    bucket,
    new T.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false }),
    G,
    side < 0 ? -1.385 : 1.305,
    0,
    0,
  ).rotation.y = Math.PI / 2;
}
box(arms, Y, 0, 0, -1.55, 1.65, 0.24, 0.3);
box(bucket, G, 0, -0.26, -0.15, 2.72, 0.105, 1.42);
box(bucket, G, 0, 0.36, 0.52, 2.72, 1.27, 0.12);
box(bucket, B, 0, 0.99, 0.52, 2.8, 0.1, 0.16);
for (let i = -4; i <= 4; i++)
  box(bucket, S, i * 0.3, -0.25, -0.92, 0.16, 0.1, 0.28);
const blade = group(arms, 0, 0, -2.51);
box(blade, G, 0, 0.36, -0.32, 3.16, 1.23, 0.15).rotation.x = -0.14;
box(blade, S, 0, -0.216, -0.445, 3.19, 0.16, 0.1);
box(blade, Y, 0, 0.97, -0.22, 3.2, 0.1, 0.26);
for (let j = -3; j <= 3; j++)
  box(blade, Y, j * 0.46, 0.41, -0.17, 0.067, 1.05, 0.18);
batch(blade);
const curl = group(arms, 0, 0.19, -0.9);
cyl(curl, B, 0, 0.44, 0, 0.093, 0.88);
const piston = cyl(curl, S, 0, 1, 0, 0.052, 1);
const shade = document.createElement("canvas");
shade.width = shade.height = 96;
let ctx = shade.getContext("2d"),
  fade = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
fade.addColorStop(0, "#190e04bd");
fade.addColorStop(1, "#190e0400");
ctx.fillStyle = fade;
ctx.fillRect(0, 0, 96, 96);
const ao = mesh(
  root,
  new T.PlaneGeometry(4.8, 7).rotateX(-Math.PI / 2),
  new T.MeshBasicMaterial({
    map: new T.CanvasTexture(shade),
    transparent: true,
    depthWrite: false,
  }),
  0,
  0.05,
  0,
);
ao.castShadow = false;
const flecks = [];
for (let i = 0; i < 230; i++) {
  let t = 0.02 + Math.random() * 0.09;
  flecks.push(
    new T.DodecahedronGeometry(t)
      .scale(1, 0.74, 0.5)
      .translate(
        (Math.random() - 0.5) * 2.24,
        0.99 + Math.random() * 0.46,
        3.167,
      ),
  );
}
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
let grime = mesh(
  group(body),
  mergeGeometries(flecks),
  new T.MeshLambertMaterial({ color: 0x64442a, transparent: true }),
  0,
  0,
  0,
);
import { makeFill } from "./fill";
export const payload = makeFill(bucket);
export { root, bucket };
// Counterweight, towing pin, engine access panel and recessed lamp guards.
const beaconLens = new T.MeshStandardMaterial({
  color: 0xff760a,
  emissive: 0xff9900,
});
cyl(body, beaconLens, 0, 3.49, 0.25, 0.112, 0.195);
const reverse = new T.MeshStandardMaterial({
  color: 0xe7e6d3,
  emissive: 0xfff2cf,
});
for (let k of [-1, 1])
  box(body, reverse, k * 0.66, 1.53, 3.19, 0.16, 0.095, 0.05);
const lamp = new T.MeshStandardMaterial({
  color: 0xffeac0,
  emissive: 0xffe4b1,
  emissiveIntensity: 0,
});
const head = new T.SpotLight(0xffedce, 0, 17, 0.71, 0.47, 1.4);
front.add(head, head.target);
head.position.set(0, 2.8, -0.85);
head.target.position.set(0, -0.12, -7);
const brake = new T.MeshStandardMaterial({
  color: 0xb61b0e,
  emissive: 0xff1b05,
});
const rubber = 0x191b1a;
mesh(
  body,
  new RoundedBoxGeometry(2.44, 0.56, 0.62, 2, 0.105),
  Y,
  0,
  1.17,
  2.94,
);
mesh(
  body,
  new RoundedBoxGeometry(1.97, 0.19, 1.39, 2, 0.068),
  Y,
  0,
  2.085,
  2.25,
);
box(body, B, 0, 1.015, 3.25, 1.8, 0.128, 0.064);
box(body, G, 0, 1.12, 3.33, 0.4, 0.28, 0.16);
cyl(body, S, 0, 1.13, 3.402, 0.064, 0.34);
for (let side of [-1, 1]) {
  for (let k = 0; k < 4; k++)
    box(
      body,
      B,
      side * (0.49 + 0.155 * k),
      1.23,
      3.256,
      0.081,
      0.245,
      0.016,
    ).rotation.z = -0.35;
  box(body, G, side * 0.94, 1.568, 3.089, 0.49, 0.27, 0.19);
  box(body, brake, side * 0.94, 1.576, 3.196, 0.315, 0.127, 0.037);
  box(body, S, side * 1.122, 1.575, 3.2, 0.085, 0.127, 0.036);
  box(body, G, side * 0.68, 3.155, -0.66, 0.43, 0.185, 0.21);
  box(body, lamp, side * 0.68, 3.155, -0.775, 0.348, 0.132, 0.042);
  box(body, Y, side * 0.936, 1.8, 2.27, 0.055, 0.43, 1.18);
  for (let j = 0; j < 11; j++)
    box(
      body,
      B,
      side * 0.976,
      1.886,
      1.875 + j * 0.084,
      0.036,
      0.218,
      0.039,
    ).rotation.x = 0.25;
  for (let j = 0; j < 6; j++)
    cyl(
      body,
      S,
      side * 0.981,
      1.661,
      1.8 + j * 0.198,
      0.023,
      0.045,
      6,
    ).rotation.z = Math.PI / 2;
  for (let j = 0; j < 4; j++)
    cyl(
      body,
      S,
      side * 0.817,
      1.47 + j * 0.163,
      3.052,
      0.029,
      0.047,
      6,
    ).rotation.x = Math.PI / 2;
  for (let j = 0; j < 3; j++)
    box(body, G, side * 1.07, 1.73, 1.005 + j * 0.5, 0.65, 0.027, 0.029);
  cyl(body, B, side * 0.889, 2.55, 0.12, 0.023, 1.11);
  box(body, B, side * 0.884, 2.31, 0.7, 0.076, 0.052, 0.235);
  box(front, G, side * 0.62, 1.26, -1.4, 0.19, 0.21, 2.13);
  for (let j = 0; j < 6; j++)
    cyl(
      arms,
      S,
      side * 0.95,
      0.077,
      -0.4 - j * 0.232,
      0.021,
      0.047,
      6,
    ).rotation.z = Math.PI / 2;
  for (let z of [-0.017, -1.74]) {
    cyl(arms, rubber, side * 0.998, 0, z, 0.118, 0.06).rotation.z = Math.PI / 2;
    cyl(arms, S, side * 1.037, 0, z, 0.073, 0.034, 6).rotation.z = Math.PI / 2;
  }
  cyl(arms, G, side * 0.943, -0.134, -0.86, 0.017, 1.72, 6).rotation.x =
    Math.PI / 2;
  for (let j = 0; j < 4; j++)
    box(bucket, G, side * (0.25 + j * 0.31), 0.12, 0.62, 0.053, 0.74, 0.13);
}
for (let i = 0; i < 22; i++)
  box(body, rubber, 0, 1.43 + i * 0.026, 3.053, 1.52, 0.011, 0.019);
for (let j = 0; j < 14; j++)
  box(body, G, -0.7 + j * 0.108, 1.695, 3.074, 0.018, 0.58, 0.019);
for (let i = 0; i < 4; i++)
  cyl(body, G, 0.34 + i * 0.082, 2.14, 0.22, 0.021, 0.48).rotation.x = i * 0.11;
let sign = document.createElement("canvas");
sign.width = 512;
sign.height = 88;
let ink = sign.getContext("2d");
ink.fillStyle = "#1c2325";
ink.fillRect(0, 0, 512, 88);
ink.fillStyle = "#f1d198";
ink.font = "900 59px sans-serif";
ink.textAlign = "center";
ink.fillText("TERRAHAUL", 256, 66);
let badge = new T.CanvasTexture(sign);
badge.colorSpace = T.SRGBColorSpace;
mesh(
  body,
  new T.PlaneGeometry(0.79, 0.138),
  new T.MeshBasicMaterial({ map: badge }),
  0,
  1.75,
  3.09,
);

for (const s of [-1, 1]) {
  pipe(
    body,
    B,
    0.034,
    [s * 1.01, 1.59, 0.89],
    [s * 1.01, 2.31, 1.29],
    [s * 1.01, 2.31, 2.6],
    [s * 0.89, 1.8, 2.64],
  );
  panel(body, B, s * 0.96, 1.57, 2.16, 0.062, 0.378, 1.34);
  decal(body, s, 1, 1.57, 2.16, 1.2, 0.3, "L  126");
  pipe(
    arms,
    B,
    0.028,
    [s * 0.57, 0.1, 0],
    [s * 0.57, 0.22, -0.68],
    [s * 0.57, 0.2, -1.58],
    [s * 0.57, 0.06, -2.15],
  );
}
for (let g of [body, front, arms, bucket]) batch(g);
const extensions = [-1, 1].map((side) =>
  box(arms, steelPin(), side * 0.82, 0, -1.7, 0.19, 0.235, 1),
);
function steelPin() {
  return G;
}
const pinA = new T.Vector3(),
  pinB = new T.Vector3(),
  up = new T.Vector3(0, 1, 0);
const articulation = [-1, 1].map(() => [
  cyl(root, B, 0, 0, 0, 0.092, 1, 12),
  cyl(root, S, 0, 0, 0, 0.056, 1, 12),
]);
export function pose(p, dt) {
  const stretch = Math.max(0, p.lift - 0.6) * 3.6;
  bucket.position.z = blade.position.z = -2.51 - stretch;
  for (let link of extensions) {
    link.position.z = -1.78 - stretch / 2;
    link.scale.z = 0.22 + stretch;
  }

  beaconLens.emissiveIntensity = p.beacon
    ? 1.44 + 1.33 * Math.sin(performance.now() * 0.012)
    : 0;
  reverse.emissiveIntensity = p.v < -0.01 ? 2.2 : 0;
  root.position.set(p.x, 0, p.z);
  root.rotation.y = p.a;
  front.rotation.set(p.pitch, p.steer * 0.5, p.roll, "YXZ");
  for (let i = 0; i < 2; i++) {
    let side = i ? 1 : -1,
      angle = p.steer * 0.5;
    let a = pinA.set(side * 0.73, p.y + 0.91, 0.54),
      b = pinB.set(
        side * 0.73 * Math.cos(angle) - 0.68 * Math.sin(angle),
        p.y + 0.91,
        -side * 0.73 * Math.sin(angle) - 0.68 * Math.cos(angle),
      );
    let delta = b.clone().sub(a),
      len = delta.length();
    for (let [k, m] of articulation[i].entries()) {
      m.position.copy(a).lerp(b, k ? 0.74 : 0.27);
      m.scale.y = len * 0.55;
      m.quaternion.setFromUnitVectors(up, delta.normalize());
    }
  }
  front.position.y = p.y;
  body.position.y =
    p.y +
    p.bounce * 0.46 -
    0.006 * p.cargo +
    Math.sin(performance.now() * p.rpm * 0.0001) * 0.0028;
  lamp.emissiveIntensity = p.lights ? 2.4 : 0;
  head.intensity = p.workLight ? 410 : p.lights ? 195 : 0;
  brake.emissiveIntensity = p.transfer < -0.014 ? 1.45 : 0.09;

  body.rotation.x = p.pitch + p.transfer - p.cargo * (0.002 + 0.005 * p.lift);
  body.rotation.z = p.roll;
  ao.position.y = ground(p.x, p.z) + 0.063;
  ao.rotation.x = p.pitch;
  ao.rotation.z = p.roll;
  grime.material.opacity = p.grime * 0.89;
  grime.visible = p.grime > 0.025;
  let samples = p.heights;
  wheels.forEach(({ w, f, side }) => {
    let i = (side === 1 ? 2 : 0) + (f ? 0 : 1),
      q = p.contacts?.[i];
    w.position.y = 0.79;
    let gap =
      (q?.h ?? samples[i]) + 0.79 - w.getWorldPosition(new T.Vector3()).y;
    w.position.y += clamp(gap, -0.29, 0.29);
    w.rotation.x -= (dt * (q?.speed ?? p.v)) / 0.79;
  });
  arms.rotation.x = Math.asin(
    clamp(
      Math.sin(-0.505 + p.lift * 1.17) + (p.relief || 0) / 2.51,
      -0.9,
      0.96,
    ),
  );
  // Self-level the lift geometry relative to the gravity vector.
  arms.rotation.x -= p.pitch;
  bucket.rotation.x = -arms.rotation.x + p.tilt - p.pitch;
  for (let { ram, rod } of rods) {
    let x = 1.58 * Math.cos(arms.rotation.x) - 0.23,
      y = 0.8 + 1.58 * Math.sin(arms.rotation.x);
    ram.rotation.x = -Math.atan2(x, y);
    let l = Math.hypot(x, y);
    rod.scale.y = l;
    rod.position.y = l / 2;
  }
  blade.visible = p.blade;
  bucket.visible = !p.blade;
  blade.rotation.x = -arms.rotation.x;
  let theta = bucket.rotation.x,
    dy = 0.53 * Math.cos(theta) - 0.64 * Math.sin(theta) - 0.19,
    dz = -1.61 - stretch + 0.53 * Math.sin(theta) + 0.64 * Math.cos(theta);
  curl.rotation.x = Math.atan2(dz, dy);
  let len = Math.hypot(dy, dz) - 0.84;
  piston.position.y = 0.84 + len * 0.5;
  piston.scale.y = len;
  bucket.scale.x = width(p) / 1.35;
  bucket.scale.y = p.kit === 1 ? 0.62 : 1;
  bucket.position.y = (bucket.scale.y - 1) * 0.26;
  payload.update(p.load / p.cap, p.tilt, dt, p.stone > p.load * 0.48);
}
